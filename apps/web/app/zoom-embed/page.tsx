'use client';

import { useEffect, useState } from 'react';
import type { ZoomMeetingJoinConfig } from '@/components/live/zoom-meeting-room';

declare global {
  interface Window {
    /** Injected by the mobile app's WebView before load, so the signature never travels in the URL. */
    __PROASSIST_ZOOM_JOIN__?: ZoomMeetingJoinConfig;
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

/** The mobile app watches for this URL to close its WebView when the user leaves the meeting. */
const LEFT_PATH = '/zoom-embed?left=1';

/**
 * Mobile WebView entry. Hands the injected join config to the React 18 classroom page
 * so the Meeting SDK is not loaded beside the app's React 19.
 */
export default function ZoomEmbedPage() {
  const [state, setState] = useState<'loading' | 'left' | 'missing'>('loading');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('left') === '1') {
      setState('left');
      window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'zoom-leave' }));
      return;
    }
    const injected = window.__PROASSIST_ZOOM_JOIN__;
    if (!injected?.meetingNumber) {
      setState('missing');
      return;
    }
    sessionStorage.setItem(
      'proassist-zoom-join',
      JSON.stringify({ ...injected, leaveUrl: `${window.location.origin}${LEFT_PATH}` }),
    );
    window.location.replace('/zoom-client.html');
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-center text-white">
      {state === 'left' ? (
        <p className="text-sm text-white/80">You have left the class.</p>
      ) : state === 'missing' ? (
        <p className="text-sm text-white/80">Open this class from the ProAssist app.</p>
      ) : (
        <p className="text-sm text-white/80">Opening the class…</p>
      )}
    </main>
  );
}
