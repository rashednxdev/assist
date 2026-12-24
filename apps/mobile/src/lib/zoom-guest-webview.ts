import { PermissionsAndroid, Platform } from 'react-native';
import type { ZoomLiveStreamJoinPayload } from '@ibas/shared-types';
import type { MeUser } from './auth-api';
import { webUrl } from './web-href';

/**
 * Guest helpers: the WebView loads ProAssist's own `/zoom-embed` page, which joins with the Zoom
 * Meeting SDK — no Zoom app, no zoom.us page, no Zoom login.
 */

/** ProAssist page hosting the Meeting SDK inside the WebView. */
export const ZOOM_EMBED_URL = webUrl('/zoom-embed');
const EMBED_ORIGIN = new URL(ZOOM_EMBED_URL).origin;

export function zoomGuestDisplayName(
  join: ZoomLiveStreamJoinPayload,
  user: MeUser | null,
): string {
  return (
    join.user_name?.trim() ||
    user?.full_name_bn?.trim() ||
    user?.full_name_en?.trim() ||
    'Guest'
  );
}

/**
 * Runs before the embed page loads: hands it the SDK join config (never in the URL).
 * The app is guest-only, so no ZAK is ever passed here.
 */
export function buildZoomEmbedInjection(join: ZoomLiveStreamJoinPayload, displayName: string): string {
  const config = {
    meetingNumber: join.meeting_number,
    password: join.password ?? '',
    userName: displayName,
    role: 'audience' as const,
    sdkKey: join.sdk_key,
    signature: join.signature,
  };
  const json = JSON.stringify(config).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `window.__PROASSIST_ZOOM_JOIN__=${json};true;`;
}

/** Zoom pages that show the Zoom login wall or hand off to the Zoom app. */
const ZOOM_EXTERNAL_PATH = /^\/(j|wc|s|w|signin|signup|launch|join|meeting)\b/i;

/**
 * Keeps the class inside the embed page: blocks `zoomus://` / `zoommtg://` / `intent://` app hand-offs
 * and any top-level navigation away from ProAssist (e.g. to a zoom.us join or login page).
 * `left` = the SDK navigated to its leave URL.
 */
export function zoomEmbedNavigation(url: string, isTopFrame = true): 'allow' | 'block' | 'left' {
  if (/^(about|blob|data):/i.test(url)) return 'allow';
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'block';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return 'block';
  if (parsed.origin === EMBED_ORIGIN) {
    return parsed.pathname === '/zoom-embed' && parsed.searchParams.get('left') === '1' ? 'left' : 'allow';
  }
  if (isTopFrame) return 'block';
  // Sub-frames (iOS reports them) may load SDK resources, but never a Zoom join/login page.
  const zoomHost = /(^|\.)zoom\.(us|com)$/i.test(parsed.hostname);
  return zoomHost && ZOOM_EXTERNAL_PATH.test(parsed.pathname) ? 'block' : 'allow';
}

/** Mic must be granted before Zoom WebView or guests hear nothing. */
export async function ensureGuestListenPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const micOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (micOk) return true;
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, {
      title: 'Hear the host',
      message:
        'Allow microphone so Zoom can connect audio. Camera and speaking stay off until the host allows.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    });
    return result === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

/** Camera (+ mic) only after the host allows guest speech. */
export async function ensureGuestSpeakPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
    const micGranted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (granted && micGranted) return true;

    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.CAMERA,
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    ]);
    return (
      results[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED &&
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED
    );
  } catch {
    return false;
  }
}

/** Android WebView: grant mic always; camera only when host allowed speech. */
export function filterZoomMediaResources(resources: string[], allowSpeech: boolean): string[] {
  if (allowSpeech) return resources;
  return resources.filter((r) => {
    const lower = String(r).toLowerCase();
    if (lower.includes('video') || lower.includes('camera')) return false;
    return lower.includes('audio') || lower.includes('microphone') || lower.includes('record');
  });
}

/**
 * Guest lock: listen-only until host allows speech.
 */
export function buildZoomGuestUiLockScript(allowSpeech: boolean): string {
  return `(function(){
    var allow=${allowSpeech ? 'true' : 'false'};
    var styleId='proassist-guest-lock';
    var hostStyleId='proassist-host-only';

    function meetingDocument(){
      try{
        var frame=document.querySelector('iframe[data-proassist-zoom]');
        if(frame && frame.contentDocument) return frame.contentDocument;
      }catch(e){}
      return document;
    }

    function ensureStyle(id, cssText){
      var doc=meetingDocument();
      var s=doc.getElementById(id);
      if(!s){
        s=doc.createElement('style');
        s.id=id;
        (doc.head||doc.documentElement).appendChild(s);
      }
      s.textContent=cssText;
    }

    ensureStyle(hostStyleId, [
      '[class*="self-view" i],[class*="SelfView" i],',
      '[class*="my-self" i],[data-testid*="self-view" i]{',
      'opacity:0!important;pointer-events:none!important;max-width:0!important;max-height:0!important;overflow:hidden!important;}'
    ].join(''));

    if(allow){
      var old=meetingDocument().getElementById(styleId);
      if(old) old.remove();
      if(window.__proassistVideoStopTimer){
        clearInterval(window.__proassistVideoStopTimer);
        window.__proassistVideoStopTimer=null;
      }
    } else {
      ensureStyle(styleId, [
        'button[aria-label*="Share Screen" i],button[aria-label*="share screen" i],',
        'button[aria-label*="Start Video" i],button[aria-label*="start video" i],',
        'button[aria-label*="Start my video" i],button[aria-label*="Turn on my video" i],',
        'button[aria-label*="Unmute" i],button[aria-label*="unmute" i],',
        '[data-tooltip*="Share Screen" i],[data-tooltip*="share screen" i],',
        '[data-tooltip*="Start Video" i],[data-tooltip*="Unmute" i]{',
        'display:none!important;visibility:hidden!important;pointer-events:none!important;}'
      ].join(''));
    }

    function labelOf(el){
      return ((el.getAttribute('aria-label')||'')+' '+(el.getAttribute('title')||'')+' '+(el.textContent||'')).toLowerCase().replace(/\\s+/g,' ').trim();
    }

    function clickMatching(pred){
      try{
        var nodes=meetingDocument().querySelectorAll('button,a,[role="button"],div[role="button"]');
        for(var i=0;i<nodes.length;i++){
          var t=labelOf(nodes[i]);
          if(!t) continue;
          if(pred(t)){ nodes[i].click(); return true; }
        }
      }catch(e){}
      return false;
    }

    function clickJoinAudio(){
      return clickMatching(function(t){
        return t.indexOf('join audio')!==-1 || t.indexOf('computer audio')!==-1 ||
          t.indexOf('join with computer')!==-1 || t.indexOf('connect audio')!==-1 ||
          t.indexOf('with computer audio')!==-1;
      });
    }

    function forceStopVideo(){
      return clickMatching(function(t){
        if(t.indexOf('start video')!==-1 || t.indexOf('turn on')!==-1) return false;
        return t.indexOf('stop video')!==-1 || t.indexOf('stop my video')!==-1 ||
          t.indexOf('turn off my video')!==-1 || t.indexOf('turn off video')!==-1;
      });
    }

    function forceMuteMic(){
      return clickMatching(function(t){
        if(t.indexOf('unmute')!==-1) return false;
        return t.indexOf('mute')!==-1 && (t.indexOf('audio')!==-1 || t.indexOf('microphone')!==-1 || t==='mute' || t.indexOf('mute my')!==-1);
      });
    }

    if(!window.__proassistAudioJoinTimer){
      var tries=0;
      window.__proassistAudioJoinTimer=setInterval(function(){
        tries++;
        clickJoinAudio();
        if(tries>=12){ clearInterval(window.__proassistAudioJoinTimer); window.__proassistAudioJoinTimer=null; }
      }, 1000);
    }
    clickJoinAudio();

    if(!allow){
      forceStopVideo();
      forceMuteMic();
      if(!window.__proassistVideoStopTimer){
        var vTries=0;
        window.__proassistVideoStopTimer=setInterval(function(){
          vTries++;
          forceStopVideo();
          forceMuteMic();
          if(vTries>=20){ clearInterval(window.__proassistVideoStopTimer); window.__proassistVideoStopTimer=null; }
        }, 800);
      }
    }
  })();true;`;
}
