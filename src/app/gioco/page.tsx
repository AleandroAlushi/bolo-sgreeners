import type { Metadata, Viewport } from "next";
import { Tiro } from "@/components/tiro/tiro";
import { CONFIG } from "@/game/tiro/config";
import { getShooters } from "@/lib/data/tiro";
import "./gioco.css";

export const metadata: Metadata = {
  title: CONFIG.nome,
  description: "Il gioco dei Bolo Sgreeners: scegli un giocatore della squadra, parti dal cortile e arriva fino al ponte.",
  // finché non è pronto per tutti non finisce nei motori di ricerca (docs/note/gioco-tiro.md)
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#07170f" };

export default async function GiocoPage() {
  return <Tiro players={await getShooters()} />;
}
