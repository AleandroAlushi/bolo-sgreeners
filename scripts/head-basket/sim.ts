/**
 * Prova dell'equilibrio di Head Basket: partite computer contro computer, senza disegno.
 * Uso: npx tsx scripts/head-basket/sim.ts [partite] [livello 0-2]
 */
import { Match } from "../../src/game/head-basket/match";
import { STEP } from "../../src/game/head-basket/config";
import { ROSTER } from "../../src/game/head-basket/roster";
import { setSeed } from "../../src/game/head-basket/random";
import type { GameEvent } from "../../src/game/head-basket/events";

const n = Number(process.argv[2] ?? 10);
const level = Number(process.argv[3] ?? 2) as 0 | 1 | 2;
const tot = { pts: 0, fga: 0, fgm: 0, dunks: 0, blocks: 0, steals: 0, ankles: 0, perfect: 0, shot8: 0, interf: 0, golden: 0 };
const scores: string[] = [];
const log: Match["shotLog"] = [];
for (let g = 0; g < n; g++) {
  setSeed(1000 + g);
  const a = ROSTER[g % 16], b = ROSTER[(g * 7 + 3) % 16];
  const m = new Match(a, b, { cpu: [true, true], level: [level, level] });
  let t = 0;
  while (m.state !== "over" && t < 400) {
    m.update(STEP, [null, null]);
    t += STEP;
    for (const e of m.events.drain() as GameEvent[]) {
      if (e.k !== "banner") continue;
      if (e.text.startsWith("Caviglie")) tot.ankles++;
      if (e.text.startsWith("Rilascio")) tot.perfect++;
      if (e.text.startsWith("8 secondi")) tot.shot8++;
      if (e.text.startsWith("Interferenza")) tot.interf++;
      if (e.text.startsWith("Golden")) tot.golden++;
    }
  }
  log.push(...m.shotLog);
  for (const p of m.players) {
    tot.pts += p.score; tot.fga += p.fga; tot.fgm += p.fgm; tot.dunks += p.dunks; tot.blocks += p.blocks; tot.steals += p.steals;
  }
  scores.push(`${a.nick} ${m.players[0].score}-${m.players[1].score} ${b.nick}${t >= 400 ? " (bloccata)" : ""}`);
}
console.log(scores.join("\n"));
const per = (v: number) => (v / n / 2).toFixed(1);
console.log(`punti/giocatore ${per(tot.pts)}  tiri ${per(tot.fga)}  segnati ${per(tot.fgm)}  (${((tot.fgm / Math.max(1, tot.fga)) * 100).toFixed(0)}%)`);
console.log(`schiacciate ${per(tot.dunks)}  stoppate ${per(tot.blocks)}  rubate ${per(tot.steals)}  caviglie ${tot.ankles}  perfetti ${tot.perfect}  8sec ${tot.shot8}  interferenze ${tot.interf}  golden ${tot.golden}`);

// tiri per tipo e distanza
const groups: Record<string, { n: number; made: number; blk: number; con: number; sig: number }> = {};
for (const s of log) {
  const k = s.kind === "layup" ? "terzo tempo" : s.dist > 430 ? "da 3" : s.dist > 250 ? "media" : "vicino";
  const g = (groups[k] ??= { n: 0, made: 0, blk: 0, con: 0, sig: 0 });
  g.n++; if (s.made) g.made++; if (s.blocked) g.blk++; g.con += s.contest; g.sig += s.sigma;
}
for (const [k, g] of Object.entries(groups)) console.log(`${k.padEnd(12)} ${String(g.n).padStart(4)} tiri  ${((g.made / g.n) * 100).toFixed(0)}% dentro  ${((g.blk / g.n) * 100).toFixed(0)}% stoppati  disturbo medio ${(g.con / g.n).toFixed(2)}  errore medio ${(g.sig / g.n).toFixed(0)}`);
