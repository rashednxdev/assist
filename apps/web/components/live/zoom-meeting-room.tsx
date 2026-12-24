'use client';

import { useEffect, useRef, useState } from 'react';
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

const CLASSROOM_SRC = '/zoom-client.html?v=6.10.5h';
const JOIN_TIMEOUT_MS = 45000;

/**
 * Meeting SDK Client View needs React 18. The app runs React 19, which crashes the SDK
 * (`ReactCurrentBatchConfig`) and leaves a black screen. The classroom therefore opens in
 * `/zoom-client.html`, which loads Zoom's own React 18 build.
 */
export function ZoomMeetingRoom({ config, onError, onLeave }: ZoomMeetingRoomProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<RoomStatus>('joining');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let joinTimer = 0;
    const leaveUrl = config.leaveUrl ?? `${window.location.origin}/zoom-client.html?left=1`;

    function fail(text: string) {
      window.clearTimeout(joinTimer);
      setStatus('error');
      setMessage(text);
      onError?.(text);
    }

    if (!config.sdkKey?.trim() || !config.signature?.trim()) {
      fail('In-app class is not set up yet: the API needs ZOOM_SDK_KEY and ZOOM_SDK_SECRET (Zoom Meeting SDK app).');
      return;
    }

    joinTimer = window.setTimeout(() => {
      fail('The class screen stayed blank. Reload the page and join again.');
    }, JOIN_TIMEOUT_MS);

    function sendConfig() {
      const frame = iframeRef.current?.contentWindow;
      if (!frame) return;
      frame.postMessage(
        {
          type: 'proassist-zoom-join',
          config: { ...config, leaveUrl },
        },
        window.location.origin,
      );
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; message?: string } | null;
      if (!data?.type) return;
      if (data.type === 'zoom-ready') sendConfig();
      if (data.type === 'zoom-live') {
        window.clearTimeout(joinTimer);
        setStatus('live');
      }
      if (data.type === 'zoom-error') fail(data.message || 'Could not open the classroom. Please try again.');
      if (data.type === 'zoom-leave') {
        window.clearTimeout(joinTimer);
        onLeave?.();
      }
    }

    window.addEventListener('message', onMessage);
    sendConfig();

    return () => {
      window.clearTimeout(joinTimer);
      window.removeEventListener('message', onMessage);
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
    <div className="relative min-h-[220px] overflow-hidden rounded-xl bg-slate-950">
      <div className="flex min-h-[220px] items-center justify-center gap-2 p-4 text-sm text-white/90">
        <Loader2 className="h-4 w-4 animate-spin" />
        {status === 'joining'
          ? config.role === 'host'
            ? 'Starting the class inside ProAssist…'
            : 'Joining the class inside ProAssist… (only mic/camera permission may appear)'
          : 'Class is open in the full-screen Zoom view.'}
      </div>
      <iframe
        ref={iframeRef}
        title="ProAssist classroom"
        src={CLASSROOM_SRC}
        data-proassist-zoom="1"
        allow="camera; microphone; display-capture; autoplay; fullscreen"
        className="fixed inset-0 z-[80] h-screen w-screen border-0 bg-black"
        onLoad={() => {
          iframeRef.current?.contentWindow?.postMessage(
            {
              type: 'proassist-zoom-join',
              config: {
                ...config,
                leaveUrl: config.leaveUrl ?? `${window.location.origin}/zoom-client.html?left=1`,
              },
            },
            window.location.origin,
          );
        }}
      />
    </div>
  );
}
