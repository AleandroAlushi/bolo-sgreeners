"use client";

import dynamic from "next/dynamic";
import type { Shooter } from "./court";

/** Il gioco si scarica solo in questa pagina e solo nel browser. */
const Court = dynamic(() => import("./court").then((m) => m.TiroCourt), { ssr: false, loading: () => <p className="tiro-attesa">Si accendono le luci…</p> });

export const Tiro = ({ shooter }: { shooter: Shooter }) => <Court shooter={shooter} />;
