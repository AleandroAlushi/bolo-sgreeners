import { PageMotion } from "@/components/scene/page-motion";

/** Tra le sezioni di una stagione (calendario, classifica…) l'intestazione resta ferma ed entra solo il contenuto. */
export default function SeasonTemplate({ children }: { children: React.ReactNode }) {
  return <PageMotion>{children}</PageMotion>;
}
