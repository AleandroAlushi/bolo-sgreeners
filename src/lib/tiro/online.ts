/**
 * Sfide, classifica e BOLO online: chiamate alle funzioni del database (supabase/migrations/*_gioco_tiro.sql).
 * Niente account: il telefono ha un codice a caso, il nome lo sceglie chi gioca.
 */
import { z } from "zod";
import { browserClient } from "@/lib/supabase/browser";

const ID = "sg-tiro-id";
const NAME = "sg-tiro-nome";
const memory: Record<string, string> = {};
const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? memory[k] ?? null;
  } catch {
    return memory[k] ?? null;
  }
};
const write = (k: string, v: string) => {
  memory[k] = v;
  try {
    localStorage.setItem(k, v);
  } catch {
    /* navigazione privata */
  }
};
export function device(): string {
  const old = read(ID);
  if (old && /^[0-9a-f-]{36}$/.test(old)) return old;
  // randomUUID c'è solo in https: in prova dal telefono si fa a mano
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  write(ID, id);
  return id;
}
export const myName = () => read(NAME) ?? "";
export const saveName = (n: string) => write(NAME, n.trim());

export class OnlineError extends Error {}

async function call<T>(name: string, args: Record<string, unknown>, shape: z.ZodType<T>): Promise<T> {
  // le funzioni nuove entrano nei tipi generati solo dopo la migration
  const client = browserClient() as unknown as { rpc(n: string, a: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> };
  let res;
  try {
    res = await client.rpc(name, args);
  } catch {
    throw new OnlineError("Non c'è rete: riprova tra poco.");
  }
  if (res.error) {
    // P0001 = messaggi scritti da noi nel database; il resto non si mostra
    if (res.error.code === "P0001") throw new OnlineError(res.error.message);
    if (res.error.code === "PGRST202") throw new OnlineError("Le sfide online non sono ancora attive.");
    throw new OnlineError("Non risponde: controlla la rete e riprova.");
  }
  const p = shape.safeParse(res.data);
  if (!p.success) throw new OnlineError("Non risponde: riprova tra poco.");
  return p.data;
}

const row = z.object({ nome: z.string(), maglia: z.string().nullable(), punti: z.number(), io: z.boolean() });
export type Row = z.infer<typeof row>;
const ranked = row.extend({ posto: z.number(), squadra: z.boolean() });
export type Ranked = z.infer<typeof ranked>;
const seen = z.object({ giocata: z.boolean(), prove: z.array(row) }).nullable();
export type Seen = NonNullable<z.infer<typeof seen>>;

export const startChallenge = (id: string | null, name: string, shirt: string | null) =>
  call("tiro_sfida_inizia", { p_sfida: id, p_nome: name, p_device: device(), p_maglia: shirt }, z.object({ sfida: z.string(), seme: z.number() }));
export const handIn = (id: string, holds: number[]) => call("tiro_sfida_consegna", { p_sfida: id, p_device: device(), p_tenuti: holds }, z.number());
export const seeChallenge = (id: string) => call("tiro_sfida_vedi", { p_sfida: id, p_device: device() }, seen);
export const leaderboard = () => call("tiro_classifica", { p_device: device() }, z.array(ranked));
export async function forgetMe() {
  await call("tiro_dimentica", { p_device: device() }, z.unknown());
  write("sg-tiro-partite", "");
}

const side = z.union([z.literal(0), z.literal(1)]);
const match = z.object({
  id: z.string(),
  parola: z.string(),
  nomi: z.array(z.string()),
  maglie: z.array(z.string()),
  lettere: z.tuple([z.number(), z.number()]),
  comanda: side,
  tocca: side,
  bersaglio: z.array(z.number()).nullable(),
  usati: z.array(z.number()),
  vince: side.nullable(),
  ultimo: z.object({ chi: side, posto: z.number(), dentro: z.boolean(), lettera: z.boolean(), tenuto: z.number() }).nullable(),
  mosse: z.number(),
  io: side.nullable(),
});
export type Match = z.infer<typeof match>;
export const createMatch = (word: string, name: string, shirt: string | null) => call("tiro_bolo_crea", { p_parola: word, p_nome: name, p_device: device(), p_maglia: shirt }, match);
export const joinMatch = (id: string, name: string, shirt: string | null) => call("tiro_bolo_entra", { p_id: id, p_nome: name, p_device: device(), p_maglia: shirt }, match);
export const seeMatch = (id: string) => call("tiro_bolo_vedi", { p_id: id, p_device: device() }, match.nullable());
/** le partite di BOLO cominciate da questo telefono, la più recente per prima */
const MATCHES = "sg-tiro-partite";
export const myMatches = (): string[] => (read(MATCHES) ?? "").split(",").filter((x) => /^[a-z0-9]{4,12}$/.test(x));
export const rememberMatch = (id: string) => write(MATCHES, [id, ...myMatches().filter((x) => x !== id)].slice(0, 6).join(","));
export const shootMatch = (m: Match, spot: number, held: number) => call("tiro_bolo_tira", { p_id: m.id, p_device: device(), p_mossa: m.mosse, p_posto: spot, p_tenuto: held }, match);

export const link = (kind: "sfida" | "bolo", id: string) => `${window.location.origin}/gioco?${kind}=${id}`;
/** Il foglio di condivisione del telefono; dove non c'è si copia il link. */
export async function share(text: string, url: string): Promise<"condiviso" | "copiato" | "no"> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return "condiviso";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "no";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copiato";
  } catch {
    return "no";
  }
}
