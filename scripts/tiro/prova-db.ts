/**
 * Prova le funzioni del database del gioco del tiro contro quelle del gioco: stessi tiri, stesso risultato.
 * Serve un Postgres di prova con le migration applicate, mai quello vero.
 * Uso: PSQL="docker exec -i sg-tiro-db psql -U postgres -d bolo" npx tsx scripts/tiro/prova-db.ts
 */
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { newBolo, play, SPOTS, canUse, type Bolo } from "../../src/game/tiro/bolo";
import { sequence, total } from "../../src/game/tiro/challenge";
import { DISTANCES } from "../../src/game/tiro/config";
import { judge, seeded } from "../../src/game/tiro/sim";

const PSQL = process.env.PSQL;
if (!PSQL) throw new Error("Manca PSQL: il comando per il database di prova");
const sql = (q: string) => execSync(`${PSQL} -At -v ON_ERROR_STOP=1`, { input: q, stdio: ["pipe", "pipe", "pipe"] }).toString().trim().split("\n").filter((l) => !/^(SET|RESET|UPDATE|DO|BEGIN|COMMIT)\b/.test(l));
const fails = (q: string) => {
  try {
    sql(q);
    return null;
  } catch (e) {
    return String((e as { stderr: Buffer }).stderr).match(/ERROR:\s+(.*)/)?.[1] ?? "errore";
  }
};
let bad = 0;
const check = (name: string, ok: boolean, more: unknown = "") => {
  if (!ok) bad++;
  console.log(ok ? "ok  " : "NO  ", name, ok ? "" : more);
};
const rand = seeded(2026);
/** le partite di prima diventano vecchie: se no scatta il limite di partite al minuto */
const old = () => sql("update public.tiro_bolo set created_at = created_at - interval '2 minutes';");
old();

// ---- sequenze e punteggi
{
  const seeds = Array.from({ length: 400 }, () => Math.floor(rand() * 2147483647));
  const holds = seeds.map((s) => sequence(s).map((q) => Math.round(DISTANCES[q.d].tempo * 1000 + (rand() - 0.5) * 420)));
  const out = sql(seeds.map((s, i) => `select array_to_string(public.tiro_sequenza(${s}), ',') || ' ' || public.tiro_punteggio(${s}, array[${holds[i]}]);`).join("\n"));
  check("400 sfide: stesse distanze e stessi punti", seeds.every((s, i) => out[i] === `${sequence(s).map((q) => q.d).join(",")} ${total(s, holds[i])}`));
}

// ---- BOLO: 60 partite intere, mossa per mossa
{
  let moves = 0;
  let same = true;
  for (let n = 0; n < 60 && same; n++) {
    const [a, b] = [randomUUID(), randomUUID()];
    const word = ["BOLO", "GREEN", "SGREENERS"][n % 3];
    const id = JSON.parse(sql(`set role anon; select public.tiro_bolo_crea('${word}', 'Uno', '${a}', 'teo');`)[0]).id as string;
    sql(`set role anon; select public.tiro_bolo_entra('${id}', 'Due', '${b}', '');`);
    // la partita si gioca prima qui, poi tutta insieme nel database
    let g: Bolo = newBolo(word);
    const q: string[] = [];
    const want: Bolo[] = [];
    while (g.winner === null) {
      const free = SPOTS.filter((s) => canUse(g, s));
      const spot = g.target ?? free[Math.floor(rand() * free.length)];
      const held = Math.round(DISTANCES[spot.d].tempo * 1000 + (rand() - 0.5) * 380);
      const grade = judge(held / 1000, DISTANCES[spot.d])!.grade;
      q.push(`select public.tiro_bolo_tira('${id}', '${g.turn ? b : a}', ${want.length}, ${spot.d * 5 + spot.a}, ${held});`);
      g = play(g, spot, grade === "perfetto" || grade === "buono");
      want.push(g);
    }
    const got = sql(`set role anon;\n${q.join("\n")}`).map((l) => JSON.parse(l));
    moves += got.length;
    want.forEach((w, i) => {
      const x = got[i];
      const t = w.target ? [w.target.d * 5 + w.target.a] : null;
      const equal = x.lettere.join() === w.letters.join() && x.comanda === w.leader && x.tocca === w.turn && String(x.bersaglio) === String(t) && x.vince === w.winner && x.usati.join() === w.used.map((u) => u.d * 5 + u.a).join();
      if (!equal && same) {
        same = false;
        console.log(i, x, w);
      }
    });
  }
  check(`60 partite di BOLO, ${moves} tiri: stesse regole`, same);
}

// ---- chi prova a imbrogliare
old();
{
  const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
  const start = (s: string, n: string, d: string) => `set role anon; select public.tiro_sfida_inizia(${s}, '${n}', '${d}', 'teo');`;
  const { sfida, seme } = JSON.parse(sql(start("null", "Triso", a))[0]);
  const good = sequence(seme).map((q, i) => Math.round(DISTANCES[q.d].tempo * 1000 + (i % 2 ? 20 : -20)));
  const give = (d: string, h: number[]) => `set role anon; select public.tiro_sfida_consegna('${sfida}', '${d}', array[${h}]::int[]);`;
  check("consegna troppo veloce: rifiutata", fails(give(a, good)) === "Risultato non valido.");
  sql(`update public.tiro_prove set iniziata_at = now() - interval '1 minute' where device = '${a}';`);
  check("dieci tiri al millesimo: rifiutati", fails(give(a, sequence(seme).map((q) => Math.round(DISTANCES[q.d].tempo * 1000)))) === "Risultato non valido.");
  check("nove tiri: rifiutati", fails(give(a, good.slice(1))) === "Risultato non valido.");
  check("consegna giusta: punti rifatti dal database", Number(sql(give(a, good))[0]) === total(seme, good));
  check("seconda consegna: resta la prima", Number(sql(give(a, good.map(() => 100)))[0]) === total(seme, good));
  check("rigiocare la stessa sfida: no", /già giocata/.test(fails(start(`'${sfida}'`, "Triso", a)) ?? ""));
  check("sfida che non esiste: no", /non c'è più/.test(fails(start("'boh'", "Teo", b)) ?? ""));
  check("nome offensivo: no", /altro nome/.test(fails(start("null", "Stronzo", b)) ?? ""));
  check("nome con codice: no", /lettere o numeri/.test(fails(start("null", "<b>x</b>", b)) ?? ""));
  sql(start(`'${sfida}'`, "Teo", b));
  const seen = JSON.parse(sql(`set role anon; select public.tiro_sfida_vedi('${sfida}', '${b}');`)[0]);
  check("chi non ha ancora giocato vede i punti da battere", seen.giocata === false && seen.prove.length === 1 && seen.prove[0].punti === total(seme, good) && !("device" in seen.prove[0]) && !("tenuti" in seen.prove[0]));
  const rank = JSON.parse(sql(`set role anon; select public.tiro_classifica('${a}');`)[0]);
  check("classifica della settimana", rank[0].io === true && rank[0].posto === 1 && !("device" in rank[0]), rank);
  for (const t of ["tiro_prove", "tiro_sfide", "tiro_bolo"]) for (const r of ["anon", "authenticated"]) check(`${r} non legge ${t}`, /permission denied/.test(fails(`set role ${r}; select * from public.${t};`) ?? ""));
  check("anon non scrive punti", /permission denied/.test(fails(`set role anon; update public.tiro_prove set punti = 999;`) ?? ""));
  check("le regole interne non si chiamano da fuori", /permission denied/.test(fails(`set role anon; select public.tiro_punteggio(1, array[1]);`) ?? ""));
  const id = JSON.parse(sql(`set role anon; select public.tiro_bolo_crea('BOLO', 'Uno', '${a}', '');`)[0]).id;
  const shoot = (d: string, m: number, p: number, h: number) => `set role anon; select public.tiro_bolo_tira('${id}', '${d}', ${m}, ${p}, ${h});`;
  check("BOLO: un estraneo non tira", /Non giochi/.test(fails(shoot(c, 0, 5, 620)) ?? ""));
  sql(`set role anon; select public.tiro_bolo_entra('${id}', 'Due', '${b}', '');`);
  check("BOLO: il terzo non entra", /al completo/.test(fails(`set role anon; select public.tiro_bolo_entra('${id}', 'Tre', '${c}', '');`) ?? ""));
  check("BOLO: non si tira fuori turno", /turno/.test(fails(shoot(b, 0, 5, 620)) ?? ""));
  sql(shoot(a, 0, 5, 620));
  const twice = JSON.parse(sql(shoot(a, 0, 5, 620))[0]);
  check("BOLO: lo stesso tiro due volte conta una volta", twice.mosse === 1 && twice.tocca === 1);
  check("BOLO: chi risponde non sceglie il posto", JSON.parse(sql(shoot(b, 1, 0, 620))[0]).ultimo.posto === 5);
  sql(`set role anon; select public.tiro_dimentica('${a}');`);
  check("dimentica questo telefono", sql(`select (select count(*) from public.tiro_prove where device = '${a}') + (select count(*) from public.tiro_bolo where '${a}' = any(devices));`)[0] === "0");
}
console.log(bad ? `\n${bad} prove NON passate` : "\nTutto a posto");
process.exit(bad ? 1 : 0);
