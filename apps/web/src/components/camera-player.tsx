'use client';

import type { CameraStream } from '@satu-rt/shared';
import { api, Button, errorMessages, Skeleton } from '@satu-rt/ui';
import type { PlayerTheme } from 'ezuikit-js';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Live video uses the shared bandwidth of the EZVIZ account, so nobody keeps it for long. */
const WATCH_MS = 3 * 60 * 1000;

type State = { step: 'loading' } | { step: 'playing'; stream: CameraStream } | { step: 'away' } | { step: 'stopped' } | { step: 'failed'; message: string };

/**
 * Only what a viewer needs. Left out on purpose: steering, talking, recording, and picture quality,
 * which is a setting of the camera itself and would change for everyone.
 */
const controls = (touch: boolean): PlayerTheme => ({
  footer: {
    btnList: [
      { iconId: 'play', part: 'left' },
      { iconId: 'sound', part: 'left' },
      { iconId: 'capturePicture', part: 'left' },
      { iconId: 'zoom', part: 'left' },
      // Phones cannot make part of a page truly full screen, so there it fills the browser window.
      { iconId: touch ? 'webExpend' : 'expend', part: 'right' },
    ],
  },
});

function EzvizScreen({ stream, onFail }: { stream: Extract<CameraStream, { type: 'ezviz' }>; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let player: { destroy(): unknown } | undefined;
    let closed = false;
    // The library touches `window`, so it is only loaded in the browser.
    void import('ezuikit-js').then(({ EZUIKitPlayer }) => {
      if (closed || !box.current) return;
      const width = box.current.clientWidth;
      player = new EZUIKitPlayer({
        id: 'camera-screen',
        accessToken: stream.accessToken,
        url: stream.url,
        env: { domain: stream.domain },
        // Our own copy of the decoder. See scripts/copy-player.mjs.
        staticPath: `${window.location.origin}/ezuikit_static`,
        // No `template`: the library would use it and ignore this.
        themeData: controls(window.matchMedia('(pointer: coarse)').matches),
        language: 'en',
        width,
        height: Math.round((width * 9) / 16),
        handleError: (error) => {
          console.error('Camera player', error);
          onFail();
        },
      });
    }, onFail);
    return () => {
      closed = true;
      player?.destroy();
    };
  }, [stream, onFail]);

  return (
    <div ref={box} className="w-full overflow-hidden rounded-control">
      <div id="camera-screen" />
    </div>
  );
}

/** A plain HLS link. Safari plays it by itself, other browsers through hls.js. */
function HlsScreen({ url, onFail }: { url: string; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current!;
    let hls: { destroy(): void } | undefined;
    let closed = false;
    void import('hls.js').then(({ default: Hls }) => {
      if (closed) return;
      if (!Hls.isSupported()) {
        element.src = url;
        return;
      }
      const player = new Hls();
      player.on(Hls.Events.ERROR, (_, error) => {
        if (error.fatal) onFail();
      });
      player.loadSource(url);
      player.attachMedia(element);
      hls = player;
    }, onFail);
    return () => {
      closed = true;
      hls?.destroy();
      element.removeAttribute('src');
      element.load();
    };
  }, [url, onFail]);

  // Muted, so it may start by itself. The controls let the viewer turn sound on.
  return <video ref={video} className="aspect-video w-full rounded-control bg-text" controls autoPlay muted playsInline onError={onFail} />;
}

function Screen({ stream, onFail }: { stream: CameraStream; onFail: () => void }) {
  if (stream.type === 'hls') return <HlsScreen url={stream.url} onFail={onFail} />;
  if (stream.type === 'youtube') {
    return (
      <iframe
        src={stream.url}
        title="Video kamera"
        className="aspect-video w-full rounded-control"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  return <EzvizScreen stream={stream} onFail={onFail} />;
}

/** Give it `key={cameraId}`, so choosing another camera starts over. */
export function CameraPlayer({ cameraId }: { cameraId: string }) {
  const [state, setState] = useState<State>({ step: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const fail = useCallback(() => setState({ step: 'failed', message: errorMessages.CAMERA_UNAVAILABLE }), []);

  useEffect(() => {
    let closed = false;
    setState({ step: 'loading' });
    void api<CameraStream>(`/cameras/${cameraId}/stream`).then((result) => {
      if (closed) return;
      setState(result.data ? { step: 'playing', stream: result.data } : { step: 'failed', message: errorMessages[result.code] });
    });
    return () => {
      closed = true;
    };
  }, [cameraId, attempt]);

  useEffect(() => {
    if (state.step !== 'playing') return;
    const timer = window.setTimeout(() => setState({ step: 'stopped' }), WATCH_MS);
    return () => window.clearTimeout(timer);
  }, [state.step]);

  // Nothing is streamed while nobody looks. Coming back starts the video again.
  useEffect(() => {
    if (state.step !== 'playing' && state.step !== 'away') return;
    const changed = () => {
      if (document.hidden) setState({ step: 'away' });
      else if (state.step === 'away') setAttempt((value) => value + 1);
    };
    document.addEventListener('visibilitychange', changed);
    return () => document.removeEventListener('visibilitychange', changed);
  }, [state.step]);

  if (state.step === 'loading' || state.step === 'away') return <Skeleton className="aspect-video w-full" />;
  if (state.step === 'playing') return <Screen stream={state.stream} onFail={fail} />;
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-control border border-line p-4 text-center">
      <p role="status">{state.step === 'stopped' ? 'Video berhenti setelah 3 menit untuk menghemat kuota.' : state.message}</p>
      <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>
        {state.step === 'stopped' ? 'Tonton lagi' : 'Coba lagi'}
      </Button>
    </div>
  );
}
