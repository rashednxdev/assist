import mongoose from 'mongoose';
import type {
  CreateLiveHostDto,
  CreateLiveStreamDto,
  ScheduleSubjectClassDto,
  LiveClassAccessType,
  FreeClassAudience,
  RecordingAudience,
  LiveClassPackageBrief,
  LiveHostListItem,
  LiveHostOption,
  LivePermissionStatus,
  LiveStreamGuestItem,
  LiveStreamGuestMessageItem,
  LiveStreamJoinPayload,
  LiveStreamListItem,
  LiveStreamSlide,
  LiveVideoPlatform,
  UpdateLiveHostDto,
  UpdateLiveStreamDto,
} from '@ibas/shared-types';
import {
  cleanLiveStreamSlides,
  PAID_LIVE_CLASS_UNPAID_MESSAGE,
  LIVE_PACKAGE_REQUIRED_MESSAGE,
  cleanLiveStreamRecordedContents,
  normalizeLiveStreamPresentations,
  flattenLiveStreamSlides,
} from '@ibas/shared-types';
import { loadEntitlementSnapshot } from '../billing/entitlements.service.js';
import { hiddenLivePackageIdSet, livePackageBriefs } from '../billing/billing.service.js';
import { AccessPackage } from '../billing/models/AccessPackage.model.js';
import { LiveStream } from './models/LiveStream.model.js';
import { LiveHost } from './models/LiveHost.model.js';
import { LiveStreamInvite } from './models/LiveStreamInvite.model.js';
import { LiveStreamGuest } from './models/LiveStreamGuest.model.js';
import { LiveStreamGuestMessage } from './models/LiveStreamGuestMessage.model.js';
import { User } from '../users/models/User.model.js';
import { ExamSubject } from '../exams/models/ExamSubject.model.js';
import {
  buildZoomSdkSignature,
  buildZoomWebClientUrl,
  createZoomMeeting,
  ensureOpenAnonymousJoin,
  ensureZoomCloudRecording,
  ensureZoomFocusMode,
  fetchZoomZakToken,
  updateZoomClassroom,
  updateZoomGuestUnmuteAllowed,
  zoomConfigured,
} from './zoom-meeting.js';
import { badRequest, forbidden, notFound } from '../../shared/errors/AppError.js';

function isPlatformAdmin(user: { is_super_admin?: boolean; user_type?: string }) {
  return Boolean(
    user.is_super_admin || user.user_type === 'system_admin' || user.user_type === 'admin',
  );
}

function isLearningHost(user: { user_type?: string }) {
  return user.user_type === 'host';
}

/** Display name for hosts/guests — never blank when email/phone exist. */
function personDisplayName(u: {
  full_name_en?: string | null;
  full_name_bn?: string | null;
  email?: string | null;
  phone?: string | null;
} | null | undefined): string | undefined {
  if (!u) return undefined;
  const en = u.full_name_en?.trim();
  const bn = u.full_name_bn?.trim();
  const email = u.email?.trim();
  const phone = u.phone?.trim();
  return en || bn || email || phone || undefined;
}

/** Zoom Web Client `un` prefers Latin names so the label shows reliably for guests. */
function zoomParticipantName(u: {
  full_name_en?: string | null;
  full_name_bn?: string | null;
  email?: string | null;
  phone?: string | null;
} | null | undefined): string {
  if (!u) return 'Guest';
  const en = u.full_name_en?.trim();
  const bn = u.full_name_bn?.trim();
  const email = u.email?.trim();
  const phone = u.phone?.trim();
  if (en) return en;
  if (bn) return bn;
  if (email) return email.split('@')[0] || email;
  if (phone) return phone;
  return 'Guest';
}

async function resolveHostName(hostUserId: unknown): Promise<string | undefined> {
  if (!hostUserId) return undefined;
  const listed = await LiveHost.findOne({ user_id: hostUserId }).select('display_name is_active');
  if (listed?.display_name?.trim()) return listed.display_name.trim();
  const host = await User.findById(hostUserId).select('full_name_en full_name_bn email phone');
  return personDisplayName(host);
}

async function subjectNameMap(subjectIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(subjectIds.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const subjects = await ExamSubject.find({ _id: { $in: unique } }).select('name name_bn');
  return new Map(
    subjects.map((s) => [String(s._id), s.name_bn?.trim() || s.name?.trim() || 'Subject']),
  );
}

async function hostDisplayNameMap(hostUserIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(hostUserIds.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const [listed, users] = await Promise.all([
    LiveHost.find({ user_id: { $in: unique } }).select('user_id display_name'),
    User.find({ _id: { $in: unique } }).select('full_name_en full_name_bn email phone'),
  ]);
  const fromListed = new Map<string, string>();
  for (const h of listed) {
    const name = h.display_name?.trim();
    if (name) fromListed.set(String(h.user_id), name);
  }
  const fromUsers = new Map<string, string>();
  for (const h of users) {
    const name = personDisplayName(h)?.trim();
    if (name) fromUsers.set(String(h._id), name);
  }
  const out = new Map<string, string>();
  for (const id of unique) {
    const name = fromListed.get(id) || fromUsers.get(id);
    if (name) out.set(id, name);
  }
  return out;
}

/** Active listed host, or platform admin acting as host. */
async function assertAssignableHost(hostUserId: string) {
  const hostUser = await User.findOne({ _id: hostUserId, status: 'active' }).select(
    '_id is_super_admin user_type',
  );
  if (!hostUser) throw badRequest('Host user not found or inactive.');
  if (isPlatformAdmin(hostUser) || isLearningHost(hostUser)) return hostUser;
  const listed = await LiveHost.findOne({ user_id: hostUserId, is_active: true }).select('_id');
  if (!listed) {
    throw badRequest('Host must be an active listed live host (or a platform admin).');
  }
  return hostUser;
}

async function resolveExamSubjectId(raw?: string | null): Promise<mongoose.Types.ObjectId | undefined> {
  if (raw == null || raw === '') return undefined;
  const subject = await ExamSubject.findOne({ _id: raw, is_active: true }).select('_id');
  if (!subject) throw badRequest('Exam subject not found or inactive.');
  return subject._id as mongoose.Types.ObjectId;
}

function serializeLiveHost(
  doc: InstanceType<typeof LiveHost>,
  user?: {
    full_name_en?: string | null;
    full_name_bn?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null,
): LiveHostListItem {
  return {
    id: String(doc._id),
    user_id: String(doc.user_id),
    display_name: doc.display_name,
    bio: doc.bio || undefined,
    is_active: Boolean(doc.is_active),
    user_name: personDisplayName(user),
    user_email: user?.email?.trim() || undefined,
    user_phone: user?.phone?.trim() || undefined,
    created_at: doc.created_at.toISOString(),
    updated_at: doc.updated_at.toISOString(),
  };
}

function isPaidClass(doc: { access_type?: string }) {
  return doc.access_type === 'paid';
}

function freeAudienceOf(doc: { access_type?: string; free_audience?: string }): FreeClassAudience {
  if (isPaidClass(doc)) return 'selected';
  return doc.free_audience === 'all' ? 'all' : 'selected';
}

function recordingAudienceOf(doc: { recording_audience?: string }): RecordingAudience {
  if (doc.recording_audience === 'all' || doc.recording_audience === 'attended' || doc.recording_audience === 'enrolled') {
    return doc.recording_audience;
  }
  return 'off';
}

/** Legacy: marked paid by an admin. */
async function userHasPaid(user: { id: string; is_super_admin?: boolean; user_type?: string }) {
  if (isPlatformAdmin(user) || isLearningHost(user)) return true;
  const u = await User.findById(user.id).select('amount_received');
  return Number(u?.amount_received ?? 0) > 0;
}

/** Live packages the user currently owns. */
async function ownedLivePackages(user: { id: string; is_super_admin?: boolean; user_type?: string }): Promise<Set<string>> {
  if (isPlatformAdmin(user)) return new Set();
  const snap = await loadEntitlementSnapshot(user.id);
  return new Set(snap.live.keys());
}

function classPackageIds(doc: { package_ids?: unknown[] }): string[] {
  return (doc.package_ids ?? []).map(String);
}

function ownsClassPackage(doc: { package_ids?: unknown[] }, owned: Set<string>): boolean {
  return classPackageIds(doc).some((id) => owned.has(id));
}

function paymentAccessFor(
  doc: { access_type?: string; host_user_id: unknown; package_ids?: unknown[] },
  user: { id: string; is_super_admin?: boolean; user_type?: string },
  _hasPaid: boolean,
  owned: Set<string> = new Set(),
  permissionStatus?: LivePermissionStatus,
): { payment_blocked: boolean; payment_required_message?: string } {
  if (isPlatformAdmin(user) || isLearningHost(user)) return { payment_blocked: false };
  if (user.id === String(doc.host_user_id)) return { payment_blocked: false };
  // Free / open classes: join without buying any package.
  if (!isPaidClass(doc)) return { payment_blocked: false };
  // Paid class linked to a live package: enrollment required.
  if (classPackageIds(doc).length > 0) {
    if (ownsClassPackage(doc, owned) || permissionStatus === 'permitted' || permissionStatus === 'host') {
      return { payment_blocked: false };
    }
    return { payment_blocked: true, payment_required_message: LIVE_PACKAGE_REQUIRED_MESSAGE };
  }
  // Paid label but not attached to a package — still open after login.
  return { payment_blocked: false };
}

async function packageBriefsFor(
  docs: Array<{ package_ids?: unknown[] }>,
  owned: Set<string>,
): Promise<(doc: { package_ids?: unknown[] }) => LiveClassPackageBrief[] | undefined> {
  const briefs = await livePackageBriefs(docs.flatMap(classPackageIds));
  return (doc) => {
    const list = classPackageIds(doc).flatMap((id) => {
      const b = briefs.get(id);
      return b ? [{ ...b, owned: owned.has(id) }] : [];
    });
    return list.length ? list : undefined;
  };
}

function channelForId(id: string) {
  return `live_${id}`;
}

function videoPlatformOf(_doc: { video_platform?: string }): LiveVideoPlatform {
  return 'zoom';
}

const DEVICE_LOCK_MS = 90_000;

async function claimClassDevice(
  liveStreamId: unknown,
  userId: string,
  deviceId: string | undefined,
  role?: 'host' | 'audience' | 'support',
): Promise<void> {
  const existing = await LiveStreamGuest.findOne({
    live_stream_id: liveStreamId,
    user_id: userId,
  });
  if (
    deviceId &&
    existing?.device_id &&
    existing.device_id !== deviceId &&
    existing.last_seen_at &&
    Date.now() - new Date(existing.last_seen_at).getTime() < DEVICE_LOCK_MS
  ) {
    throw forbidden(
      'This live class is already open on another device (web or mobile). Leave there first, then join here.',
    );
  }
  await LiveStreamGuest.updateOne(
    { live_stream_id: liveStreamId, user_id: new mongoose.Types.ObjectId(userId) },
    {
      $set: {
        last_seen_at: new Date(),
        ...(role ? { role } : {}),
        ...(deviceId ? { device_id: deviceId } : {}),
      },
      $setOnInsert: {
        live_stream_id: liveStreamId,
        user_id: new mongoose.Types.ObjectId(userId),
        joined_at: new Date(),
      },
    },
    { upsert: true },
  );
}

export function liveStreamPlatformFilter(platform?: string) {
  if (platform === 'zoom') return { video_platform: 'zoom' as const };
  if (platform === 'agora') {
    return { $or: [{ video_platform: 'agora' }, { video_platform: { $exists: false } }] };
  }
  return {};
}

async function ensureZoomMeeting(doc: InstanceType<typeof LiveStream>) {
  if (!zoomConfigured()) {
    throw badRequest('Zoom is not configured on the server. Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET.');
  }
  if (doc.zoom_meeting_number) return;
  const meeting = await createZoomMeeting({
    topic: doc.topic,
    startTime: doc.scheduled_at,
    autoRecordCloud: Boolean(doc.auto_record_cloud),
  });
  doc.zoom_meeting_id = meeting.meeting_id;
  doc.zoom_meeting_number = meeting.meeting_number;
  doc.zoom_password = meeting.password;
  doc.zoom_join_url = meeting.join_url;
  await doc.save();
}

function serializeRecordedContents(
  items:
    | Array<{
        title?: string;
        source?: 'youtube' | 'zoom';
        url?: string;
        youtube_url?: string;
        passcode?: string;
      }>
    | undefined
    | null,
): Array<{
  title: string;
  source?: 'youtube' | 'zoom';
  url: string;
  youtube_url: string;
  passcode?: string;
}> {
  return cleanLiveStreamRecordedContents(
    (items ?? []).map((i) => ({
      title: i.title ?? '',
      source: i.source,
      url: i.url ?? i.youtube_url ?? '',
      youtube_url: i.youtube_url ?? i.url ?? '',
      passcode: i.passcode,
    })),
  ).map((item) => {
    const url = (item.url ?? item.youtube_url ?? '').trim();
    return {
      title: item.title,
      source: item.source,
      url,
      youtube_url: url,
      ...(item.passcode ? { passcode: item.passcode } : {}),
    };
  });
}

function startOfTodayMs() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

/** Ended/cancelled or scheduled before today → previous class. */
export function isPreviousClass(doc: {
  status: string;
  scheduled_at: Date | string;
}): boolean {
  if (doc.status === 'ended' || doc.status === 'cancelled') return true;
  return new Date(doc.scheduled_at).getTime() < startOfTodayMs();
}

/**
 * Previous-class recording. Admins and the host always can.
 * Learners follow the class switch: off, all users, people who attended, or enrolled users.
 */
function canViewPresentation(
  doc: { status: string; scheduled_at: Date | string; host_user_id: unknown; recording_audience?: string },
  user: { id: string; is_super_admin?: boolean; user_type?: string },
  opts: { attended: boolean; enrolled: boolean },
): boolean {
  if (isPlatformAdmin(user) || isLearningHost(user)) return true;
  if (user.id === String(doc.host_user_id)) return true;
  if (!isPreviousClass(doc)) return false;
  const audience = recordingAudienceOf(doc);
  if (audience === 'all') return true;
  if (audience === 'attended') return opts.attended;
  if (audience === 'enrolled') return opts.enrolled;
  return false;
}

function serializeSlides(
  slides: Array<{
    title?: string;
    context?: string;
    table?: LiveStreamSlide['table'];
    process?: LiveStreamSlide['process'];
  }> | undefined,
): LiveStreamSlide[] {
  return cleanLiveStreamSlides(
    (slides ?? []).map((s) => ({
      title: String(s.title ?? ''),
      context: String(s.context ?? ''),
      table: s.table,
      process: s.process,
    })),
  );
}

function serializePresentations(doc: {
  presentations?: Array<{ title?: string; slides?: unknown[] }>;
  slides?: unknown[];
}) {
  return normalizeLiveStreamPresentations({
    presentations: (doc.presentations ?? []).map((p) => ({
      title: String(p.title ?? ''),
      slides: serializeSlides(p.slides as Parameters<typeof serializeSlides>[0]),
    })),
    slides: serializeSlides(doc.slides as Parameters<typeof serializeSlides>[0]),
  });
}

function applyPresentationsToDoc(
  doc: InstanceType<typeof LiveStream>,
  presentationsInput?: Array<{ title?: string; slides?: unknown[] }> | null,
  slidesInput?: unknown[] | null,
) {
  const presentations = normalizeLiveStreamPresentations({
    presentations: presentationsInput
      ? presentationsInput.map((p) => ({
          title: String(p.title ?? ''),
          slides: serializeSlides(p.slides as Parameters<typeof serializeSlides>[0]),
        }))
      : undefined,
    slides: slidesInput
      ? serializeSlides(slidesInput as Parameters<typeof serializeSlides>[0])
      : undefined,
  });
  doc.presentations = presentations;
  doc.slides = flattenLiveStreamSlides({ presentations });
}

/** Today first (by time), then upcoming, then past. */
function sortByCurrentDateFirst<T extends { scheduled_at: Date | string }>(items: T[]): T[] {
  const startMs = startOfTodayMs();
  const end = new Date(startMs);
  end.setDate(end.getDate() + 1);
  const endMs = end.getTime();

  const today: T[] = [];
  const future: T[] = [];
  const past: T[] = [];
  for (const item of items) {
    const t = new Date(item.scheduled_at).getTime();
    if (t >= startMs && t < endMs) today.push(item);
    else if (t >= endMs) future.push(item);
    else past.push(item);
  }
  const byAsc = (a: T, b: T) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
  const byDesc = (a: T, b: T) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime();
  today.sort(byAsc);
  future.sort(byAsc);
  past.sort(byDesc);
  return [...today, ...future, ...past];
}

async function permissionFor(
  doc: {
    _id: unknown;
    access_type?: string;
    free_audience?: string;
    host_user_id: unknown;
    support_user_id?: unknown;
    status?: string;
    scheduled_at?: Date | string;
    package_ids?: unknown[];
  },
  userId: string,
  user: { is_super_admin?: boolean; user_type?: string },
  _hasPaid: boolean,
  owned: Set<string> = new Set(),
  hiddenPackageIds: Set<string> = new Set(),
): Promise<{ permission_status: LivePermissionStatus; can_join: boolean; can_host: boolean }> {
  const sessionId = String(doc._id);
  const hostUserId = String(doc.host_user_id);
  const supportUserId = doc.support_user_id ? String(doc.support_user_id) : '';
  // Host controls only for the assigned host/support (or platform admin).
  // Global learning hosts join as audience — keeps mobile "Join live class" simple.
  const canHost =
    userId === hostUserId || userId === supportUserId || isPlatformAdmin(user);
  if (userId === hostUserId || userId === supportUserId) {
    return { permission_status: 'host', can_join: true, can_host: true };
  }
  if (isPlatformAdmin(user)) {
    return { permission_status: 'permitted', can_join: true, can_host: true };
  }
  if (isLearningHost(user)) {
    return { permission_status: 'permitted', can_join: true, can_host: false };
  }

  const underHiddenPackage = classPackageIds(doc).some((id) => hiddenPackageIds.has(id));
  const inviteOnly =
    underHiddenPackage || freeAudienceOf(doc) === 'selected' || (isPaidClass(doc) && classPackageIds(doc).length > 0);

  // Open free classes (not selected / not under a hidden package).
  if (!isPaidClass(doc) && !inviteOnly) {
    return { permission_status: 'permitted', can_join: true, can_host: false };
  }

  // Selected / enrolled / invite: join without extra admin approval at join time.
  if (inviteOnly) {
    if (!underHiddenPackage && ownsClassPackage(doc, owned)) {
      return { permission_status: 'permitted', can_join: true, can_host: false };
    }
    const invite = await LiveStreamInvite.findOne({ live_stream_id: sessionId, user_id: userId }).lean();
    if (invite) return { permission_status: 'permitted', can_join: true, can_host: false };
    return { permission_status: 'not_permitted', can_join: false, can_host: false };
  }

  // Paid label but not on a package: any registered (logged-in) user may join.
  return { permission_status: 'permitted', can_join: true, can_host: false };
}

function liveClassAccessType(doc: { access_type?: string }): LiveClassAccessType {
  return doc.access_type === 'paid' ? 'paid' : 'free';
}

function serializeBase(doc: InstanceType<typeof LiveStream>, includeSlides = true) {
  const presentations = serializePresentations(doc);
  const slides = flattenLiveStreamSlides({ presentations });
  const recorded = serializeRecordedContents(doc.recorded_contents);
  const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
  return {
    id: String(doc._id),
    topic: doc.topic,
    details: doc.details || undefined,
    scheduled_at: doc.scheduled_at.toISOString(),
    status: doc.status,
    channel_name: doc.channel_name,
    video_platform: videoPlatformOf(doc),
    host_user_id: String(doc.host_user_id),
    ...(doc.support_user_id ? { support_user_id: String(doc.support_user_id) } : {}),
    ...(examSubjectId ? { exam_subject_id: examSubjectId } : {}),
    created_at: doc.created_at.toISOString(),
    updated_at: doc.updated_at.toISOString(),
    started_at: doc.started_at?.toISOString(),
    ended_at: doc.ended_at?.toISOString(),
    is_previous: isPreviousClass(doc),
    slide_count: slides.length,
    presentation_count: presentations.length,
    allow_guest_messages: Boolean(doc.allow_guest_messages),
    allow_guest_speech: Boolean(doc.allow_guest_speech),
    allow_guest_video: Boolean(doc.allow_guest_video),
    access_type: liveClassAccessType(doc),
    free_audience: freeAudienceOf(doc),
    recording_audience: recordingAudienceOf(doc),
    auto_record_cloud: Boolean(doc.auto_record_cloud),
    recorded_content_count: recorded.length,
    ...(includeSlides
      ? { slides, presentations, recorded_contents: recorded }
      : {}),
  };
}

export async function listLiveStreamsForUser(
  user: { id: string; is_super_admin?: boolean; user_type?: string },
  opts?: { video_platform?: string; exam_subject_id?: string },
): Promise<LiveStreamListItem[]> {
  const subjectFilter =
    opts?.exam_subject_id && mongoose.isValidObjectId(opts.exam_subject_id)
      ? { exam_subject_id: opts.exam_subject_id }
      : {};
  const items = await LiveStream.find({
    is_active: true,
    status: { $in: ['scheduled', 'live', 'paused', 'ended'] },
    ...liveStreamPlatformFilter(opts?.video_platform),
    ...subjectFilter,
  })
    .sort({ scheduled_at: -1 })
    .limit(100);

  const hostIds = [
    ...new Set(
      items.flatMap((i) =>
        [String(i.host_user_id), i.support_user_id ? String(i.support_user_id) : ''].filter(Boolean),
      ),
    ),
  ];
  const subjectIds = items
    .map((i) => (i.exam_subject_id ? String(i.exam_subject_id) : ''))
    .filter(Boolean);
  const [hostName, subjectName] = await Promise.all([
    hostDisplayNameMap(hostIds),
    subjectNameMap(subjectIds),
  ]);

  const hasPaid = await userHasPaid(user);
  const owned = await ownedLivePackages(user);
  const hiddenPackageIds = await hiddenLivePackageIdSet();
  const packagesOf = await packageBriefsFor(items, owned);
  const attendedIds = new Set(
    (
      await LiveStreamGuest.find({
        user_id: user.id,
        live_stream_id: { $in: items.map((item) => item._id) },
      })
        .select('live_stream_id')
        .lean()
    ).map((row) => String(row.live_stream_id)),
  );
  const result: LiveStreamListItem[] = [];
  for (const doc of items) {
    const perm = await permissionFor(doc, user.id, user, hasPaid, owned, hiddenPackageIds);
    const previous = isPreviousClass(doc);
    const presentations = serializePresentations(doc);
    const slides = flattenLiveStreamSlides({ presentations });
    const recorded = serializeRecordedContents(doc.recorded_contents);
    const payment = paymentAccessFor(doc, user, hasPaid, owned, perm.permission_status);
    const packages = packagesOf(doc);
    const viewPresentation = canViewPresentation(doc, user, {
      attended: attendedIds.has(String(doc._id)),
      enrolled: ownsClassPackage(doc, owned),
    });
    const underHidden = classPackageIds(doc).some((id) => hiddenPackageIds.has(id));
    // Hidden-package classes: only permitted / host / admin see them — never listed for others.
    if (underHidden && perm.permission_status === 'not_permitted') continue;
    // Public paid packages stay visible for enroll CTA; other locked classes stay hidden.
    if (perm.permission_status === 'not_permitted' && !viewPresentation && !(packages && packages.length)) continue;
    const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
    result.push({
      id: String(doc._id),
      topic: doc.topic,
      details: doc.details || undefined,
      scheduled_at: doc.scheduled_at.toISOString(),
      status: doc.status,
      video_platform: videoPlatformOf(doc),
      host_user_id: String(doc.host_user_id),
      host_name: hostName.get(String(doc.host_user_id)) || undefined,
      ...(doc.support_user_id
        ? {
            support_user_id: String(doc.support_user_id),
            support_name: hostName.get(String(doc.support_user_id)) || undefined,
          }
        : {}),
      ...(examSubjectId
        ? {
            exam_subject_id: examSubjectId,
            exam_subject_name: subjectName.get(examSubjectId),
          }
        : {}),
      permission_status: perm.permission_status,
      can_join: perm.can_join && doc.status === 'live' && !payment.payment_blocked,
      can_host: perm.can_host,
      is_previous: previous,
      slide_count: slides.length,
      presentation_count: presentations.length,
      recorded_content_count: viewPresentation ? recorded.length : 0,
      allow_guest_messages: Boolean(doc.allow_guest_messages),
      allow_guest_speech: Boolean(doc.allow_guest_speech),
      access_type: liveClassAccessType(doc),
      free_audience: freeAudienceOf(doc),
      recording_audience: recordingAudienceOf(doc),
      auto_record_cloud: Boolean(doc.auto_record_cloud),
      payment_blocked: payment.payment_blocked,
      ...(payment.payment_blocked
        ? { payment_required_message: payment.payment_required_message }
        : {}),
      ...(packages ? { packages } : {}),
      can_view_presentation: viewPresentation,
      created_at: doc.created_at.toISOString(),
      updated_at: doc.updated_at.toISOString(),
    });
  }
  return sortByCurrentDateFirst(result);
}

export async function getLiveStreamForUser(
  id: string,
  user: { id: string; is_super_admin?: boolean; user_type?: string },
) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  const supportId = doc.support_user_id ? String(doc.support_user_id) : undefined;
  const nameMap = await hostDisplayNameMap(
    [String(doc.host_user_id), supportId].filter((v): v is string => Boolean(v)),
  );
  const host_name = nameMap.get(String(doc.host_user_id)) || (await resolveHostName(doc.host_user_id));
  const support_name = supportId ? nameMap.get(supportId) : undefined;
  const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
  const subjectNames = examSubjectId ? await subjectNameMap([examSubjectId]) : new Map();
  const hasPaid = await userHasPaid(user);
  const owned = await ownedLivePackages(user);
  const hiddenPackageIds = await hiddenLivePackageIdSet();
  const perm = await permissionFor(doc, user.id, user, hasPaid, owned, hiddenPackageIds);
  const inviteCount = await LiveStreamInvite.countDocuments({ live_stream_id: doc._id });
  const presentations = serializePresentations(doc);
  const slides = flattenLiveStreamSlides({ presentations });
  const recorded = serializeRecordedContents(doc.recorded_contents);
  const payment = paymentAccessFor(doc, user, hasPaid, owned, perm.permission_status);
  const packages = (await packageBriefsFor([doc], owned))(doc);
  const attended = await LiveStreamGuest.exists({ live_stream_id: doc._id, user_id: user.id });
  const viewPresentation = canViewPresentation(doc, user, {
    attended: Boolean(attended),
    enrolled: ownsClassPackage(doc, owned),
  });
  const underHidden = classPackageIds(doc).some((id) => hiddenPackageIds.has(id));
  // Hidden-package classes are never visible unless the user is permitted (invited) or host/admin.
  if (underHidden && perm.permission_status === 'not_permitted') {
    throw forbidden('This class is not available for your account.');
  }
  if (perm.permission_status === 'not_permitted' && !viewPresentation && !(packages && packages.length)) {
    throw forbidden('This class is not available for your account.');
  }
  return {
    ...serializeBase(doc, false),
    slides: viewPresentation ? slides : [],
    presentations: viewPresentation ? presentations : [],
    slide_count: slides.length,
    presentation_count: presentations.length,
    recorded_contents: viewPresentation ? recorded : [],
    recorded_content_count: viewPresentation ? recorded.length : 0,
    can_view_presentation: viewPresentation,
    host_name,
    ...(supportId ? { support_user_id: supportId, support_name } : {}),
    ...(examSubjectId
      ? { exam_subject_id: examSubjectId, exam_subject_name: subjectNames.get(examSubjectId) }
      : {}),
    invite_count: inviteCount,
    permission_status: perm.permission_status,
    can_join: perm.can_join && doc.status === 'live' && !payment.payment_blocked,
    can_host: perm.can_host,
    payment_blocked: payment.payment_blocked,
    ...(payment.payment_blocked
      ? { payment_required_message: payment.payment_required_message }
      : {}),
    ...(packages ? { packages } : {}),
  };
}

export async function listAdminLiveStreams(limit: number, skip: number, opts?: { video_platform?: string }) {
  const filter = { is_active: true, ...liveStreamPlatformFilter(opts?.video_platform) };
  const [total, items] = await Promise.all([
    LiveStream.countDocuments(filter),
    LiveStream.find(filter).sort({ scheduled_at: -1 }).skip(skip).limit(limit),
  ]);
  const ids = items.map((i) => i._id);
  const counts = await LiveStreamInvite.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { live_stream_id: { $in: ids } } },
    { $group: { _id: '$live_stream_id', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const hostIds = [...new Set(items.map((i) => String(i.host_user_id)))];
  const subjectIds = items
    .map((i) => (i.exam_subject_id ? String(i.exam_subject_id) : ''))
    .filter(Boolean);
  const [hostName, subjectName] = await Promise.all([
    hostDisplayNameMap(hostIds),
    subjectNameMap(subjectIds),
  ]);
  return {
    total,
    items: sortByCurrentDateFirst(
      items.map((doc) => {
        const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
        return {
          ...serializeBase(doc, false),
          host_name: hostName.get(String(doc.host_user_id)) || undefined,
          ...(examSubjectId
            ? {
                exam_subject_id: examSubjectId,
                exam_subject_name: subjectName.get(examSubjectId),
              }
            : {}),
          invite_count: countMap.get(String(doc._id)) ?? 0,
          permission_status: 'host' as const,
          can_join: true,
          can_host: true,
          can_view_presentation: true,
        };
      }),
    ),
  };
}

export async function listHostingLiveStreams(
  user: { id: string },
  opts?: { video_platform?: string },
): Promise<LiveStreamListItem[]> {
  const items = await LiveStream.find({
    is_active: true,
    host_user_id: user.id,
    status: { $in: ['scheduled', 'live', 'paused'] },
    ...liveStreamPlatformFilter(opts?.video_platform),
  })
    .sort({ scheduled_at: -1 })
    .limit(100);

  const hostName = await resolveHostName(user.id);
  const subjectIds = items
    .map((i) => (i.exam_subject_id ? String(i.exam_subject_id) : ''))
    .filter(Boolean);
  const subjectName = await subjectNameMap(subjectIds);

  const result: LiveStreamListItem[] = items.flatMap((doc) => {
    const presentations = serializePresentations(doc);
    const slides = flattenLiveStreamSlides({ presentations });
    const previous = isPreviousClass(doc);
    // Host desk lists only this user's coming classes: live, paused, or still upcoming.
    if (previous && doc.status !== 'live' && doc.status !== 'paused') return [];
    const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
    return {
      id: String(doc._id),
      topic: doc.topic,
      details: doc.details || undefined,
      scheduled_at: doc.scheduled_at.toISOString(),
      status: doc.status,
      video_platform: videoPlatformOf(doc),
      host_user_id: String(doc.host_user_id),
      host_name: hostName,
      ...(examSubjectId
        ? {
            exam_subject_id: examSubjectId,
            exam_subject_name: subjectName.get(examSubjectId),
          }
        : {}),
      permission_status: 'host' as const,
      can_join: doc.status === 'live',
      can_host: true,
      is_previous: previous,
      slide_count: slides.length,
      presentation_count: presentations.length,
      allow_guest_messages: Boolean(doc.allow_guest_messages),
      allow_guest_speech: Boolean(doc.allow_guest_speech),
      access_type: liveClassAccessType(doc),
      auto_record_cloud: Boolean(doc.auto_record_cloud),
      can_view_presentation: true,
      created_at: doc.created_at.toISOString(),
      updated_at: doc.updated_at.toISOString(),
    };
  });

  return sortByCurrentDateFirst(result);
}

export async function getMyLiveHostProfile(userId: string): Promise<LiveHostListItem | null> {
  const doc = await LiveHost.findOne({ user_id: userId });
  if (!doc) return null;
  const user = await User.findById(userId).select('full_name_en full_name_bn email phone');
  return serializeLiveHost(doc, user);
}

export async function listLiveHosts(): Promise<LiveHostListItem[]> {
  const items = await LiveHost.find({}).sort({ display_name: 1 });
  const userIds = items.map((i) => i.user_id);
  const users =
    userIds.length > 0
      ? await User.find({ _id: { $in: userIds } }).select('full_name_en full_name_bn email phone')
      : [];
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return items.map((doc) => serializeLiveHost(doc, byId.get(String(doc.user_id))));
}

export async function listLiveHostOptions(): Promise<LiveHostOption[]> {
  const items = await LiveHost.find({ is_active: true }).sort({ display_name: 1 });
  return items.map((doc) => ({
    id: String(doc._id),
    user_id: String(doc.user_id),
    display_name: doc.display_name,
  }));
}

export async function createLiveHost(dto: CreateLiveHostDto): Promise<LiveHostListItem> {
  const user = await User.findOne({ _id: dto.user_id, status: 'active' }).select(
    'full_name_en full_name_bn email phone',
  );
  if (!user) throw badRequest('User not found or inactive.');
  const existing = await LiveHost.findOne({ user_id: dto.user_id });
  if (existing) throw badRequest('This user is already a listed live host.');
  const doc = await LiveHost.create({
    user_id: dto.user_id,
    display_name: dto.display_name.trim(),
    bio: dto.bio?.trim() || undefined,
    is_active: dto.is_active !== false,
  });
  return serializeLiveHost(doc, user);
}

export async function updateLiveHost(id: string, dto: UpdateLiveHostDto): Promise<LiveHostListItem> {
  const doc = await LiveHost.findById(id);
  if (!doc) throw notFound('Live host not found');
  if (dto.display_name !== undefined) doc.display_name = dto.display_name.trim();
  if (dto.bio !== undefined) doc.bio = dto.bio?.trim() || undefined;
  if (dto.is_active !== undefined) doc.is_active = dto.is_active;
  await doc.save();
  const user = await User.findById(doc.user_id).select('full_name_en full_name_bn email phone');
  return serializeLiveHost(doc, user);
}

export async function deleteLiveHost(id: string) {
  const doc = await LiveHost.findById(id);
  if (!doc) throw notFound('Live host not found');
  await doc.deleteOne();
  return { id: String(doc._id), deleted: true };
}

export async function createLiveStream(dto: CreateLiveStreamDto, actorId: string) {
  if (dto.scheduled_at.getTime() < Date.now() - 60_000) {
    throw badRequest('Scheduled time must be in the future (or within the last minute).');
  }

  let hostUserId = actorId;
  if (dto.host_user_id) {
    const hostUser = await assertAssignableHost(dto.host_user_id);
    hostUserId = String(hostUser._id);
  } else {
    // Creating admin defaults as host (platform admin is always allowed).
    await assertAssignableHost(actorId);
  }

  const examSubjectId = await resolveExamSubjectId(dto.exam_subject_id);

  const tempId = new mongoose.Types.ObjectId();
  if (!zoomConfigured()) {
    throw badRequest('Zoom is not configured on the server. Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET.');
  }
  const presentations = normalizeLiveStreamPresentations({
    presentations: dto.presentations,
    slides: dto.slides,
  });
  const doc = await LiveStream.create({
    _id: tempId,
    topic: dto.topic,
    details: dto.details,
    scheduled_at: dto.scheduled_at,
    status: 'scheduled',
    channel_name: channelForId(String(tempId)),
    video_platform: 'zoom',
    host_user_id: hostUserId,
    ...(dto.support_user_id ? { support_user_id: dto.support_user_id } : {}),
    ...(examSubjectId ? { exam_subject_id: examSubjectId } : {}),
    created_by: actorId,
    is_active: true,
    presentations,
    slides: flattenLiveStreamSlides({ presentations }),
    access_type: dto.access_type === 'paid' ? 'paid' : 'free',
    // Free = every signed-in user unless the admin chose "selected users only" (invite list).
    free_audience: dto.access_type === 'paid' || dto.free_audience === 'selected' ? 'selected' : 'all',
    recording_audience: dto.recording_audience ?? 'off',
    auto_record_cloud: Boolean(dto.auto_record_cloud),
    recorded_contents: dto.recorded_contents
      ? serializeRecordedContents(dto.recorded_contents)
      : [],
  });

  await ensureZoomMeeting(doc);

  if (dto.invite_user_ids?.length) {
    await addInvites(String(doc._id), dto.invite_user_ids, actorId);
  }

  return getLiveStreamForUser(String(doc._id), {
    id: actorId,
    user_type: 'admin',
    is_super_admin: true,
  });
}

/** Schedules the next class date for one subject of a live package, up to that subject’s class amount. */
export async function scheduleSubjectClass(packageId: string, dto: ScheduleSubjectClassDto, actorId: string) {
  if (!mongoose.isValidObjectId(packageId)) throw notFound('Subject not found');
  const pkg = await AccessPackage.findOne({ _id: packageId, kind: 'live', is_deleted: false });
  if (!pkg) throw notFound('Subject not found');
  const subjectIds = [...new Set([...(pkg.exam_subject_ids ?? []).map(String), pkg.exam_subject_id ? String(pkg.exam_subject_id) : ''].filter(Boolean))];
  if (subjectIds.length !== 1) throw badRequest('Add one subject to this package before scheduling classes.');
  const limit = pkg.class_limit ?? 0;
  if (limit < 1) throw badRequest('Set how many classes this subject includes.');
  const scheduled = await LiveStream.countDocuments({ is_active: true, package_ids: pkg._id, status: { $ne: 'cancelled' } });
  if (scheduled >= limit) throw badRequest(`This subject already has its ${limit} classes. Raise the class amount to add another date.`);
  const hiddenPkgs = await hiddenLivePackageIdSet();
  const underHidden = hiddenPkgs.has(String(pkg._id));
  // Hidden package classes are always invite-only (admin-selected users).
  const accessType = underHidden
    ? 'free'
    : dto.access_type === 'free'
      ? 'free'
      : 'paid';
  const freeAudience =
    underHidden || dto.free_audience === 'selected' || accessType === 'paid' ? 'selected' : 'all';
  const hostId = typeof dto.host_user_id === 'string' && dto.host_user_id.trim() ? dto.host_user_id.trim() : undefined;
  const supportId =
    typeof dto.support_user_id === 'string' && dto.support_user_id.trim() ? dto.support_user_id.trim() : undefined;
  const created = await createLiveStream(
    {
      topic: dto.topic,
      details: dto.details || undefined,
      scheduled_at: dto.scheduled_at,
      exam_subject_id: subjectIds[0],
      access_type: accessType,
      free_audience: freeAudience,
      recording_audience: dto.recording_audience ?? 'off',
      video_platform: 'zoom',
      auto_record_cloud: Boolean(dto.auto_record_cloud),
      ...(hostId ? { host_user_id: hostId } : {}),
      ...(supportId ? { support_user_id: supportId } : {}),
    },
    actorId,
  );
  await LiveStream.updateOne({ _id: created.id }, { $addToSet: { package_ids: pkg._id } });
  return created;
}

export async function updateLiveStream(id: string, dto: UpdateLiveStreamDto) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (dto.topic !== undefined) doc.topic = dto.topic;
  if (dto.details !== undefined) doc.details = dto.details ?? undefined;
  if (dto.scheduled_at !== undefined) doc.scheduled_at = dto.scheduled_at;
  if (dto.presentations !== undefined) {
    applyPresentationsToDoc(doc, dto.presentations, undefined);
  } else if (dto.slides !== undefined) {
    applyPresentationsToDoc(doc, undefined, dto.slides);
  }
  if (dto.recorded_contents !== undefined) {
    doc.recorded_contents = serializeRecordedContents(dto.recorded_contents);
  }
  if (dto.auto_record_cloud !== undefined && videoPlatformOf(doc) === 'zoom') {
    doc.auto_record_cloud = Boolean(dto.auto_record_cloud);
    if (doc.zoom_meeting_number) {
      await ensureZoomCloudRecording(doc.zoom_meeting_number, doc.auto_record_cloud);
    }
  }
  if (dto.host_user_id !== undefined && String(doc.host_user_id) !== dto.host_user_id) {
    const hostUser = await assertAssignableHost(dto.host_user_id);
    doc.host_user_id = hostUser._id as typeof doc.host_user_id;
  }
  if (dto.support_user_id !== undefined) {
    if (dto.support_user_id === null) doc.set('support_user_id', undefined);
    else {
      const support = await assertAssignableHost(dto.support_user_id);
      doc.support_user_id = support._id as typeof doc.support_user_id;
    }
  }
  if (dto.exam_subject_id !== undefined) {
    if (dto.exam_subject_id === null) {
      doc.set('exam_subject_id', undefined);
    } else {
      doc.exam_subject_id = await resolveExamSubjectId(dto.exam_subject_id);
    }
  }
  if (dto.access_type !== undefined) {
    doc.access_type = dto.access_type === 'paid' ? 'paid' : 'free';
  }
  if (dto.free_audience !== undefined) {
    doc.free_audience = dto.free_audience === 'all' ? 'all' : 'selected';
  }
  if (dto.recording_audience !== undefined) {
    doc.recording_audience = dto.recording_audience;
  }
  if (dto.status !== undefined) {
    doc.status = dto.status;
    if (dto.status === 'live') {
      if (!doc.started_at) doc.started_at = new Date();
      doc.set('ended_at', undefined);
    }
    if (dto.status === 'paused') {
      // keep started_at; do not set ended_at — session can resume
    }
    if ((dto.status === 'ended' || dto.status === 'cancelled') && !doc.ended_at) {
      doc.ended_at = new Date();
    }
  }
  await doc.save();
  const host_name = await resolveHostName(doc.host_user_id);
  const examSubjectId = doc.exam_subject_id ? String(doc.exam_subject_id) : undefined;
  const subjectNames = examSubjectId ? await subjectNameMap([examSubjectId]) : new Map();
  return {
    ...serializeBase(doc, true),
    host_name,
    ...(examSubjectId
      ? { exam_subject_id: examSubjectId, exam_subject_name: subjectNames.get(examSubjectId) }
      : {}),
    can_view_presentation: true,
    can_host: true,
    permission_status: 'host' as const,
    can_join: doc.status === 'live',
  };
}

export async function softDeleteLiveStream(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  doc.is_active = false;
  if (doc.status === 'live' || doc.status === 'paused') {
    doc.status = 'ended';
    doc.ended_at = new Date();
  }
  await doc.save();
  return { id: String(doc._id), deleted: true };
}

export async function startLiveStream(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (videoPlatformOf(doc) === 'zoom') {
    await ensureZoomMeeting(doc);
    if (doc.zoom_meeting_number) {
      await ensureZoomFocusMode(doc.zoom_meeting_number);
      if (doc.auto_record_cloud) {
        await ensureZoomCloudRecording(doc.zoom_meeting_number, true);
      }
    }
  }
  return updateLiveStream(id, { status: 'live' });
}

export async function pauseLiveStream(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (doc.status !== 'live') throw badRequest('Only a live session can be paused.');
  return updateLiveStream(id, { status: 'paused' });
}

export async function resumeLiveStream(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (doc.status !== 'paused') throw badRequest('Only a paused session can be resumed.');
  return updateLiveStream(id, { status: 'live' });
}

/** Restart an ended class on the same session (no delete / recreate). */
export async function restartLiveStream(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (doc.status !== 'ended' && doc.status !== 'cancelled') {
    throw badRequest('Only an ended or cancelled session can be restarted.');
  }
  if (videoPlatformOf(doc) === 'zoom') {
    await ensureZoomMeeting(doc);
    if (doc.zoom_meeting_number) {
      await ensureZoomFocusMode(doc.zoom_meeting_number);
      if (doc.auto_record_cloud) {
        await ensureZoomCloudRecording(doc.zoom_meeting_number, true);
      }
    }
  }
  return updateLiveStream(id, { status: 'live' });
}

export async function endLiveStream(id: string) {
  return updateLiveStream(id, { status: 'ended' });
}

export async function listInvites(id: string) {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  const invites = await LiveStreamInvite.find({ live_stream_id: doc._id }).sort({ created_at: -1 });
  const userIds = invites.map((i) => i.user_id);
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } }).select('full_name_en full_name_bn email phone')
    : [];
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return invites.map((inv) => {
    const u = byId.get(String(inv.user_id));
    return {
      id: String(inv._id),
      user_id: String(inv.user_id),
      name: personDisplayName(u) || 'Unknown',
      email: u?.email,
      phone: u?.phone,
      invited_at: inv.created_at.toISOString(),
    };
  });
}

export async function addInvites(sessionId: string, userIds: string[], actorId: string) {
  const doc = await LiveStream.findOne({ _id: sessionId, is_active: true });
  if (!doc) throw notFound('Live session not found');
  const unique = [...new Set(userIds)];
  const users = await User.find({ _id: { $in: unique }, status: 'active' }).select('_id');
  const valid = new Set(users.map((u) => String(u._id)));
  const ops = [...valid].map((userId) => ({
    updateOne: {
      filter: {
        live_stream_id: doc._id,
        user_id: new mongoose.Types.ObjectId(userId),
      },
      update: {
        $setOnInsert: {
          live_stream_id: doc._id,
          user_id: new mongoose.Types.ObjectId(userId),
          invited_by: new mongoose.Types.ObjectId(actorId),
        },
      },
      upsert: true,
    },
  }));
  if (ops.length) await LiveStreamInvite.bulkWrite(ops);
  return listInvites(sessionId);
}

export async function removeInvite(sessionId: string, userId: string) {
  const res = await LiveStreamInvite.deleteOne({ live_stream_id: sessionId, user_id: userId });
  if (res.deletedCount === 0) throw notFound('Invite not found');
  return { removed: true };
}

export async function revokeInvites(sessionId: string, userIds: string[]) {
  const doc = await LiveStream.findOne({ _id: sessionId, is_active: true });
  if (!doc) throw notFound('Live session not found');
  const unique = [...new Set(userIds)];
  const res = await LiveStreamInvite.deleteMany({
    live_stream_id: doc._id,
    user_id: { $in: unique },
  });
  return { removed: res.deletedCount ?? 0, invites: await listInvites(sessionId) };
}

export async function joinLiveStream(
  id: string,
  user: { id: string; is_super_admin?: boolean; user_type?: string },
  opts?: { as_host?: boolean; device_id?: string },
): Promise<LiveStreamJoinPayload> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (doc.status === 'cancelled') throw badRequest('This session was cancelled.');
  if (doc.status === 'ended') throw badRequest('This session has ended. Ask an admin to restart it.');

  const hasPaid = await userHasPaid(user);
  const owned = await ownedLivePackages(user);
  const hiddenPackageIds = await hiddenLivePackageIdSet();
  const perm = await permissionFor(doc, user.id, user, hasPaid, owned, hiddenPackageIds);
  const payment = paymentAccessFor(doc, user, hasPaid, owned, perm.permission_status);
  if (payment.payment_blocked) {
    throw forbidden(payment.payment_required_message ?? PAID_LIVE_CLASS_UNPAID_MESSAGE);
  }
  if (!perm.can_join) {
    throw forbidden('You are not permitted to join this live session. Ask an admin for access.');
  }

  const isSupport = Boolean(doc.support_user_id) && user.id === String(doc.support_user_id);
  const wantsHost = Boolean(opts?.as_host);
  // Only assigned host/support or platform admin may open host start — not global learning hosts.
  const mayHost = user.id === String(doc.host_user_id) || isSupport || isPlatformAdmin(user);
  const role: 'host' | 'audience' = wantsHost && mayHost ? 'host' : 'audience';

  if (doc.status === 'paused' && role !== 'host') {
    throw badRequest('This live class is paused. Please wait for the host to resume.');
  }
  if (doc.status === 'scheduled' && role !== 'host') {
    throw badRequest('This live class has not started yet.');
  }

  await claimClassDevice(doc._id, user.id, opts?.device_id, isSupport && role === 'host' ? 'support' : role);

  doc.video_platform = 'zoom';
  if (!doc.zoom_meeting_number) await ensureZoomMeeting(doc);
  // Re-assert no waiting room / no Zoom auth on every join (existing meetings may have drifted).
  await ensureOpenAnonymousJoin(doc.zoom_meeting_number!);
  const userDoc = await User.findById(user.id).select('full_name_en full_name_bn email phone');
  const host_name = await resolveHostName(doc.host_user_id);
  // Host joins with the Zoom account ZAK, which otherwise labels the host as the Zoom
  // account owner. Guests must see the host name set on this class.
  const userName =
    role === 'host' && !isSupport
      ? host_name?.trim() || zoomParticipantName(userDoc)
      : zoomParticipantName(userDoc);
  let zak: string | undefined;
  // Fresh ZAK = Zoom account owner — any assigned ProAssist host starts without Zoom login.
  if (role === 'host' && !isSupport) {
    zak = await fetchZoomZakToken();
    if (!zak?.trim()) {
      throw badRequest('Could not get Zoom host credentials. Check ZOOM_ACCOUNT_ID / CLIENT_ID / CLIENT_SECRET.');
    }
  }
  const password = doc.zoom_password ?? '';
  const webClientUrl = buildZoomWebClientUrl({
    meetingNumber: doc.zoom_meeting_number!,
    password,
    role: isSupport ? 'audience' : role,
    zak,
    userName: isSupport ? `Support · ${zoomParticipantName(userDoc)}` : userName,
  });
  // Current web + mobile clients join in-app with the SDK signature; web_client_url only serves older app builds.
  const sdk = buildZoomSdkSignature(doc.zoom_meeting_number!, isSupport ? 'audience' : role);
  return {
    video_platform: 'zoom',
    meeting_number: doc.zoom_meeting_number!,
    password,
    web_client_url: webClientUrl,
    user_name: userName,
    user_email: undefined,
    zak,
    ...(sdk
      ? {
          signature: sdk.signature,
          sdk_key: sdk.sdk_key,
          signature_expires_at: sdk.expire_at,
        }
      : {}),
    role,
    topic: doc.topic,
    status: doc.status,
    allow_guest_messages: Boolean(doc.allow_guest_messages),
    allow_guest_speech: Boolean(doc.allow_guest_speech),
    allow_guest_video: Boolean(doc.allow_guest_video),
    host_name,
  };
}

export async function setGuestMessagesAllowed(
  id: string,
  allow: boolean,
): Promise<LiveStreamListItem> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  doc.allow_guest_messages = allow;
  await doc.save();
  return {
    ...serializeBase(doc, false),
    invite_count: await LiveStreamInvite.countDocuments({ live_stream_id: doc._id }),
    permission_status: 'host',
    can_join: true,
    can_host: true,
    can_view_presentation: true,
  };
}

export async function setGuestVideoAllowed(
  id: string,
  allow: boolean,
): Promise<LiveStreamListItem> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  doc.allow_guest_video = allow;
  if (doc.zoom_meeting_number) {
    await updateZoomClassroom(doc.zoom_meeting_number, {
      allowSpeech: Boolean(doc.allow_guest_speech),
      allowVideo: allow,
    });
  }
  await doc.save();
  return {
    ...serializeBase(doc, false),
    invite_count: await LiveStreamInvite.countDocuments({ live_stream_id: doc._id }),
    permission_status: 'host',
    can_join: true,
    can_host: true,
    can_view_presentation: true,
  };
}

export async function touchLivePresence(id: string, userId: string, deviceId: string): Promise<void> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true }).select('_id');
  if (!doc) throw notFound('Live session not found');
  const guest = await LiveStreamGuest.findOne({ live_stream_id: doc._id, user_id: userId });
  if (!guest) return;
  if (guest.device_id && guest.device_id !== deviceId && Date.now() - new Date(guest.last_seen_at).getTime() < DEVICE_LOCK_MS) {
    throw forbidden(
      'This live class is already open on another device (web or mobile). Leave there first, then join here.',
    );
  }
  guest.device_id = deviceId;
  guest.last_seen_at = new Date();
  await guest.save();
}

export async function setGuestSpeechAllowed(
  id: string,
  allow: boolean,
): Promise<LiveStreamListItem> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  doc.allow_guest_speech = allow;
  if (doc.zoom_meeting_number) {
    await updateZoomGuestUnmuteAllowed(doc.zoom_meeting_number, allow, Boolean(doc.allow_guest_video));
  }
  await doc.save();
  return {
    ...serializeBase(doc, false),
    invite_count: await LiveStreamInvite.countDocuments({ live_stream_id: doc._id }),
    permission_status: 'host',
    can_join: true,
    can_host: true,
    can_view_presentation: true,
  };
}

export async function sendGuestMessage(
  id: string,
  user: { id: string; is_super_admin?: boolean; user_type?: string },
  body: string,
): Promise<LiveStreamGuestMessageItem> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  if (!doc.allow_guest_messages) {
    throw badRequest('The host is not accepting guest messages right now.');
  }
  if (doc.status !== 'live') {
    throw badRequest('You can only message the host while the class is live.');
  }

  const hasPaid = await userHasPaid(user);
  const owned = await ownedLivePackages(user);
  const hiddenPackageIds = await hiddenLivePackageIdSet();
  const perm = await permissionFor(doc, user.id, user, hasPaid, owned, hiddenPackageIds);
  if (!perm.can_join) {
    throw forbidden('You are not permitted to message in this live session.');
  }
  const payment = paymentAccessFor(doc, user, hasPaid, owned, perm.permission_status);
  if (payment.payment_blocked) {
    throw forbidden(payment.payment_required_message ?? PAID_LIVE_CLASS_UNPAID_MESSAGE);
  }
  if (user.id === String(doc.host_user_id)) {
    throw badRequest('Host cannot send guest messages to themselves.');
  }

  const text = body.trim();
  if (!text) throw badRequest('Message cannot be empty.');

  const recent = await LiveStreamGuestMessage.findOne({
    live_stream_id: doc._id,
    from_user_id: user.id,
  })
    .sort({ created_at: -1 })
    .lean();
  if (recent && Date.now() - new Date(recent.created_at).getTime() < 2000) {
    throw badRequest('Please wait a moment before sending another message.');
  }

  const msg = await LiveStreamGuestMessage.create({
    live_stream_id: doc._id,
    from_user_id: user.id,
    body: text.slice(0, 500),
    created_at: new Date(),
  });

  const from = await User.findById(user.id).select('full_name_en full_name_bn email phone');
  return {
    id: String(msg._id),
    from_user_id: user.id,
    from_name: personDisplayName(from) || 'Guest',
    body: msg.body,
    created_at: msg.created_at.toISOString(),
  };
}

export async function listGuestMessages(
  id: string,
  opts?: { after?: string; limit?: number },
): Promise<LiveStreamGuestMessageItem[]> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');

  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);
  const filter: Record<string, unknown> = { live_stream_id: doc._id };
  if (opts?.after) {
    if (mongoose.isValidObjectId(opts.after)) {
      const afterDoc = await LiveStreamGuestMessage.findById(opts.after).lean();
      if (afterDoc) {
        filter.created_at = { $gt: afterDoc.created_at };
      }
    } else {
      const afterDate = new Date(opts.after);
      if (!Number.isNaN(afterDate.getTime())) {
        filter.created_at = { $gt: afterDate };
      }
    }
  }

  // Initial load: newest page (then chronological). Incremental poll: after cursor ascending.
  const messages = opts?.after
    ? await LiveStreamGuestMessage.find(filter).sort({ created_at: 1 }).limit(limit)
    : (
        await LiveStreamGuestMessage.find(filter).sort({ created_at: -1 }).limit(limit)
      ).reverse();

  const userIds = [...new Set(messages.map((m) => String(m.from_user_id)))];
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } }).select('full_name_en full_name_bn email phone')
    : [];
  const byId = new Map(users.map((u) => [String(u._id), u]));

  return messages.map((m) => {
    const u = byId.get(String(m.from_user_id));
    return {
      id: String(m._id),
      from_user_id: String(m.from_user_id),
      from_name: personDisplayName(u) || 'Guest',
      body: m.body,
      created_at: m.created_at.toISOString(),
    };
  });
}

export async function listGuests(id: string): Promise<LiveStreamGuestItem[]> {
  const doc = await LiveStream.findOne({ _id: id, is_active: true });
  if (!doc) throw notFound('Live session not found');
  const guests = await LiveStreamGuest.find({ live_stream_id: doc._id }).sort({ last_seen_at: -1 });
  const userIds = guests.map((g) => g.user_id);
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } }).select('full_name_en full_name_bn email phone')
    : [];
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return guests.map((g) => {
    const u = byId.get(String(g.user_id));
    return {
      id: String(g._id),
      user_id: String(g.user_id),
      name: personDisplayName(u) || 'Unknown',
      email: u?.email,
      phone: u?.phone,
      role: g.role,
      joined_at: g.joined_at.toISOString(),
      last_seen_at: g.last_seen_at.toISOString(),
    };
  });
}
