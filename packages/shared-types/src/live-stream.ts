import { z } from 'zod';
import {
  comparisonTableSchema,
  cleanComparisonTable,
  hasComparisonTableContent,
} from './comparison-table.js';
import {
  explanationProcessSchema,
  cleanExplanationProcess,
  hasProcessContent,
} from './explanation.js';

const mongoId = z.string().regex(/^[a-f\d]{24}$/i);

export const LIVE_CLASS_ACCESS_TYPES = ['free', 'paid'] as const;
export type LiveClassAccessType = (typeof LIVE_CLASS_ACCESS_TYPES)[number];

/** Free class: every signed-in user, or only the users an admin selects. Enrollment is not required. */
export const FREE_CLASS_AUDIENCES = ['all', 'selected'] as const;
export type FreeClassAudience = (typeof FREE_CLASS_AUDIENCES)[number];

/** Who may open a previous class recording. `off` hides it from learners. */
export const RECORDING_AUDIENCES = ['off', 'all', 'attended', 'enrolled'] as const;
export type RecordingAudience = (typeof RECORDING_AUDIENCES)[number];

/** Shown to unpaid users when a class is marked Paid. */
export const PAID_LIVE_CLASS_UNPAID_MESSAGE =
  'This Live Class only for Paid User. You are unpaid Mode. Pay to Enjoy Live Class.';

export const LIVE_VIDEO_PLATFORMS = ['agora', 'zoom'] as const;
export type LiveVideoPlatform = (typeof LIVE_VIDEO_PLATFORMS)[number];

export const LIVE_STREAM_STATUSES = ['scheduled', 'live', 'paused', 'ended', 'cancelled'] as const;
export type LiveStreamStatus = (typeof LIVE_STREAM_STATUSES)[number];

export const LIVE_PERMISSION_STATUSES = ['permitted', 'not_permitted', 'host'] as const;
export type LivePermissionStatus = (typeof LIVE_PERMISSION_STATUSES)[number];

/** Batch grant/revoke — large lists OK (Agora live supports many audience). */
const inviteUserIds = z.array(mongoId).max(5000);
const inviteUserIdsNonEmpty = inviteUserIds.min(1);

export const liveStreamSlideSchema = z.object({
  /** May be empty when the slide is table/process-only. */
  title: z.string().trim().max(300).default(''),
  context: z.string().trim().max(15000).default(''),
  table: comparisonTableSchema.optional(),
  process: explanationProcessSchema.optional(),
});

export const liveStreamSlidesSchema = z.array(liveStreamSlideSchema).max(80);

/** One named presentation deck — a class may have several. */
export const liveStreamPresentationSchema = z.object({
  title: z.string().trim().max(200).default(''),
  slides: liveStreamSlidesSchema.default([]),
});

export const liveStreamPresentationsSchema = z.array(liveStreamPresentationSchema).max(20);

export const LIVE_RECORDING_SOURCES = ['youtube', 'zoom'] as const;
export type LiveRecordingSource = (typeof LIVE_RECORDING_SOURCES)[number];

/** Previous-class video: YouTube embed or Zoom recording / MP4 share link. */
export const liveStreamRecordedContentSchema = z.object({
  title: z.string().trim().max(200).default(''),
  source: z.enum(LIVE_RECORDING_SOURCES).optional(),
  /** Preferred playback URL (YouTube watch/embed or Zoom rec/share/MP4). */
  url: z.string().trim().max(800).optional(),
  /** @deprecated Same as `url` — kept for older admin payloads. */
  youtube_url: z.string().trim().max(800).optional(),
  /**
   * Zoom cloud recording passcode (optional). Paid users never type this —
   * the app unlocks the share page automatically. Prefer pasting a Zoom share
   * link that already includes `?pwd=` (Embed passcode in shareable link).
   */
  passcode: z.string().trim().max(100).optional(),
});

export const liveStreamRecordedContentsSchema = z.array(liveStreamRecordedContentSchema).max(20);

export const createLiveStreamSchema = z.object({
  topic: z.string().trim().min(3).max(200),
  details: z.string().trim().max(5000).optional(),
  scheduled_at: z.coerce.date(),
  /** Assigned class host (defaults to creating admin). Prefer a listed LiveHost. */
  host_user_id: mongoId.optional(),
  /** Person who supports the host and can control guests. */
  support_user_id: mongoId.optional(),
  /** Optional exam subject this class is scheduled under. */
  exam_subject_id: mongoId.optional(),
  /** Optional invite list at create time. */
  invite_user_ids: inviteUserIds.optional(),
  /** @deprecated Prefer `presentations` — kept for older clients. */
  slides: liveStreamSlidesSchema.optional(),
  presentations: liveStreamPresentationsSchema.optional(),
  /** `free` = open to every signed-in user (no package); `paid` = enrolled package required. */
  access_type: z.enum(LIVE_CLASS_ACCESS_TYPES).optional().default('free'),
  /** Free classes: `all` signed-in users, or `selected` = only invited users. */
  free_audience: z.enum(FREE_CLASS_AUDIENCES).optional().default('all'),
  /** Previous recording: off, every user, people who attended, or enrolled users. */
  recording_audience: z.enum(RECORDING_AUDIENCES).optional().default('off'),
  /** `agora` (default) or `zoom` — selects the video provider for this class. */
  video_platform: z.enum(LIVE_VIDEO_PLATFORMS).optional().default('zoom'),
  /**
   * Zoom only: when true, meeting is created with cloud auto-record so recording
   * starts when the host starts the live class (Zoom Business cloud recording).
   */
  auto_record_cloud: z.boolean().optional().default(false),
  recorded_contents: liveStreamRecordedContentsSchema.optional(),
});

/** One class date under a live-package subject. The subject’s class amount is the limit. */
export const scheduleSubjectClassSchema = z.object({
  topic: z.string().trim().min(3, 'Enter a topic').max(200),
  details: z.string().trim().max(5000).optional().or(z.literal('')),
  scheduled_at: z.coerce.date(),
  host_user_id: mongoId.optional().or(z.literal('')),
  /** Co-host / support person (guest controls). */
  support_user_id: mongoId.optional().nullable().or(z.literal('')),
  /** Free = every signed-in user; paid = package enrollment required. */
  access_type: z.enum(LIVE_CLASS_ACCESS_TYPES).optional().default('paid'),
  free_audience: z.enum(FREE_CLASS_AUDIENCES).optional().default('all'),
  recording_audience: z.enum(RECORDING_AUDIENCES).optional().default('off'),
  auto_record_cloud: z.boolean().optional().default(false),
});
export type ScheduleSubjectClassDto = z.infer<typeof scheduleSubjectClassSchema>;

export const updateLiveStreamSchema = z.object({
  topic: z.string().trim().min(3).max(200).optional(),
  details: z.string().trim().max(5000).optional().nullable(),
  scheduled_at: z.coerce.date().optional(),
  status: z.enum(LIVE_STREAM_STATUSES).optional(),
  /** Reassign the class host (admin only). Prefer a listed LiveHost. */
  host_user_id: mongoId.optional(),
  support_user_id: mongoId.optional().nullable(),
  /** Set or clear the exam subject. */
  exam_subject_id: mongoId.optional().nullable(),
  /** @deprecated Prefer `presentations`. */
  slides: liveStreamSlidesSchema.optional(),
  presentations: liveStreamPresentationsSchema.optional(),
  access_type: z.enum(LIVE_CLASS_ACCESS_TYPES).optional(),
  free_audience: z.enum(FREE_CLASS_AUDIENCES).optional(),
  recording_audience: z.enum(RECORDING_AUDIENCES).optional(),
  /** Toggle cloud auto-record before the meeting is live (Zoom). */
  auto_record_cloud: z.boolean().optional(),
  /** Previous-class YouTube links (download from Zoom cloud → upload to YouTube → paste here). */
  recorded_contents: liveStreamRecordedContentsSchema.optional(),
});

export const createLiveHostSchema = z.object({
  user_id: mongoId,
  display_name: z.string().trim().min(1).max(200),
  bio: z.string().trim().max(2000).optional(),
  is_active: z.boolean().optional().default(true),
});

export const updateLiveHostSchema = z.object({
  display_name: z.string().trim().min(1).max(200).optional(),
  bio: z.string().trim().max(2000).optional().nullable(),
  is_active: z.boolean().optional(),
});

export const liveStreamInvitesSchema = z.object({
  user_ids: inviteUserIdsNonEmpty,
});

export const liveStreamRevokeInvitesSchema = z.object({
  user_ids: inviteUserIdsNonEmpty,
});

/** Host tokens are web-only. The mobile app must omit as_host (always audience). */
export const joinLiveStreamSchema = z.object({
  as_host: z.boolean().optional(),
  /** This browser or phone. The same class cannot stay open on a second device. */
  device_id: z.string().trim().min(8).max(80).optional(),
});

export const livePresenceSchema = z.object({
  device_id: z.string().trim().min(8).max(80),
});

export const updateGuestMessagesSchema = z.object({
  allow_guest_messages: z.boolean(),
});

export const updateGuestSpeechSchema = z.object({
  allow_guest_speech: z.boolean(),
});

export const updateGuestVideoSchema = z.object({
  allow_guest_video: z.boolean(),
});

export const sendLiveStreamMessageSchema = z.object({
  body: z.string().trim().min(1).max(500),
});

export type CreateLiveStreamDto = z.infer<typeof createLiveStreamSchema>;
export type UpdateLiveStreamDto = z.infer<typeof updateLiveStreamSchema>;
export type CreateLiveHostDto = z.infer<typeof createLiveHostSchema>;
export type UpdateLiveHostDto = z.infer<typeof updateLiveHostSchema>;
export type LiveStreamInvitesDto = z.infer<typeof liveStreamInvitesSchema>;
export type LiveStreamRevokeInvitesDto = z.infer<typeof liveStreamRevokeInvitesSchema>;
export type JoinLiveStreamDto = z.infer<typeof joinLiveStreamSchema>;
export type UpdateGuestMessagesDto = z.infer<typeof updateGuestMessagesSchema>;
export type UpdateGuestSpeechDto = z.infer<typeof updateGuestSpeechSchema>;
export type SendLiveStreamMessageDto = z.infer<typeof sendLiveStreamMessageSchema>;
export type LiveStreamSlide = z.infer<typeof liveStreamSlideSchema>;
export type LiveStreamPresentation = z.infer<typeof liveStreamPresentationSchema>;
export type LiveStreamRecordedContent = z.infer<typeof liveStreamRecordedContentSchema>;

export interface LiveHostListItem {
  id: string;
  user_id: string;
  display_name: string;
  bio?: string;
  is_active: boolean;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  created_at: string;
  updated_at: string;
}

export interface LiveHostOption {
  id: string;
  user_id: string;
  display_name: string;
}

export function cleanLiveStreamSlide(slide: LiveStreamSlide): LiveStreamSlide | null {
  const title = (slide.title ?? '').trim();
  const context = (slide.context ?? '').trim();
  const table = cleanComparisonTable(slide.table);
  const process = cleanExplanationProcess(slide.process);
  if (!title && !context && !hasComparisonTableContent(table) && !hasProcessContent(process)) {
    return null;
  }
  return {
    title,
    context,
    ...(table ? { table } : {}),
    ...(process ? { process } : {}),
  };
}

export function cleanLiveStreamSlides(slides?: LiveStreamSlide[] | null): LiveStreamSlide[] {
  return (slides ?? [])
    .map((s) => cleanLiveStreamSlide(s))
    .filter((s): s is LiveStreamSlide => s != null);
}

export function cleanLiveStreamPresentations(
  items?: LiveStreamPresentation[] | null,
): LiveStreamPresentation[] {
  return (items ?? [])
    .map((p, index) => {
      const slides = cleanLiveStreamSlides(p.slides);
      if (slides.length === 0) return null;
      const title = (p.title ?? '').trim() || `Presentation ${index + 1}`;
      return { title, slides };
    })
    .filter((x): x is LiveStreamPresentation => x != null)
    .slice(0, 20);
}

/** Flatten presentations (or legacy slides) into one slide list for counts / legacy clients. */
export function flattenLiveStreamSlides(opts: {
  presentations?: LiveStreamPresentation[] | null;
  slides?: LiveStreamSlide[] | null;
}): LiveStreamSlide[] {
  const presentations = cleanLiveStreamPresentations(opts.presentations);
  if (presentations.length > 0) {
    return presentations.flatMap((p) => p.slides);
  }
  return cleanLiveStreamSlides(opts.slides);
}

/**
 * Normalize storage: prefer presentations; migrate legacy flat slides into one deck.
 */
export function normalizeLiveStreamPresentations(opts: {
  presentations?: LiveStreamPresentation[] | null;
  slides?: LiveStreamSlide[] | null;
}): LiveStreamPresentation[] {
  const fromPresentations = cleanLiveStreamPresentations(opts.presentations);
  if (fromPresentations.length > 0) return fromPresentations;
  const legacy = cleanLiveStreamSlides(opts.slides);
  if (legacy.length === 0) return [];
  return [{ title: 'Presentation 1', slides: legacy }];
}

export function isZoomRecordingUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.replace(/^www\./, '').toLowerCase();
    const path = new URL(raw).pathname.toLowerCase();
    if (!host.includes('zoom.us') && !host.includes('zoom.com')) return false;
    return (
      path.includes('/rec/') ||
      path.includes('/recording') ||
      path.includes('/play/') ||
      path.includes('/share/') ||
      /\.(mp4|m3u8|webm|mov)$/i.test(path)
    );
  } catch {
    return false;
  }
}

export function isDirectVideoFileUrl(raw: string): boolean {
  try {
    const path = new URL(raw).pathname;
    return /\.(mp4|m3u8|webm|mov)(\?|$)/i.test(path) || /\.(mp4|m3u8|webm|mov)$/i.test(path);
  } catch {
    return false;
  }
}

export function recordedContentUrl(item: {
  url?: string | null;
  youtube_url?: string | null;
}): string {
  return (item.url ?? item.youtube_url ?? '').trim();
}

export function recordedContentSource(item: {
  source?: LiveRecordingSource | null;
  url?: string | null;
  youtube_url?: string | null;
}): LiveRecordingSource {
  if (item.source === 'zoom' || item.source === 'youtube') return item.source;
  const raw = recordedContentUrl(item);
  if (isZoomRecordingUrl(raw)) return 'zoom';
  if (youtubeVideoIdFromUrl(raw)) return 'youtube';
  return 'youtube';
}

/**
 * Attach Zoom recording passcode for one-click playback when the share URL
 * does not already include `pwd` (from Zoom “Embed passcode in shareable link”).
 */
export function zoomRecordingUnlockedUrl(raw: string, passcode?: string | null): string {
  const url = (raw ?? '').trim();
  const code = (passcode ?? '').trim();
  if (!url || !code) return url;
  try {
    const u = new URL(url);
    if (u.searchParams.get('pwd')) return url;
    u.searchParams.set('pwd', code);
    return u.toString();
  } catch {
    return url;
  }
}

export function cleanLiveStreamRecordedContents(
  items?: LiveStreamRecordedContent[] | null,
): LiveStreamRecordedContent[] {
  const out: LiveStreamRecordedContent[] = [];
  for (const item of items ?? []) {
    const title = (item.title ?? '').trim();
    const raw = recordedContentUrl(item);
    if (!raw) continue;
    try {
      // eslint-disable-next-line no-new
      new URL(raw);
    } catch {
      continue;
    }
    const source = recordedContentSource({ ...item, url: raw });
    const passcode = (item.passcode ?? '').trim();
    const unlocked = source === 'zoom' ? zoomRecordingUnlockedUrl(raw, passcode) : raw;
    out.push({
      title,
      source,
      url: unlocked,
      youtube_url: unlocked,
      ...(source === 'zoom' && passcode ? { passcode } : {}),
    });
    if (out.length >= 20) break;
  }
  return out;
}

/** Extract YouTube video id from common URL shapes for embed playback. */
export function youtubeVideoIdFromUrl(raw: string): string | null {
  const url = (raw ?? '').trim();
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id?.match(/^[\w-]{6,}$/) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v');
        return id?.match(/^[\w-]{6,}$/) ? id : null;
      }
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
        const id = parts[1];
        return id?.match(/^[\w-]{6,}$/) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function youtubeEmbedUrl(raw: string): string | null {
  const id = youtubeVideoIdFromUrl(raw);
  if (!id) return null;
  // Mobile-friendly embed: native controls (play/pause/seek), inline play, no related spam.
  const params = new URLSearchParams({
    rel: '0',
    controls: '1',
    playsinline: '1',
    modestbranding: '1',
    fs: '1',
    iv_load_policy: '3',
  });
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

export type RecordedContentPlayback =
  | { kind: 'youtube'; src: string }
  | { kind: 'html5'; src: string }
  | { kind: 'page'; src: string };

/** How the app/web player should load this previous-class video. */
export function recordedContentPlayback(
  item: LiveStreamRecordedContent,
): RecordedContentPlayback | null {
  const raw = recordedContentUrl(item);
  if (!raw) return null;
  const source = recordedContentSource(item);
  if (source === 'youtube' || youtubeVideoIdFromUrl(raw)) {
    const embed = youtubeEmbedUrl(raw);
    if (embed) return { kind: 'youtube', src: embed };
  }
  if (isDirectVideoFileUrl(raw)) return { kind: 'html5', src: raw };
  const unlocked =
    source === 'zoom' ? zoomRecordingUnlockedUrl(raw, item.passcode) : raw;
  return { kind: 'page', src: unlocked };
}

export interface LiveStreamGuestItem {
  id: string;
  user_id: string;
  name: string;
  email?: string;
  phone?: string;
  role: 'host' | 'audience' | 'support';
  joined_at: string;
  last_seen_at: string;
}

export interface LiveStreamGuestMessageItem {
  id: string;
  from_user_id: string;
  from_name: string;
  body: string;
  created_at: string;
}

export interface LiveStreamListItem {
  id: string;
  topic: string;
  details?: string;
  scheduled_at: string;
  status: LiveStreamStatus;
  /** Video provider — `agora` when omitted on legacy rows. */
  video_platform?: LiveVideoPlatform;
  host_user_id?: string;
  host_name?: string;
  /** Co-host / support person (when assigned). */
  support_user_id?: string;
  support_name?: string;
  /** Optional exam subject this class is scheduled under. */
  exam_subject_id?: string;
  exam_subject_name?: string;
  invite_count?: number;
  permission_status: LivePermissionStatus;
  can_join: boolean;
  /** Past / ended class — only invitees see these in the user list. */
  is_previous: boolean;
  slide_count: number;
  slides?: LiveStreamSlide[];
  /** Multiple named presentation decks (preferred over flat `slides`). */
  presentations?: LiveStreamPresentation[];
  presentation_count?: number;
  /** Zoom: cloud auto-record when the class goes live. */
  auto_record_cloud?: boolean;
  /** Previous-class YouTube recordings (one or more). */
  recorded_contents?: LiveStreamRecordedContent[];
  recorded_content_count?: number;
  /**
   * Presentation content may be opened.
   * Invitees: after the class is previous/ended.
   * Admins/hosts: always (including upcoming) for review.
   */
  can_view_presentation: boolean;
  /** Host toggle: guests may send messages to the host while live. */
  allow_guest_messages: boolean;
  /** Host toggle: guests may unmute and speak while live. */
  allow_guest_speech: boolean;
  /** Host toggle: guests may turn cameras on. */
  allow_guest_video?: boolean;
  /** `free` or `paid` — paid classes block unpaid learners. */
  access_type: LiveClassAccessType;
  /** Free class audience. Ignored when the class is paid. */
  free_audience?: FreeClassAudience;
  /** Who can open this class after it has ended. */
  recording_audience?: RecordingAudience;
  /** True when this user is unpaid and the class requires payment. */
  payment_blocked?: boolean;
  payment_required_message?: string;
  /** Live packages this class belongs to; buying any of them opens the class. */
  packages?: LiveClassPackageBrief[];
  /** True for session host and platform admins — may request Agora host token. */
  can_host: boolean;
  created_at: string;
  updated_at: string;
}

export interface LiveClassPackageBrief {
  id: string;
  name: string;
  price: number;
  duration_days: number;
  /** The signed-in user has an active entitlement for this package. */
  owned?: boolean;
}

export const LIVE_PACKAGE_REQUIRED_MESSAGE =
  'This class is part of a live class package. Buy the package to join this and every other class in it.';

export interface LiveStreamJoinPayloadBase {
  video_platform: LiveVideoPlatform;
  role: 'host' | 'audience';
  topic: string;
  status: LiveStreamStatus;
  allow_guest_messages: boolean;
  allow_guest_speech: boolean;
  /** Host toggle: guests may turn cameras on. */
  allow_guest_video?: boolean;
  /** Assigned class host display name (for guests). Optional for older clients. */
  host_name?: string;
}

export interface AgoraLiveStreamJoinPayload extends LiveStreamJoinPayloadBase {
  video_platform: 'agora';
  app_id: string;
  channel: string;
  token: string | null;
  /** Unix seconds — client may re-join before this to refresh the token. */
  token_expires_at?: number;
  uid: number;
}

export interface ZoomLiveStreamJoinPayload extends LiveStreamJoinPayloadBase {
  video_platform: 'zoom';
  meeting_number: string;
  password: string;
  user_name: string;
  user_email?: string;
  /**
   * @deprecated External Zoom Web Client URL, kept only for older mobile builds. Current clients must
   * join in-app with `signature` + `sdk_key` — this URL can send users to the Zoom login screen.
   */
  web_client_url: string;
  /** Host-only ZAK — present only when role is host; pass to `ZoomMtg.join({ zak })`. */
  zak?: string;
  /** Meeting SDK JWT (role 1 host / 0 participant). Absent when ZOOM_SDK_KEY/SECRET are not configured. */
  signature?: string;
  sdk_key?: string;
  signature_expires_at?: number;
}

export type LiveStreamJoinPayload = AgoraLiveStreamJoinPayload | ZoomLiveStreamJoinPayload;

export function isAgoraJoinPayload(p: LiveStreamJoinPayload): p is AgoraLiveStreamJoinPayload {
  return p.video_platform === 'agora';
}

export function isZoomJoinPayload(p: LiveStreamJoinPayload): p is ZoomLiveStreamJoinPayload {
  return p.video_platform === 'zoom';
}
