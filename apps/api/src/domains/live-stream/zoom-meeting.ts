import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { badRequest } from '../../shared/errors/AppError.js';

let cachedToken: { access_token: string; expires_at: number } | null = null;

export function zoomConfigured(): boolean {
  return Boolean(env.ZOOM_ACCOUNT_ID && env.ZOOM_CLIENT_ID && env.ZOOM_CLIENT_SECRET);
}

export function getZoomLiveVideoStatus() {
  const configured = zoomConfigured();
  const sdkKey = env.ZOOM_SDK_KEY?.trim() || '';
  const sdkSecret = env.ZOOM_SDK_SECRET?.trim() || '';
  const sdkConfigured = Boolean(sdkKey && sdkSecret);
  const sdkReusesS2s =
    sdkConfigured &&
    sdkKey === env.ZOOM_CLIENT_ID?.trim() &&
    sdkSecret === env.ZOOM_CLIENT_SECRET?.trim();
  return {
    configured,
    valid: configured && sdkConfigured && !sdkReusesS2s,
    account_id_prefix: env.ZOOM_ACCOUNT_ID?.slice(0, 6),
    client_id_prefix: env.ZOOM_CLIENT_ID?.slice(0, 6),
    join_mode: 'meeting_sdk',
    note: 'S2S OAuth (ZOOM_ACCOUNT_ID / CLIENT_ID / CLIENT_SECRET) creates meetings and host ZAK tokens; the Meeting SDK (ZOOM_SDK_KEY / SECRET) signs the in-app join.',
    meeting_sdk: {
      configured: sdkConfigured,
      reuses_s2s_credentials: sdkReusesS2s,
      note: sdkReusesS2s
        ? 'ZOOM_SDK_KEY/SECRET are the S2S credentials — create a General App with Meeting SDK and use its Client ID/Secret.'
        : 'Required: without it, users cannot join inside ProAssist.',
    },
  };
}

async function getAccessToken(): Promise<string> {
  if (!zoomConfigured()) {
    throw badRequest('Zoom is not configured on the server (ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET).');
  }
  const now = Date.now();
  if (cachedToken && cachedToken.expires_at > now + 60_000) {
    return cachedToken.access_token;
  }
  const creds = Buffer.from(`${env.ZOOM_CLIENT_ID}:${env.ZOOM_CLIENT_SECRET}`).toString('base64');
  const url = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(env.ZOOM_ACCOUNT_ID!)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Basic ${creds}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw badRequest(`Zoom OAuth failed (${res.status}): ${text.slice(0, 240)}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    access_token: data.access_token,
    expires_at: now + data.expires_in * 1000,
  };
  return data.access_token;
}

export interface ZoomMeetingCreated {
  meeting_id: string;
  meeting_number: string;
  password: string;
  join_url: string;
  start_url: string;
}

/**
 * Open join (no Zoom login / waiting room / registration). Students still cannot enter before the host
 * starts: the join API rejects audience joins until the class is live.
 */
export function classroomZoomSettings(opts: {
  autoRecordCloud?: boolean;
  allowSpeech?: boolean;
  allowVideo?: boolean;
  alternativeHosts?: string;
} = {}) {
  return {
    host_video: false,
    participant_video: Boolean(opts.allowVideo),
    /** Avoids the SDK's "waiting for host" screen when a student connects a moment before the host. */
    join_before_host: true,
    jbh_time: 0,
    mute_upon_entry: true,
    waiting_room: false,
    /** Critical: do not require Zoom sign-in to join. */
    meeting_authentication: false,
    /** 2 = no registration */
    approval_type: 2,
    audio: 'both' as const,
    auto_recording: opts.autoRecordCloud ? 'cloud' : 'none',
    participant_can_unmute_self: Boolean(opts.allowSpeech),
    request_permission_to_unmute_participants: true,
    allow_participants_to_rename: false,
    allow_host_control_participant_mute_state: true,
    focus_mode: true,
    allow_multiple_devices: false,
    who_can_share_screen: 'host' as const,
    who_can_share_screen_when_someone_is_sharing: 'host' as const,
    ...(opts.alternativeHosts ? { alternative_hosts: opts.alternativeHosts } : {}),
  };
}

export async function createZoomMeeting(opts: {
  topic: string;
  startTime: Date;
  durationMinutes?: number;
  /** Zoom Business cloud auto-record when host starts the meeting. */
  autoRecordCloud?: boolean;
  /** Licensed Zoom user who supports the host (co-host). */
  alternativeHosts?: string;
}): Promise<ZoomMeetingCreated> {
  const token = await getAccessToken();
  const body = {
    topic: opts.topic,
    type: 2,
    start_time: opts.startTime.toISOString(),
    duration: opts.durationMinutes ?? 120,
    timezone: 'UTC',
    settings: classroomZoomSettings({ autoRecordCloud: opts.autoRecordCloud, alternativeHosts: opts.alternativeHosts }),
  };
  const res = await fetch('https://api.zoom.us/v2/users/me/meetings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw badRequest(`Zoom create meeting failed (${res.status}): ${text.slice(0, 320)}`);
  }
  const data = (await res.json()) as {
    id: number | string;
    join_url: string;
    start_url: string;
    password?: string;
  };
  const meetingNumber = String(data.id);
  return {
    meeting_id: meetingNumber,
    meeting_number: meetingNumber,
    password: data.password ?? '',
    join_url: data.join_url,
    start_url: data.start_url,
  };
}

function zoomBase64Utf8(value: string): string {
  return Buffer.from(value.trim(), 'utf8').toString('base64');
}

/**
 * August-proven Zoom Web Client URLs (S2S OAuth — no Zoom login for guests):
 *   Host:  https://zoom.us/wc/{mn}/start?zak=...&un=...
 *   Guest: https://zoom.us/wc/join/{mn}?prefer=1&pwd=...&un=...
 * Never attach personal email (Zoom SSO login wall).
 */
export function buildZoomWebClientUrl(opts: {
  meetingNumber: string;
  password?: string;
  role: 'host' | 'audience';
  zak?: string;
  userName?: string;
  userEmail?: string;
}): string {
  const mn = String(opts.meetingNumber).replace(/\s+/g, '');
  const params = new URLSearchParams();
  if (opts.userName?.trim()) params.set('un', zoomBase64Utf8(opts.userName));
  // Intentionally ignore opts.userEmail — email on WC URLs forces Zoom login.

  if (opts.role === 'host') {
    if (opts.zak?.trim()) params.set('zak', opts.zak.trim());
    const qs = params.toString();
    return `https://zoom.us/wc/${mn}/start${qs ? `?${qs}` : ''}`;
  }
  params.set('prefer', '1');
  if (opts.password) params.set('pwd', opts.password);
  const qs = params.toString();
  return `https://zoom.us/wc/join/${mn}${qs ? `?${qs}` : ''}`;
}

/**
 * Re-assert open join on an existing Zoom meeting (waiting room / auth off).
 * Best-effort — account-level Zoom policies may still override.
 */
export async function ensureOpenAnonymousJoin(meetingNumber: string): Promise<void> {
  const token = await getAccessToken();
  const mn = String(meetingNumber).replace(/\s+/g, '');
  const res = await fetch(`https://api.zoom.us/v2/meetings/${mn}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      settings: {
        waiting_room: false,
        meeting_authentication: false,
        join_before_host: true,
        approval_type: 2,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.warn(`Zoom open-join patch failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

let warnedSdkReusesS2s = false;

/**
 * Meeting SDK JWT, signed only with the General App's ZOOM_SDK_KEY / ZOOM_SDK_SECRET.
 * S2S OAuth credentials cannot sign these (Zoom rejects the join), so they are refused here.
 * role 1 = host (needs the ZAK too), role 0 = participant.
 */
export function buildZoomSdkSignature(
  meetingNumber: string,
  role: 'host' | 'audience',
): { signature: string; sdk_key: string; expire_at: number } | null {
  const sdkKey = env.ZOOM_SDK_KEY?.trim();
  const sdkSecret = env.ZOOM_SDK_SECRET?.trim();
  if (!sdkKey || !sdkSecret) return null;
  if (sdkKey === env.ZOOM_CLIENT_ID?.trim() || sdkSecret === env.ZOOM_CLIENT_SECRET?.trim()) {
    if (!warnedSdkReusesS2s) {
      warnedSdkReusesS2s = true;
      console.warn('ZOOM_SDK_KEY/SECRET match the S2S OAuth credentials — set the Meeting SDK General App keys.');
    }
    return null;
  }

  const mn = String(meetingNumber).replace(/\D/g, '');
  // Backdated so a client/server clock skew does not make Zoom treat the token as not-yet-valid.
  const iat = Math.floor(Date.now() / 1000) - 30;
  const exp = iat + 60 * 60 * 2;
  const payload = {
    appKey: sdkKey,
    sdkKey,
    mn,
    role: role === 'host' ? 1 : 0,
    iat,
    exp,
    tokenExp: exp,
  };

  const signature = jwt.sign(payload, sdkSecret, {
    algorithm: 'HS256',
    header: { alg: 'HS256', typ: 'JWT' },
    noTimestamp: true,
  });

  return { signature, sdk_key: sdkKey, expire_at: exp };
}

/**
 * Host ZAK so a ProAssist host starts the meeting with full host controls without a Zoom login.
 * Must be the meeting owner's ZAK — meetings are created under `me` (the S2S account owner).
 */
export async function fetchZoomZakToken(userId = 'me'): Promise<string> {
  const token = await getAccessToken();
  const res = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(userId)}/token?type=zak`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw badRequest(`Zoom ZAK token failed (${res.status}): ${text.slice(0, 240)}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

/** Apply classroom mic/camera policy without resetting the rest of the meeting. */
export async function updateZoomClassroom(
  meetingNumber: string,
  opts: { allowSpeech?: boolean; allowVideo?: boolean },
): Promise<void> {
  const token = await getAccessToken();
  const mn = String(meetingNumber).replace(/\s+/g, '');
  const res = await fetch(`https://api.zoom.us/v2/meetings/${mn}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ settings: classroomZoomSettings(opts) }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw badRequest(`Zoom update meeting failed (${res.status}): ${text.slice(0, 240)}`);
  }
}

/** Host toggle: guest listen-only vs allowed to speak (mic) in Zoom. */
export async function updateZoomGuestUnmuteAllowed(
  meetingNumber: string,
  allow: boolean,
  allowVideo = false,
): Promise<void> {
  await updateZoomClassroom(meetingNumber, { allowSpeech: allow, allowVideo });
}

/** Ensure Focus Mode so attendees only see host + shared content. */
export async function ensureZoomFocusMode(meetingNumber: string): Promise<void> {
  const token = await getAccessToken();
  const mn = String(meetingNumber).replace(/\s+/g, '');
  const res = await fetch(`https://api.zoom.us/v2/meetings/${mn}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      settings: classroomZoomSettings(),
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    // Non-fatal for start — account may lack Focus Mode entitlement
    console.warn(`Zoom focus_mode update failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

/** Set Zoom meeting auto cloud recording on/off (Business plan). */
export async function ensureZoomCloudRecording(
  meetingNumber: string,
  enabled: boolean,
): Promise<void> {
  const token = await getAccessToken();
  const mn = String(meetingNumber).replace(/\s+/g, '');
  const res = await fetch(`https://api.zoom.us/v2/meetings/${mn}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      settings: {
        auto_recording: enabled ? 'cloud' : 'none',
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.warn(`Zoom auto_recording update failed (${res.status}): ${text.slice(0, 200)}`);
  }
}
