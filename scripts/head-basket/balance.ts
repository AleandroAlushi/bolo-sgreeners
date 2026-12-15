/**
 * Prova del bilanciamento di Head Basket, senza disegno:
 * 1) migliaia di tiri senza difensore (da 2 e da 3, energia piena e bassa);
 * 2) centinaia di partite computer contro computer.
 * Uso: npx tsx scripts/head-basket/balance.ts [partite=200] [livello 0-2=1] [tiri=3000]
 */
import { CHARACTERS } from "../../src/game/head-basket/characters";
import { Cpu, type Level } from "../../src/game/head-basket/sim/ai";
import { Match } from "../../src/game/head-basket/sim/match";
import { practicePct, zones } from "../../src/game/head-basket/sim/practice";
import { Rng } from "../../src/game/head-basket/sim/rng";

const games = Number(process.argv[2] ?? 200);
const level = Number(process.argv[3] ?? 1) as Level;
const shots = Number(process.argv[4] ?? 3000);

const rng = new Rng(11);
const z = zones();
const pc = (v: number) => `${(v * 100).toFixed(0)}%`;
if (shots > 0) {
  console.log("TIRI SENZA DIFENSORE");
  console.log(`  da 2: energia piena ${pc(practicePct(rng, z.two, 100, shots))} (obiettivo 75%), energia 20 ${pc(practicePct(rng, z.two, 20, shots))} (obiettivo 45%)`);
  console.log(`  da 3: energia piena ${pc(practicePct(rng, z.three, 100, shots))} (obiettivo 50%), energia 20 ${pc(practicePct(rng, z.three, 20, shots))} (obiettivo 20%)`);
}

if (games > 0) {
  const pool = CHARACTERS.filter((c) => !c.lock);
  const tot = { subs: 0, powers: 0, moves: 0, pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, dunks: 0, dunkTry: 0, blocks: 0, steals: 0, golden: 0, ticks: 0, margin: 0 };
  const started = Date.now();
  const log: Match["shotLog"] = [];
  for (let g = 0; g < games; g++) {
    // squadre da 3 con un superpotere a caso: prova anche cambi, poteri e mosse personali
    const pick = (k: number) => [pool[k % pool.length], pool[(k + 5) % pool.length], pool[(k + 9) % pool.length]];
    const powers = ["gelo", "bomba", "invisibile", "confusione"] as const;
    const m = new Match({ teams: [pick(g), pick(g * 7 + 3)], powers: [powers[g % 4], powers[(g + 1) % 4]], seed: 1000 + g });
    const cpus = [new Cpu(0, level, 50 + g), new Cpu(1, level, 90 + g)];
    while (m.state !== "over" && m.tick < 60 * 400) {
      m.step([cpus[0].input(m), cpus[1].input(m)]);
      for (const e of m.drain()) {
        if (e.k === "sound" && e.name === "sub") tot.subs++;
        if (e.k === "power") tot.powers++;
        if (e.k === "sound" && e.name === "special") tot.moves++;
      }
    }
    log.push(...m.shotLog);
    if (m.golden) tot.golden++;
    tot.ticks += m.tick;
    tot.margin += Math.abs(m.teams[0].score - m.teams[1].score);
    for (const p of [...m.teams[0].players, ...m.teams[1].players]) {
      tot.pts += p.stats.pts;
      tot.fga += p.stats.fga;
      tot.fgm += p.stats.fgm;
      tot.tpa += p.stats.tpa;
      tot.tpm += p.stats.tpm;
      tot.dunks += p.stats.dunks;
      tot.blocks += p.stats.blocks;
      tot.steals += p.stats.steals;
    }
  }
  const per = (v: number) => (v / games / 2).toFixed(1);
  console.log(`PARTITE COMPUTER CONTRO COMPUTER (livello ${level}, ${games} partite, ${((Date.now() - started) / 1000).toFixed(0)} s)`);
  console.log(`  punti a testa ${per(tot.pts)}  scarto medio ${(tot.margin / games).toFixed(1)}  golden basket ${tot.golden}`);
  console.log(`  tiri ${per(tot.fga)}  segnati ${pc(tot.fgm / Math.max(1, tot.fga))}  da 3 ${per(tot.tpa)} (${pc(tot.tpm / Math.max(1, tot.tpa))})`);
  console.log(`  schiacciate ${per(tot.dunks)}  stoppate ${per(tot.blocks)}  rubate ${per(tot.steals)}`);
  console.log(`  a partita: cambi ${(tot.subs / games).toFixed(1)}  superpoteri ${(tot.powers / games).toFixed(1)}  mosse personali ${(tot.moves / games).toFixed(1)}`);
  for (const pts of [2, 3]) {
    const l = log.filter((s) => s.pts === pts);
    const avg = (f: (s: (typeof l)[number]) => number) => (l.reduce((a, s) => a + f(s), 0) / Math.max(1, l.length)).toFixed(2);
    console.log(`  tiri da ${pts}: ${l.length}, dentro ${pc(l.filter((s) => s.made).length / Math.max(1, l.length))}, distanza media ${avg((s) => s.dist)}, disturbo medio ${avg((s) => s.pressure)}, energia media ${avg((s) => s.energy)}`);
  }
}

// 3) prova anti-abuso: un giocatore che fa SOLO scatto + schiacciata contro la difesa del computer
if (games > 0) {
  const pool = CHARACTERS.filter((c) => !c.lock);
  let tries = 0;
  let made = 0;
  for (let g = 0; g < Math.min(60, games); g++) {
    const m = new Match({ teams: [[pool[g % pool.length]], [pool[(g * 5 + 1) % pool.length]]], seed: 500 + g });
    const def = new Cpu(1, level, 7 + g);
    let wait = 0;
    while (m.state !== "over" && m.tick < 60 * 200) {
      const me = m.players[0];
      const h = m.target(me);
      const inp = { left: false, right: false, jump: false, jumpPressed: false, handPressed: false, dashPressed: false, powerPressed: false, movePressed: false, subTo: -1 };
      if (m.hasBall(me)) {
        inp.right = h.center > me.x;
        inp.left = !inp.right;
        const dist = Math.abs(h.center - me.x);
        wait++;
        if (dist < 250 && me.dashCd <= 0 && me.grounded) inp.dashPressed = true;
        else if (me.dashT > 0 || me.sinceDash < 0.1) inp.jumpPressed = true;
        else if (wait % 20 === 0 && dist < 250) inp.handPressed = true;
      } else {
        wait = 0;
        const b = m.ball;
        inp.right = b.x > me.x + 10;
        inp.left = b.x < me.x - 10;
      }
      const before = me.stats.dunks;
      const triesBefore = me.dunk ? 1 : 0;
      m.step([inp, def.input(m)]);
      if (!triesBefore && me.dunk) tries++;
      if (me.stats.dunks > before) made++;
      m.drain();
    }
  }
  console.log(`SCATTO + SCHIACCIATA RIPETUTI contro il computer (livello ${level}): ${tries} tentativi, ${pc(made / Math.max(1, tries))} riusciti (deve restare battibile)`);
}

// 4) lo stesso, contro un difensore "ideale" (piazzato tra attaccante e ferro, salta appena parte lo scatto)
if (games > 0) {
  const pool = CHARACTERS.filter((c) => !c.lock);
  let tries = 0;
  let made = 0;
  for (let g = 0; g < 60; g++) {
    const m = new Match({ teams: [[pool[g % pool.length]], [pool[(g * 5 + 1) % pool.length]]], seed: 900 + g });
    let wait = 0;
    let jumpT = 0;
    while (m.state !== "over" && m.tick < 60 * 200) {
      const me = m.players[0];
      const d = m.players[1];
      const h = m.target(me);
      const none = { left: false, right: false, jump: false, jumpPressed: false, handPressed: false, dashPressed: false, powerPressed: false, movePressed: false, subTo: -1 };
      const inp = { ...none };
      const di = { ...none };
      if (m.hasBall(me)) {
        inp.right = h.center > me.x;
        inp.left = !inp.right;
        const dist = Math.abs(h.center - me.x);
        wait++;
        if (dist < 250 && me.dashCd <= 0 && me.grounded) inp.dashPressed = true;
        else if (me.dashT > 0 || me.sinceDash < 0.1) inp.jumpPressed = true;
        else if (wait % 20 === 0 && dist < 250) inp.handPressed = true;
        // difensore: tra l'attaccante e il proprio ferro, vicino all'anello; salta quando parte la
        // schiacciata (reazione 0,12 s, come una persona attenta)
        const want = h.center + (me.x - h.center) * 0.45;
        di.right = want > d.x + 8;
        di.left = want < d.x - 8;
        if (me.dunk && jumpT <= 0 && d.grounded) jumpT = 0.12;
      } else {
        wait = 0;
        const b = m.ball;
        inp.right = b.x > me.x + 10;
        inp.left = !inp.right && b.x < me.x - 10;
        di.right = b.x > d.x + 10;
        di.left = !di.right && b.x < d.x - 10;
      }
      if (jumpT > 0) {
        jumpT -= 1 / 60;
        if (jumpT <= 0) di.jumpPressed = true;
      }
      di.jump = true;
      const triesBefore = me.dunk ? 1 : 0;
      const before = me.stats.dunks;
      m.step([inp, di]);
      if (!triesBefore && me.dunk) tries++;
      if (me.stats.dunks > before) made++;
      m.drain();
    }
  }
  console.log(`SCATTO + SCHIACCIATA RIPETUTI contro un difensore attento (salta 0,12 s dopo lo stacco): ${tries} tentativi, ${pc(made / Math.max(1, tries))} riusciti`);
}
