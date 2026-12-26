"use client";

import { useEffect, useRef, useState } from "react";
import { createBridge } from "./bridge-gl";
import type { SceneGame } from "./games";
import { SeasonPlanks } from "./season-planks";
import { useSeen } from "./use-scene";

// un ponte alla volta: ogni contesto WebGL si chiude prima di aprire il successivo
let queue: Promise<void> = Promise.resolve();

/**
 * Il ponte vero di una stagione, fermo, per l'archivio: si disegna una volta in WebGL e resta la
 * fotografia. Senza WebGL ci sono le assi in CSS.
 */
export function BridgeStill({ games }: { games: SceneGame[] }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(0.01);
  const photo = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"attesa" | "pronta" | "senza">("attesa");
  const won = games.filter((g) => g.own !== null && g.own > g.opp!).length;
  const played = games.filter((g) => g.own !== null).length;

  useEffect(() => {
    const box = ref.current;
    if (!seen || !box) return;
    let gone = false;
    const take = () =>
      new Promise<void>((done) => {
        const out = photo.current;
        if (gone || !out) return done();
        const canvas = document.createElement("canvas");
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0";
        box.append(canvas);
        const close = (ok: boolean) => {
          clearTimeout(limit);
          bridge?.destroy();
          canvas.remove();
          if (!gone) setState(ok ? "pronta" : "senza");
          done();
        };
        // se la foto del legno non arriva si tiene quello che c'è
        const limit = setTimeout(() => close(out.width > 1), 4000);
        let bridge: ReturnType<typeof createBridge> = null;
        try {
          bridge = createBridge(canvas, games, {
            players: [],
            words: [],
            whole: true,
            calm: true,
            wait: 0,
            onDraw: (still) => {
              if (gone) return;
              out.width = canvas.width;
              out.height = canvas.height;
              out.getContext("2d")!.drawImage(canvas, 0, 0);
              if (still) setTimeout(() => close(true));
            },
          });
        } catch {
          bridge = null;
        }
        if (!bridge) close(false);
      });
    queue = queue.then(take, take);
    return () => {
      gone = true;
    };
  }, [seen, games, ref]);

  if (state === "senza") return <SeasonPlanks games={games} />;
  return (
    <span ref={ref} className="ponte-foto" data-pronta={state === "pronta" ? "" : undefined} role="img" aria-label={`${won} vinte su ${played}`}>
      <canvas ref={photo} width={1} height={1} />
    </span>
  );
}
