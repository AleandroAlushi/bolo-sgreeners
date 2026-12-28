import { existsSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { crossing, dropBrick, type BrickPhase, type Face } from "@/components/scene/brick-game";
import stemmi from "@/lib/stemmi.json";
import { teamLogo } from "@/lib/team-logo";

test("il dito taglia la corda solo se la attraversa", () => {
  expect(crossing(0, 5, 10, 5, 5, 0, 5, 10)).toBeCloseTo(0.5);
  expect(crossing(0, 5, 4, 5, 5, 0, 5, 10)).toBeNull();
  expect(crossing(0, 12, 10, 12, 5, 0, 5, 10)).toBeNull();
});

test("ogni stemma ritagliato ha la sua immagine, uno nuovo resta l'originale", () => {
  for (const [print, file] of Object.entries(stemmi)) {
    expect(existsSync(`public/scene/stemmi/${file}.webp`), file).toBe(true);
    const crest = teamLogo(`teams/una-squadra-${print}.png`);
    expect(crest).toEqual({ src: `/scene/stemmi/${file}.webp`, round: true });
    // passato due volte (la partita dà già l'indirizzo pronto) non cambia
    expect(teamLogo(crest!.src)).toEqual(crest);
  }
  expect(teamLogo("teams/squadra-nuova-1794482037329.png")).toMatchObject({ round: false });
  expect(teamLogo(null)).toBeNull();
});

/** Il gioco senza schermo: un palco da 390x844 con la figurina larga 358, e un disegno che non disegna. */
let frames: ((t: number) => void)[] = [];
beforeEach(() => {
  frames = [];
  const pen = new Proxy({}, { get: (_, k) => (k === "createImageData" ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  const canvas = () => ({ width: 0, height: 0, clientWidth: 390, clientHeight: 844, getContext: () => pen });
  vi.stubGlobal("document", { createElement: canvas, documentElement: {} });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("Image", class { complete = true; naturalWidth = 250; naturalHeight = 225; });
  vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
});
afterEach(() => vi.unstubAllGlobals());

function play(calm = false) {
  const phases: BrickPhase[] = [];
  const faces: Face[] = [];
  let shouts = 0;
  const box = () => ({ style: { transform: "" } }) as unknown as HTMLElement;
  const frame = { style: { transform: "" }, offsetWidth: 358, offsetLeft: 0, offsetTop: 0, offsetParent: { offsetLeft: 16, offsetTop: 290 } } as unknown as HTMLElement;
  const game = dropBrick({ canvas: document.createElement("canvas"), frame, head: box(), bump: box(), calm, onPhase: (p) => phases.push(p), onFace: (f) => faces.push(f), onShout: () => shouts++ });
  let now = 0;
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      now += 1000 / 60;
      const all = frames;
      frames = [];
      all.forEach((f) => f(now));
    }
  };
  return { game, run, phases, faces, shouts: () => shouts };
}

test("tagliata la corda il mattone lo prende in testa, e lui lo dice una volta sola", () => {
  const { game, run, phases, faces, shouts } = play();
  run(4);
  game.cut();
  run(3);
  expect(phases).toEqual(["su", "cade", "colpito"]);
  expect(faces).toContain("botta");
  expect(faces.at(-1)).toBe("urlo");
  expect(shouts()).toBe(1);
  game.again();
  run(4);
  expect(phases.at(-1)).toBe("su");
  expect(faces.at(-1)).toBe("testa");
});

test("con il dito sulla corda si taglia; tirato di lato il mattone lo manca", () => {
  const { game, run, phases, shouts } = play();
  run(4);
  const x = 16 + 0.595 * 358;
  game.down(x, 230);
  for (let i = 1; i <= 20; i++) {
    game.move(x - i * 9, 230 - i * 3);
    run(0.03);
  }
  // si taglia mentre è ancora di lato
  game.up();
  game.cut();
  run(3);
  expect(phases).toEqual(["su", "cade", "mancato"]);
  expect(shouts()).toBe(0);
  game.again();
  run(4);
  game.down(x - 60, 60);
  game.move(x + 60, 70);
  game.up();
  run(3);
  expect(phases.at(-1)).toBe("colpito");
  expect(shouts()).toBe(1);
});

test("con riduci movimento la frase arriva subito, senza pezzi che volano", () => {
  const { game, run, phases, faces, shouts } = play(true);
  run(0.5);
  game.cut();
  run(1);
  expect(phases).toEqual(["su", "cade", "colpito"]);
  expect(faces).not.toContain("botta");
  expect(shouts()).toBe(1);
});
