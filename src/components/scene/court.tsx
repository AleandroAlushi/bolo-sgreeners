"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { onCourtOrder, type CourtLineup, type CourtPlayer } from "@/lib/domain/lineups";
import { figureUrl } from "@/lib/media";
import { Ball, ballFrame } from "./ball";
import { Roll } from "./roll";
import { lessMotion, useSeen } from "./use-scene";

/*
 * Il parquet è un piano vero (CSS 3D): inclinato di TILT gradi e visto da P metri. Con la stessa
 * formula si trova dove cade sullo schermo un punto del campo, così le figure poggiano al posto giusto.
 * Misure in metri: u da sinistra a destra (0 = canestro), v dalla linea di fondo verso chi guarda.
 */
const TILT = 48;
const P = 22;
const rad = (TILT * Math.PI) / 180;
function spot(u: number, v: number) {
  const s = P / (P - v * Math.sin(rad));
  return { x: u * s, y: v * Math.cos(rad) * s, s };
}
/** i posti, per quanti giocatori ci sono; con cinque: playmaker, guardia, ala piccola, ala grande, centro */
const PLACES: Record<number, ReturnType<typeof spot>[]> = {
  1: [spot(0, 5.2)],
  2: [spot(-2.3, 5.2), spot(2.3, 5.2)],
  3: [spot(0, 8.4), spot(-3.5, 4.6), spot(3.5, 4.6)],
  4: [spot(0, 9.4), spot(-3.9, 6.2), spot(3.9, 6.2), spot(0, 2.6)],
  5: [spot(0, 9.9), spot(-3.85, 7.1), spot(3.6, 6.4), spot(-2.2, 2.3), spot(2.2, 2)],
};
/** dove sta il pallone quando un giocatore lo tiene, e il ferro (sopra il piano) */
const HANDS = 1.9;
const RIM = { x: 0, y: -3.44, s: 0.8 };
/** quanto è lunga la retina, e il parquet sotto il canestro */
const NET = 1.75;
const FLOOR = 0.35;

const len = (n: number) => `calc(var(--m) * ${n.toFixed(3)})`;

/** Foto del giocatore: il mezzo busto scontornato o, se non c'è, un tondo con la copertina del video. */
function Figure({ p }: { p: CourtPlayer }) {
  const [missing, setMissing] = useState(false);
  if (missing) {
    // eslint-disable-next-line @next/next/no-img-element -- foto su Supabase Storage
    return p.photo ? <img className="campo-tondo" src={p.photo} alt="" /> : <span className="campo-tondo display">{p.name.slice(0, 1)}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- mezzo busto già ridotto
  return <img src={figureUrl(p.slug)} alt="" width={460} height={454} onError={() => setMissing(true)} draggable={false} />;
}

/**
 * Il campo di casa, la palestra del Salvemini: mattoni, resina verde, ringhiera rossa e finestre
 * alte (scripts/scene/palestra.mts, scene.css). Cinque giocatori ai loro posti. Si sceglie la statistica (o il ruolo) e i giocatori
 * cambiano; il pallone fa il giro, dall'ultimo al migliore, e finisce a canestro.
 */
export function Court({ lineups, title = "I migliori cinque" }: { lineups: CourtLineup[]; title?: string }) {
  const [id, setId] = useState(lineups[0]?.id);
  const lineup = lineups.find((l) => l.id === id) ?? lineups[0];
  const five = onCourtOrder(lineup.players).slice(0, 5);
  const count = five.length;
  const best = five.reduce<CourtPlayer | null>((m, p) => (p.score !== null && (m === null || p.score > (m.score ?? 0)) ? p : m), null);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = five.find((p) => p.slug === picked) ?? best ?? lineup.players[0];
  const [ref, seen] = useSeen<HTMLElement>(0.35);
  const ball = useRef<HTMLSpanElement>(null);
  const hoop = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLDivElement>(null);

  const key = five.map((p) => p.slug).join(" ");
  // senza un migliore solo (ruoli, primi di ogni statistica) tira il primo del gruppo
  const bestAt = Math.max(0, five.findIndex((p) => p.slug === (best ?? lineup.players[0]).slug));
  const play = useCallback(() => {
    const el = ball.current;
    const m = parseFloat(getComputedStyle(floor.current!).height) || 24; // un metro in pixel
    if (!el) return () => {};
    el.style.zIndex = "";
    const SPOTS = PLACES[count];
    const at = (i: number) => ({ x: SPOTS[i].x, y: SPOTS[i].y - HANDS * SPOTS[i].s, s: SPOTS[i].s });
    // tutti toccano il pallone una volta; l'ultimo passaggio è per il migliore, che tira
    const turn = [0, 1, 3, 4, 2].filter((i) => i < count && i !== bestAt);
    const stops = [...turn.map(at), at(bestAt), RIM];
    const draw = (x: number, y: number, s: number, deg: number, o = 1) => {
      el.style.transform = `translate(${(x * m).toFixed(1)}px, ${(y * m).toFixed(1)}px) scale(${s.toFixed(3)})`;
      el.style.opacity = String(o);
      (el.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(deg)));
    };
    if (lessMotion()) {
      draw(at(bestAt).x, at(bestAt).y, at(bestAt).s, 0);
      return () => {};
    }
    let raf = 0;
    let leg = 0;
    let t0 = 0;
    let deg = 0;
    const PASS = 380;
    const SHOT = 860;
    draw(stops[0].x, stops[0].y, stops[0].s, 0, 0);
    // la retina si gonfia, si allunga e torna su quando il pallone esce
    const swish = () =>
      hoop.current
        ?.querySelectorAll(".campo-retina")
        .forEach((n) =>
          n.animate(
            [{ transform: "none" }, { transform: "scale(1.09, 1.03)", offset: 0.2 }, { transform: "scale(.9, 1.17)", offset: 0.42 }, { transform: "scale(1.06, .8)", offset: 0.62 }, { transform: "scale(.98, 1.07)", offset: 0.82 }, { transform: "none" }],
            { duration: 760, easing: "ease-out" },
          ),
        );
    const step = (now: number) => {
      t0 ||= now;
      const shot = leg === stops.length - 2;
      const u = Math.min(1, (now - t0) / (shot ? SHOT : PASS));
      if (leg < stops.length - 1) {
        const [a, b] = [stops[leg], stops[leg + 1]];
        // il tiro arriva sul ferro dall'alto: di lato rallenta fino a fermarsi
        const e = shot ? 1 - Math.pow(1 - u, 1.8) : u * u * (3 - 2 * u);
        // in discesa il pallone passa fra la retina dietro e quella davanti (scene.css)
        if (shot && u > 0.6) el.style.zIndex = "2";
        const arc = 4 * u * (1 - u) * (shot ? 3.4 : 0.55);
        deg += (b.x > a.x ? 1 : -1) * 9;
        draw(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - arc, a.s + (b.s - a.s) * e, deg);
        if (u === 1) {
          leg++;
          t0 = now + (leg === stops.length - 2 ? 170 : 40);
          if (leg === stops.length - 1) swish();
        }
      } else {
        // giù dentro la retina, che lo frena, poi cade sul parquet e rimbalza
        const s = Math.max(0, (now - t0) / 1000);
        const INSIDE = 0.24;
        const G = 17;
        const out = Math.max(0, s - INSIDE);
        const V = 3.2;
        const drop = FLOOR - (RIM.y + NET);
        const fall = (Math.sqrt(V * V + 2 * G * drop) - V) / G;
        let y = RIM.y + NET * Math.min(1, s / INSIDE);
        if (out > 0) y = RIM.y + NET + V * out + (G / 2) * out * out;
        if (out > fall) {
          let h = 1.5;
          let k = out - fall;
          let span = 2 * Math.sqrt((2 * h) / G);
          while (k > span && h > 0.08) {
            k -= span;
            h *= 0.36;
            span = 2 * Math.sqrt((2 * h) / G);
          }
          y = FLOOR - (h > 0.08 ? 4 * h * (k / span) * (1 - k / span) : 0);
        }
        draw(RIM.x + Math.min(0.5, out * 0.3), y, RIM.s, deg + out * 160, Math.max(0, Math.min(1, 3.1 - s)));
        if (s > 3.1) return;
      }
      raf = requestAnimationFrame(step);
    };
    const t = setTimeout(() => (raf = requestAnimationFrame(step)), 900);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [bestAt, count]);

  useEffect(() => (seen ? play() : undefined), [seen, play, key]);

  // Next tiene in memoria la pagina quando si cambia sezione: tornando si riparte dal primo gruppo
  const first = lineups[0]?.id;
  useEffect(
    () => () => {
      setId(first);
      setPicked(null);
    },
    [first],
  );

  const SPOTS = PLACES[count];
  return (
    <section ref={ref} className={`scena campo${seen ? " vista" : ""}`} aria-label={title}>
      <div className="linguette" role="group" aria-label={title}>
        {lineups.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === lineup.id}
            onClick={() => {
              setId(l.id);
              setPicked(null);
            }}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="campo-vista">
        <div className="campo-finestre" aria-hidden />
        <div className="campo-ringhiera" aria-hidden />
        <div className="campo-parquet" aria-hidden>
          <div>
            <svg viewBox="0 0 15 14">
              <path className="campo-area" d="M5.05 0h4.9v5.8h-4.9z" />
              {/* le righe degli altri sport, come in palestra: pallavolo in blu, calcetto in nero */}
              <g className="campo-altre">
                <path d="M2.4 0V14M12.6 0V14M2.4 4.6H12.6" />
                <path d="M3.1 0A4.6 4.6 0 0 0 6 4.35H9A4.6 4.6 0 0 0 11.9 0" />
              </g>
              <g className="campo-linee">
                <path pathLength={1} d="M0 .04H15M.04 0V14M14.96 0V14" />
                <path pathLength={1} d="M5.05 0V5.8H9.95V0" />
                <path pathLength={1} d="M5.7 5.8a1.8 1.8 0 0 0 3.6 0" />
                <path pathLength={1} d="M.9 0V2.99A6.75 6.75 0 0 0 14.1 2.99V0" />
                <path pathLength={1} d="M6.25 1.2V1.575a1.25 1.25 0 0 0 2.5 0V1.2" />
              </g>
            </svg>
          </div>
        </div>
        {/* a strati: pilone imbottito, tabellone, retina dietro, (il pallone), retina davanti, ferro davanti */}
        <div ref={hoop} aria-hidden>
          <span className="campo-pilone" />
          <span className="campo-canestro" />
          <span className="campo-retina" />
          <span className="campo-retina campo-retina-davanti" />
          <span className="campo-ferro" />
        </div>
        <div ref={floor} className="campo-metro" aria-hidden />
        <ul>
          {five.map((p, i) => (
            <li
              key={p.slug}
              style={{
                transform: `translate(${len(SPOTS[i].x)}, ${len(SPOTS[i].y)})`,
                ["--s" as string]: SPOTS[i].s.toFixed(3),
                ["--i" as string]: i,
                zIndex: Math.round(SPOTS[i].y * 10),
              }}
              data-migliore={best?.slug === p.slug ? "" : undefined}
            >
              <button type="button" aria-pressed={shown.slug === p.slug} aria-label={p.leads ? `${p.name}. ${p.detail}` : `${p.name}, ${p.value}. ${p.detail}`} onClick={() => setPicked(p.slug)}>
                <span className="campo-figura">
                  <i className="ombra" />
                  <Figure p={p} />
                </span>
                <span className="campo-targa">
                  {p.leads ? (
                    p.leads.map((l) => (
                      <span key={l.unit} className="campo-primo">
                        <strong className="display">
                          <Roll text={l.value} />
                        </strong>
                        {l.unit}
                      </span>
                    ))
                  ) : (
                    <strong className="display">
                      <Roll text={p.value} />
                    </strong>
                  )}
                  {p.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <span ref={ball} className="campo-palla" aria-hidden>
          <Ball size={30} />
        </span>
      </div>
      <div className="campo-lettura pannello" aria-live="polite">
        <Link href={`/giocatori/${shown.slug}`} className="press">
          <b className="display">{shown.name}</b>
          <span>{shown.detail}</span>
        </Link>
        <p>{lineup.caption}</p>
      </div>
    </section>
  );
}
