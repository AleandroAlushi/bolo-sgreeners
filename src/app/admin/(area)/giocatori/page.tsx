import Link from "next/link";
import { AdminSection } from "@/components/admin/fields";
import { PlayerForm } from "@/components/admin/player-form";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/admin/auth";

export default async function AdminPlayersPage() {
  const { supabase } = await requireAdmin();
  const [{ data: players }, { data: rosters }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, nickname, slug").order("last_name"),
    supabase.from("v_season_roster").select("player_id, season_slug, jersey_number"),
  ]);
  return (
    <>
      <PageHeader title="Giocatori" />
      <AdminSection title="Tutti i giocatori" description="Un giocatore ha un'unica identità; numero, ruolo e soprannome di stagione si gestiscono nel roster.">
        <ul className="voci">
          {(players ?? []).map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <Link href={`/admin/giocatori/${p.id}`} className="font-semibold hover:text-primary">
                {p.first_name} {p.last_name} {p.nickname && <span className="text-muted">“{p.nickname}”</span>}
              </Link>
              <span className="text-sm text-muted">
                {(rosters ?? [])
                  .filter((r) => r.player_id === p.id)
                  .map((r) => `${r.season_slug}${r.jersey_number ? ` #${r.jersey_number}` : ""}`)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      </AdminSection>
      <AdminSection title="Nuovo giocatore">
        <PlayerForm />
      </AdminSection>
    </>
  );
}
