'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { ZoomMeetingJoinConfig } from '@/components/live/zoom-meeting-room';

const ZoomMeetingRoom = dynamic(
  () => import('@/components/live/zoom-meeting-room').then((m) => m.ZoomMeetingRoom),
  { ssr: false },
);

declare global {
  interface Window {
    /** Injected by the mobile app's WebView before load, so the signature never travels in the URL. */
    __PROASSIST_ZOOM_JOIN__?: ZoomMeetingJoinConfig;
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

/** The mobile app watches for this URL to close its WebView when the user leaves the meeting. */
const LEFT_PATH = '/zoom-embed?left=1';

/** Full-screen Meeting SDK host page for the mobile app's WebView (no app shell, no Zoom login). */
export default function ZoomEmbedPage() {
  const [config, setConfig] = useState<ZoomMeetingJoinConfig | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'left' | 'missing'>('loading');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('left') === '1') {
      setState('left');
      return;
    }
    const injected = window.__PROASSIST_ZOOM_JOIN__;
    if (injected?.meetingNumber) {
      setConfig({ ...injected, leaveUrl: LEFT_PATH });
      setState('ready');
    } else {
      setState('missing');
    }
  }, []);

  const notify = (type: string, message?: string) =>
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type, message }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-center text-white">
      {state === 'ready' && config ? (
        <div className="w-full max-w-md">
          <ZoomMeetingRoom
            config={config}
            onError={(message) => notify('zoom-error', message)}
            onLeave={() => notify('zoom-leave')}
          />
        </div>
      ) : state === 'left' ? (
        <p className="text-sm text-white/80">You have left the class.</p>
      ) : state === 'missing' ? (
        <p className="text-sm text-white/80">Open this class from the ProAssist app.</p>
      ) : null}
    </main>
  );
}
