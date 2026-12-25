import { PageMotion } from "@/components/scene/page-motion";

/** Ricreato a ogni cambio di pagina: fa partire il passaggio da una pagina all'altra. */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <PageMotion>{children}</PageMotion>;
}
