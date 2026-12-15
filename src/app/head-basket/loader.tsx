"use client";

import dynamic from "next/dynamic";

/** il gioco si scarica solo quando si apre questa pagina, e gira solo nel browser */
const HeadBasket = dynamic(() => import("@/components/head-basket/head-basket"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 grid place-items-center bg-[#070907] text-[#98a398]">Carico il campo…</div>,
});

export function Loader() {
  return <HeadBasket />;
}
