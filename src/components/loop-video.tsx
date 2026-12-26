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

/**
 * Il video si scarica e parte solo quando si vede (prima c'è il poster), e lasciando la pagina libera la
 * memoria: con tutte le figurine in moto insieme l'iPhone chiudeva la pagina e la ricaricava.
 */
export function LoopVideo({ src, ...props }: Omit<VideoHTMLAttributes<HTMLVideoElement>, "autoPlay" | "loop" | "muted" | "preload" | "src"> & { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useVideosStopped();
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (stopped) return v.pause();
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return v.pause();
        if (!v.hasAttribute("src")) v.src = src;
        v.muted = true;
        void v.play().catch(() => {});
      },
      { rootMargin: "60px 0px" },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [stopped, src]);
  useEffect(() => {
    const v = ref.current;
    return () => {
      if (!v?.hasAttribute("src")) return;
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="none" aria-hidden {...props} />;
}
