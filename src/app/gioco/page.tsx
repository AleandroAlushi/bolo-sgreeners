import type { Metadata, Viewport } from "next";
import { Tiro } from "@/components/tiro/tiro";
import { getSeasonRoster } from "@/lib/data/players";
import { getFeaturedSeason } from "@/lib/data/seasons";
import { activeRoster } from "@/lib/domain/squad";
import "./gioco.css";

/** Prototipo (fase 1, docs/note/gioco-tiro.md): non è nei menu e i motori di ricerca non lo vedono. */
export const metadata: Metadata = { title: "Il tiro", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#07170f" };

/** per ora tira uno solo; la scelta del giocatore arriva con la fase 3 */
const FIRST = "simone-trisolini";

export default async function GiocoPage() {
  const { featured } = await getFeaturedSeason();
  const roster = featured ? activeRoster(await getSeasonRoster(featured.id)) : [];
  const p = roster.find((r) => r.player_slug === FIRST) ?? roster[0];
  return <Tiro shooter={{ name: p?.last_name ?? "Sgreeners", number: p?.jersey_number ?? null }} />;
}
