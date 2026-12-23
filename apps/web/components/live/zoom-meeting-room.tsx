'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ZoomMeetingJoinConfig {
  meetingNumber: string;
  password?: string;
  userName: string;
  role: 'host' | 'audience';
  /** Meeting SDK key + JWT from the join API (ZOOM_SDK_KEY / ZOOM_SDK_SECRET). */
  sdkKey?: string;
  signature?: string;
  /** Host-only ZAK — starts the meeting with host controls without a Zoom login. */
  zak?: string;
  /** Assigned host name shown to guests. Host join renames the Zoom account label to this. */
  hostDisplayName?: string;
  userEmail?: string;
  /** Where Zoom sends the user after leaving (full page navigation). Defaults to the current page. */
  leaveUrl?: string;
}

interface ZoomMeetingRoomProps {
  config: ZoomMeetingJoinConfig;
  onError?: (message: string) => void;
  onLeave?: () => void;
}

type RoomStatus = 'joining' | 'live' | 'error';
type ZoomMtgApi = (typeof import('@zoom/meetingsdk'))['ZoomMtg'];

/**
 * Client View is a page-wide singleton: init() may run once per page load, and React dev mode mounts
 * effects twice. A pending leave is scheduled on unmount and cancelled if the room remounts at once.
 */
let activeMeeting: string | null = null;
let pendingLeave: number | undefined;

function zoomErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as { errorMessage?: string; reason?: string; errorCode?: number; message?: string };
    if (e.errorCode === 3712 || e.errorCode === 3705) {
      return 'Zoom rejected the join signature. Check ZOOM_SDK_KEY / ZOOM_SDK_SECRET (Meeting SDK app) on the API.';
    }
    const text = e.errorMessage || e.reason || e.message;
    if (text) return e.errorCode ? `${text} (Zoom ${e.errorCode})` : text;
  }
  return 'Could not open the classroom. Please try again.';
}

function setZoomRootVisible(visible: boolean) {
  const root = document.getElementById('zmmtg-root');
  if (root) root.style.display = visible ? 'block' : 'none';
}

function currentZoomUser(payload: unknown): { userId?: number; userName?: string } {
  if (!payload || typeof payload !== 'object') return {};
  const root = payload as {
    result?: { currentUser?: { userId?: number; userName?: string }; userId?: number; userName?: string };
    currentUser?: { userId?: number; userName?: string };
    userId?: number;
    userName?: string;
  };
  const user = root.result?.currentUser ?? root.currentUser ?? root.result ?? root;
  return { userId: user.userId, userName: user.userName };
}

/** Zoom labels a ZAK host with the Zoom account name. Rename so guests see the assigned host name. */
function showAssignedHostName(ZoomMtg: ZoomMtgApi, hostName: string, attempt = 0) {
  const wanted = hostName.trim();
  if (!wanted) return;
  ZoomMtg.getCurrentUser({
    success: (payload: unknown) => {
      const current = currentZoomUser(payload);
      if (!current.userId || !current.userName) {
        if (attempt < 6) window.setTimeout(() => showAssignedHostName(ZoomMtg, wanted, attempt + 1), 700);
        return;
      }
      if (current.userName.trim() === wanted) return;
      ZoomMtg.rename({
        userId: current.userId,
        oldName: current.userName,
        newName: wanted,
        error: () => {
          if (attempt < 6) window.setTimeout(() => showAssignedHostName(ZoomMtg, wanted, attempt + 1), 900);
        },
      });
    },
    error: () => {
      if (attempt < 6) window.setTimeout(() => showAssignedHostName(ZoomMtg, wanted, attempt + 1), 700);
    },
  });
}

/**
 * Joins inside ProAssist with the Zoom Meeting SDK (Client View) — never the external zoom.us page,
 * so there is no Zoom login. Hosts get full Zoom host controls (mute, admit, remove) via the ZAK.
 */
export function ZoomMeetingRoom({ config, onError, onLeave }: ZoomMeetingRoomProps) {
  const [status, setStatus] = useState<RoomStatus>('joining');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    const meetingNumber = String(config.meetingNumber).replace(/\D/g, '');

    function fail(text: string) {
      if (cancelled) return;
      activeMeeting = null;
      setZoomRootVisible(false);
      setStatus('error');
      setMessage(text);
      onError?.(text);
    }

    window.clearTimeout(pendingLeave);
    if (!config.sdkKey?.trim() || !config.signature?.trim()) {
      fail('In-app class is not set up yet: the API needs ZOOM_SDK_KEY and ZOOM_SDK_SECRET (Zoom Meeting SDK app).');
      return;
    }
    if (activeMeeting === meetingNumber) {
      // Dev-mode remount of the same room: the first mount's join is still in progress / live.
      setStatus('live');
      return () => {
        cancelled = true;
      };
    }
    activeMeeting = meetingNumber;

    void (async () => {
      let ZoomMtg: ZoomMtgApi;
      try {
        // Imported lazily: the SDK appends its overlay elements to <body> as soon as it loads.
        ({ ZoomMtg } = await import('@zoom/meetingsdk'));
        ZoomMtg.preLoadWasm();
        ZoomMtg.prepareWebSDK();
      } catch (err) {
        fail(zoomErrorMessage(err));
        return;
      }
      if (cancelled) return;

      const isHost = config.role === 'host' && Boolean(config.zak?.trim());
      setZoomRootVisible(true);
      ZoomMtg.init({
        leaveUrl: config.leaveUrl ?? window.location.href,
        patchJsMedia: true,
        leaveOnPageUnload: true,
        disableInvite: true,
        // Guests never see the meeting ID / passcode, so they cannot rejoin outside ProAssist.
        meetingInfo: isHost ? ['topic', 'host', 'mn', 'pwd', 'participant'] : ['topic', 'host', 'participant'],
        success: () => {
          ZoomMtg.join({
            sdkKey: config.sdkKey,
            signature: config.signature!,
            meetingNumber,
            passWord: config.password ?? '',
            userName:
              (isHost ? config.hostDisplayName?.trim() : '') ||
              config.userName.trim() ||
              (isHost ? 'Host' : 'Guest'),
            ...(config.userEmail ? { userEmail: config.userEmail } : {}),
            ...(isHost ? { zak: config.zak!.trim() } : {}),
            success: () => {
              if (!cancelled) setStatus('live');
              if (isHost) {
                showAssignedHostName(ZoomMtg, config.hostDisplayName?.trim() || config.userName);
              }
            },
            error: (err: unknown) => fail(zoomErrorMessage(err)),
          });
        },
        error: (err: unknown) => fail(zoomErrorMessage(err)),
      });
    })();

    return () => {
      cancelled = true;
      pendingLeave = window.setTimeout(() => {
        if (activeMeeting !== meetingNumber) return;
        activeMeeting = null;
        void import('@zoom/meetingsdk')
          .then(({ ZoomMtg }) => ZoomMtg.leaveMeeting({}))
          .catch(() => undefined);
        setZoomRootVisible(false);
      }, 0);
    };
    // Re-join only when the meeting identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.meetingNumber, config.signature, config.sdkKey, config.role, config.zak]);

  if (status === 'error') {
    return (
      <div className="flex min-h-[220px] flex-col items-start gap-3 rounded-xl border border-rose-300/40 bg-rose-950/60 p-4 text-sm text-rose-100">
        <p className="font-semibold text-white">Could not open the class</p>
        <p>{message}</p>
        <Button
          type="button"
          variant="outline"
          className="border-white/20 bg-white/10 text-white hover:bg-white/20"
          onClick={() => onLeave?.()}
        >
          Back
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[220px] items-center justify-center gap-2 rounded-xl bg-slate-950 p-4 text-sm text-white/90">
      <Loader2 className="h-4 w-4 animate-spin" />
      {status === 'joining'
        ? config.role === 'host'
          ? 'Starting the class inside ProAssist…'
          : 'Joining the class inside ProAssist… (only mic/camera permission may appear)'
        : 'Class is open in the full-screen Zoom view.'}
    </div>
  );
}
