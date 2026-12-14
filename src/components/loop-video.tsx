"use client";

import { useEffect, useRef, useSyncExternalStore, type VideoHTMLAttributes } from "react";

/**
 * Video in loop delle figurine (senza audio, come una GIF). Si fermano se il telefono chiede
 * "riduci movimento" o se la persona li ha messi in pausa con il pulsante della pagina Squadra
 * (scelta ricordata sul telefono).
 */
const KEY = "sg-video-fermi";
const EVENT = "sg-video-fermi";

function readStopped() {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    mq.removeEventListener("change", cb);
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** true se i video devono restare fermi (sul server: false, cioè partono come prima). */
export function useVideosStopped() {
  return useSyncExternalStore(subscribe, readStopped, () => false);
}

export function setVideosStopped(stopped: boolean) {
  try {
    if (stopped) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch {
    /* senza localStorage vale solo per questa pagina */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function LoopVideo(props: Omit<VideoHTMLAttributes<HTMLVideoElement>, "autoPlay" | "loop" | "muted">) {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useVideosStopped();
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (stopped) v.pause();
    else void v.play().catch(() => {});
  }, [stopped]);
  return <video ref={ref} autoPlay muted loop playsInline aria-hidden {...props} />;
}
