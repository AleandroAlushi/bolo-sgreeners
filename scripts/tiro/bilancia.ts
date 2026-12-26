/**
 * Quanto rende una partita, per chi è più o meno preciso, e quante partite servono per arrivare al ponte.
 * Chi gioca compra sempre la cosa che costa meno; niente negozio.
 * Uso: npx tsx scripts/tiro/bilancia.ts [tiri a partita]
 */
import { blocked, buy, courtOf, finish, freshSave, pay, price, reachable, rulesFor, skillsOf, worn, type Buy, type Save } from "../../src/game/tiro/career";
import { CONFIG, COURT, PLACES, SKILLS, byId } from "../../src/game/tiro/config";
import { judge, seeded } from "../../src/game/tiro/sim";

const shots = Number(process.argv[2] ?? 34);
const rand = seeded(11);
const talent = { precisione: 3, raggio: 3, fuoco: 3, ricarica: 3 };
/** errore a campana, in secondi */
const miss = (s: number) => ((rand() + rand() + rand() + rand() - 2) / 0.577) * s;

function match(s: Save, sigma: number) {
  const place = byId(PLACES, s.campetto);
  const rules = rulesFor({ talent }, skillsOf(s, s.giocatore), place, courtOf(s), worn(s));
  const open = reachable(skillsOf(s, s.giocatore)).map((d) => d.id);
  const list = rules.distances.filter((d) => open.includes(d.id));
  const t = { paste: 0, shots: 0, made: 0, perfect: 0, best: 0 };
  let [streak, perfects, hot] = [0, 0, 0];
  for (let i = 0; i < shots; i++) {
    const d = list[Math.floor(rand() * list.length)];
    // vento e ponte che oscilla fanno sbagliare un po' di più
    const hard = 1 + (rules.wind ? 0.25 : 0) + (rules.sway ? 0.4 : 0) + (rules.dark ? 0.3 : 0);
    const grade = judge(Math.max(0.1, d.tempo + miss(sigma * hard)), d)!.grade;
    const made = grade === "perfetto" || grade === "buono";
    streak = made ? streak + 1 : 0;
    t.paste += pay({ distance: d, grade, made, hot: hot > 0, streak }, place, courtOf(s), worn(s));
    hot = Math.max(0, hot - 75 / shots);
    perfects = grade === "perfetto" ? perfects + 1 : 0;
    if (perfects >= CONFIG.fuoco.perfettiDiFila && !hot) [hot, perfects] = [rules.fire, 0];
    t.shots++;
    if (made) t.made++;
    if (grade === "perfetto") t.perfect++;
    t.best = Math.max(t.best, streak);
  }
  return t;
}
for (const [who, sigma] of [["alle prime armi", 0.085], ["normale", 0.058], ["bravo", 0.038]] as const) {
  let s: Save = { ...freshSave(), giocatore: "x" };
  const reached: string[] = [];
  let first = "";
  for (let n = 1; n <= 400 && s.aperti.length < PLACES.length; n++) {
    const t = match(s, sigma);
    if (n === 1) first = `prima partita ${t.made}/${t.shots}, ${t.perfect} perfetti, ${t.paste} paste`;
    s = finish(s, t).save;
    for (;;) {
      const next = PLACES.find((p) => !s.aperti.includes(p.id));
      const all: Buy[] = [...(next ? [{ kind: "campetto" as const, id: next.id }] : []), ...COURT.map((c) => ({ kind: "parte" as const, id: c.id })), ...SKILLS.map((k) => ({ kind: "abilita" as const, id: k.id }))];
      const can = all.map((b) => ({ b, cost: price(s, b) })).filter((x) => x.cost !== null && !blocked(s, x.b)).sort((a, b) => a.cost! - b.cost!);
      // il campetto nuovo si compra appena si può, il resto solo finché costa meno di un quinto del prossimo
      const goal = next ? byId(PLACES, next.id).prezzo : Infinity;
      const pick = can.find((x) => x.cost! <= s.paste && (x.b.kind === "campetto" || x.cost! < goal / 5));
      if (!pick) break;
      if (pick.b.kind === "campetto") reached.push(`${next!.nome} ${n}`);
      s = buy(s, pick.b, 1);
    }
  }
  console.log(`${who}: ${first}. Partite per arrivare a: ${reached.join(", ")}`);
}
