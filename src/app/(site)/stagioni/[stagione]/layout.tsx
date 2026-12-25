import { Suspense } from "react";
import Link from "next/link";
import { SeasonSelector } from "@/components/navigation";
import { SeasonTitle } from "@/components/season-title";
import { Badge } from "@/components/ui";
import { resolveSeason, seasonStaticParams } from "@/lib/data/params";
import { getSeasons } from "@/lib/data/seasons";

export const generateStaticParams = seasonStaticParams;

async function SeasonHeader({ params }: { params: Promise<{ stagione: string }> }) {
  const [season, seasons] = await Promise.all([resolveSeason(params), getSeasons()]);
  return (
    <div className="insegna">
      {/* le sezioni (calendario, classifica…) sono nel menu principale, che segue la stagione scelta */}
      <div className="flex items-end justify-between gap-3">
        <Link href={`/stagioni/${season.slug}`} className="min-w-0" title="Panoramica della stagione">
          <SeasonTitle slug={season.slug} className="display whitespace-nowrap text-[clamp(2rem,11.2vw,3rem)] leading-[0.9] sm:text-6xl murale" />
        </Link>
        <div className="flex items-center gap-2">
          {season.is_current && (
            <span className="hidden sm:inline">
              <Badge tone="primary">In corso</Badge>
            </span>
          )}
          <SeasonSelector seasons={seasons.map((s) => ({ slug: s.slug, label: s.label }))} current={season.slug} />
        </div>
      </div>
    </div>
  );
}

export default function SeasonLayout({ children, params }: LayoutProps<"/stagioni/[stagione]">) {
  return (
    <>
      <Suspense fallback={<div className="insegna" />}>
        <SeasonHeader params={params} />
      </Suspense>
      {children}
    </>
  );
}
