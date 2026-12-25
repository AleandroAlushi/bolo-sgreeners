"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { IconCalendar, IconClock, IconHome, IconImage, IconUsers } from "../icons";
import { MenuArt, type ArtName } from "../scene/menu-art";
import { Drawer } from "../scene/side-menu";
import { cx } from "../ui";

/**
 * Menu dell'area admin: a gruppi nella colonna a sinistra (computer), barra in basso e menu da sinistra sul telefono.
 * Chi ha il ruolo "Statistiche" vede solo Oggi, Grafiche e la diretta. Le pagine che non si usano
 * più stanno in Archivio.
 */
type Item = { href: string; label: string; text: string; art: ArtName; adminOnly?: boolean };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Partita",
    items: [
      { href: "/admin", label: "Oggi", text: "La prossima e l'ultima partita", art: "sempre" },
      { href: "/admin/partite", label: "Partite", text: "Calendario, risultati, MVP", art: "calendario", adminOnly: true },
      { href: "/admin/grafiche", label: "Grafiche", text: "Post e storie", art: "idee" },
    ],
  },
  {
    title: "Squadra",
    items: [
      { href: "/admin/giocatori", label: "Giocatori", text: "Roster, foto, alias", art: "squadra", adminOnly: true },
      { href: "/admin/staff", label: "Staff", text: "Allenatori e dirigenti", art: "profilo", adminOnly: true },
      { href: "/admin/foto", label: "Foto e video", text: "Caricature, video, scontorni", art: "giocatori", adminOnly: true },
      { href: "/admin/area-squadra", label: "Area squadra", text: "Accessi, allenamenti, paste", art: "area", adminOnly: true },
    ],
  },
  {
    title: "Campionato",
    items: [
      { href: "/admin/stagioni", label: "Stagioni e classifiche", text: "Competizioni e regole", art: "classifica", adminOnly: true },
      { href: "/admin/squadre", label: "Squadre", text: "Avversari, loghi, sigle", art: "calendario", adminOnly: true },
    ],
  },
  {
    title: "Altro",
    items: [
      { href: "/admin/feedback", label: "Feedback", text: "Idee e segnalazioni ricevute", art: "idee", adminOnly: true },
      { href: "/admin/archivio", label: "Archivio", text: "Import e discrepanze", art: "archivio", adminOnly: true },
    ],
  },
];

const LIVE = "/area-squadra/live";
const active = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

function Dot() {
  return <span aria-hidden className="size-2 animate-pulse rounded-full bg-loss motion-reduce:animate-none" />;
}

const visible = (isAdmin: boolean) => GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => isAdmin || !i.adminOnly) })).filter((g) => g.items.length > 0);

/** Computer: colonna a sinistra. */
export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Area admin" className="admin-voci">
      <Link href={LIVE} className="font-bold text-loss">
        <Dot />
        Statistiche live
      </Link>
      {visible(isAdmin).map((g) => (
        <div key={g.title}>
          <p>{g.title}</p>
          {g.items.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(path, n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Telefono: tutte le pagine nel menu che entra da sinistra, lo stesso del sito. */
export function AdminMenu({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items = visible(isAdmin).flatMap((g) => g.items);
  return (
    <Drawer title="Admin">
      {(close) => (
        <ul>
          {items.map((n, i) => (
            <li key={n.href} style={{ ["--i" as string]: i }}>
              <Link href={n.href} onClick={close} className="press" draggable={false} aria-current={active(path, n.href) ? "page" : undefined}>
                <MenuArt name={n.art} />
                <span>
                  <strong>{n.label}</strong>
                  {n.text}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}

/** Telefono: barra in basso con le pagine di tutti i giorni. */
export function AdminBar({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items: { href: string; label: string; icon: ReactNode; adminOnly?: boolean }[] = [
    { href: "/admin", label: "Oggi", icon: <IconHome /> },
    { href: "/admin/partite", label: "Partite", icon: <IconCalendar />, adminOnly: true },
    { href: LIVE, label: "Live", icon: <IconClock /> },
    { href: "/admin/grafiche", label: "Grafiche", icon: <IconImage /> },
    { href: "/admin/giocatori", label: "Giocatori", icon: <IconUsers />, adminOnly: true },
  ];
  return (
    <nav aria-label="Area admin" className="barra pb-safe md:hidden">
      <ul>
        {items
          .filter((i) => isAdmin || !i.adminOnly)
          .map((i) => (
            <li key={i.href}>
              <Link href={i.href} aria-current={active(path, i.href) ? "page" : undefined} className={cx(i.href === LIVE && "!text-loss")}>
                {i.icon}
                {i.label}
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  );
}
