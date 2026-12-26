"use client";

import dynamic from "next/dynamic";
import type { Player } from "@/game/tiro/career";

/** Il gioco si scarica solo in questa pagina e solo nel browser. */
const Court = dynamic(() => import("./court").then((m) => m.TiroCourt), { ssr: false, loading: () => <p className="tiro tiro-attesa">Si accendono le luci…</p> });

export const Tiro = ({ players }: { players: Player[] }) => <Court players={players} />;
