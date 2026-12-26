"use client";

import { useEffect, useState } from "react";
import { Icona } from "@/components/scene/icona";
import { blocked, buy, collect, courtOf, price, shopLimit, shopRate, shopReady, skillsOf, wear, type Buy } from "@/game/tiro/career";
import { CONFIG, COURT, ITEMS, PLACES, SKILLS, byId, type ItemKind } from "@/game/tiro/config";
import { writeSave } from "@/game/tiro/save";
import { useSave, useTiro } from "./context";
import { useNow } from "./menu";
import { Paste, Photo, Pips, Sheet, lockedAway, num } from "./parts";

/** Il pulsante con il prezzo. Se mancano paste dice quante. */
function BuyButton({ what, label = "Compra", text }: { what: Buy; label?: string; /** cosa succede toccandolo, se il prezzo da solo confonde */ text?: string }) {
  const save = useSave();
  const { game } = useTiro();
  const cost = price(save, what);
  if (cost === null) return <span className="tiro-fatto">Al massimo</span>;
  const why = blocked(save, what);
  if (why) return <span className="tiro-fatto">{why}</span>;
  const short = cost - save.paste;
  return (
    <button
      type="button"
      className="tiro-compra press"
      aria-disabled={short > 0}
      aria-label={short > 0 ? `${label}, ${num(cost)} paste: ne mancano ${num(short)}` : `${label}, ${num(cost)} paste`}
      onClick={() => {
        if (short > 0) return;
        game.sound.wake();
        game.sound.coin();
        writeSave((s) => buy(s, what, Date.now()));
      }}
    >
      <Paste n={cost} size={20} />
      {short > 0 && <small>Mancano {num(short)}</small>}
      {short <= 0 && text && <small>{text}</small>}
    </button>
  );
}

export function Players({ onPick, first = false }: { onPick(slug: string): void; first?: boolean }) {
  const { players, player, go } = useTiro();
  const save = useSave();
  const [seen, setSeen] = useState<string | null>(player?.slug ?? null);
  const p = players.find((x) => x.slug === seen) ?? null;
  const locked = p ? lockedAway(p) : false;
  const skills = skillsOf(save, p?.slug ?? null);
  return (
    <Sheet title={first ? "Con chi giochi?" : "Giocatori"} back={first ? null : "menu"} tall>
      <ul className="tiro-rosa">
        {players.map((x) => (
          <li key={x.slug}>
            <button type="button" aria-pressed={x.slug === seen} data-chiuso={lockedAway(x) ? "" : undefined} onClick={() => setSeen(x.slug)}>
              <Photo player={x} />
              <b className="display">{x.name}</b>
              <i className="display">{x.number}</i>
            </button>
          </li>
        ))}
      </ul>
      <div className="tiro-scheda" aria-live="polite">
        {!p ? (
          <p>Tocca un giocatore: ognuno ha le sue doti, quelle vere.</p>
        ) : locked ? (
          <p className="tiro-chiuso">
            <Icona name="lucchetto" size={44} />
            <span>{p.name} è lontano. Per averlo in campo, vinci la sua Odissea nella pagina Squadra.</span>
          </p>
        ) : (
          <>
            <dl>
              {SKILLS.map((k) => (
                <div key={k.id}>
                  <dt>{k.nome}</dt>
                  <dd>
                    <Pips n={p.talent[k.id]} of={5} label={k.nome} />
                    {skills[k.id] > 0 && <small>+{skills[k.id]}</small>}
                  </dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              className="bottone"
              onClick={() => {
                onPick(p.slug);
                go("menu");
              }}
            >
              Scendi in campo con {p.name}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

export function Courts() {
  const save = useSave();
  return (
    <Sheet title="Campetti">
      <ul className="tiro-voci">
        {PLACES.map((p) => {
          const open = save.aperti.includes(p.id);
          return (
            <li key={p.id} data-scelto={p.id === save.campetto ? "" : undefined}>
              <div>
                <b className="display">{p.nome}</b>
                <p>{p.testo}</p>
                <p className="tiro-variante">
                  <strong>{p.variante.nome}.</strong> {p.variante.testo}.{p.moltiplica > 1 && <span className="whitespace-nowrap"> Paste ×{num(p.moltiplica)}</span>}
                </p>
              </div>
              {!open ? (
                <BuyButton what={{ kind: "campetto", id: p.id }} label={`Apri ${p.nome}`} />
              ) : p.id === save.campetto ? (
                <span className="tiro-fatto">Sei qui</span>
              ) : (
                <button type="button" className="tasto-piccolo press" onClick={() => writeSave((s) => ({ ...s, campetto: p.id }))}>
                  Vai
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function Upgrades() {
  const save = useSave();
  const { player, game } = useTiro();
  const [tab, setTab] = useState<"campetto" | "giocatore">("campetto");
  const court = courtOf(save);
  const skills = skillsOf(save, save.giocatore);
  useEffect(() => game.view(tab === "campetto" ? "campetto" : "mostra"), [game, tab]);
  return (
    <Sheet title="Migliora">
      <div className="linguette" role="group" aria-label="Cosa migliorare">
        <button type="button" aria-pressed={tab === "campetto"} onClick={() => setTab("campetto")}>
          {byId(PLACES, save.campetto).nome}
        </button>
        <button type="button" aria-pressed={tab === "giocatore"} onClick={() => setTab("giocatore")}>
          {player?.name ?? "Giocatore"}
        </button>
      </div>
      <ul className="tiro-voci">
        {tab === "campetto"
          ? COURT.map((c) => (
              <li key={c.id}>
                <div>
                  <b className="display">{c.nome}</b>
                  <p>
                    {c.livelli[court[c.id]]}
                    {court[c.id] < c.prezzi.length && <span className="tiro-poi"> → {c.livelli[court[c.id] + 1]}</span>}
                  </p>
                  <p className="tiro-variante">{c.effetto}</p>
                </div>
                <BuyButton what={{ kind: "parte", id: c.id }} label={c.nome} />
              </li>
            ))
          : SKILLS.map((k) => (
              <li key={k.id}>
                <div>
                  <b className="display">{k.nome}</b>
                  <Pips n={skills[k.id]} of={CONFIG.abilitaLivelli} label={k.nome} />
                  <p className="tiro-variante">
                    {k.testo}
                    {k.id === "raggio" && skills.raggio < CONFIG.metaCampoDaRaggio ? `. Al livello ${CONFIG.metaCampoDaRaggio} si tira anche da metà campo` : ""}
                  </p>
                </div>
                <BuyButton what={{ kind: "abilita", id: k.id }} label={k.nome} />
              </li>
            ))}
      </ul>
    </Sheet>
  );
}

const KINDS: { id: ItemKind; name: string }[] = [
  { id: "pallone", name: "Palloni" },
  { id: "testa", name: "In testa" },
  { id: "scarpe", name: "Scarpe" },
  { id: "divisa", name: "Maglie" },
  { id: "esultanza", name: "Esultanze" },
];
const perks = (i: (typeof ITEMS)[number]) =>
  [i.paste && `Paste +${Math.round(i.paste * 100)}%`, i.ricarica && "Ricarica più svelta", i.fuoco && "Il fuoco dura di più"].filter(Boolean).join(", ");

export function Wardrobe() {
  const save = useSave();
  const { game } = useTiro();
  const [kind, setKind] = useState<ItemKind>("pallone");
  // le scarpe si guardano da vicino: se no il foglio le copre
  useEffect(() => game.view(kind === "scarpe" ? "scarpe" : "mostra"), [game, kind]);
  return (
    <Sheet title="Spogliatoio">
      <div className="linguette" data-fitta role="group" aria-label="Cosa cambiare">
        {KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
            {k.name}
          </button>
        ))}
      </div>
      <ul className="tiro-voci">
        {ITEMS.filter((i) => i.tipo === kind).map((i) => {
          const have = save.oggetti.includes(i.id);
          const on = save.indossa[i.tipo] === i.id;
          return (
            <li key={i.id} data-scelto={on ? "" : undefined}>
              {i.colori && i.colori.length > 1 && <span className="tiro-colori" style={{ background: `linear-gradient(135deg, ${i.colori[0]} 62%, ${i.colori[1]} 63%)` }} aria-hidden />}
              <div>
                <b className="display">{i.nome}</b>
                {perks(i) && <p className="tiro-variante">{perks(i)}</p>}
              </div>
              {i.tipo === "esultanza" && (
                <button type="button" className="tasto-piccolo press" onClick={() => game.celebrate(i.id)}>
                  Prova
                </button>
              )}
              {!have ? (
                <BuyButton what={{ kind: "oggetto", id: i.id }} label={i.nome} />
              ) : on ? (
                <span className="tiro-fatto">In uso</span>
              ) : (
                <button type="button" className="tasto-piccolo press" onClick={() => writeSave((s) => wear(s, i.id))}>
                  Usa
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function Shop() {
  const save = useSave();
  const { game } = useTiro();
  const now = useNow(1000);
  const ready = shopReady(save, now);
  const rate = shopRate(save);
  return (
    <Sheet title="Negozio">
      <div className="tiro-cassa">
        <div>
          <Paste n={ready} size={34} />
          <p>{rate ? `${num(rate)} paste all'ora, fino a ${num(shopLimit(save))} se non passi a ritirarle` : "Metti in vendita qualcosa con il ponte degli Sgreeners: ti fa guadagnare paste anche mentre non giochi."}</p>
        </div>
        <button
          type="button"
          className="bottone bottone-corto"
          disabled={!ready}
          onClick={() => {
            game.sound.wake();
            game.sound.coin();
            writeSave((s) => collect(s, Date.now()));
          }}
        >
          Incassa
        </button>
      </div>
      <ul className="tiro-voci">
        {CONFIG.negozio.articoli.map((a) => {
          const n = save.negozio.livelli[a.id] ?? 0;
          return (
            <li key={a.id}>
              <div>
                <b className="display">{a.nome}</b>
                <p>{a.testo}</p>
                <Pips n={n} of={CONFIG.negozio.livelli} label={a.nome} />
                <p className="tiro-variante">
                  {n ? `Rende ${num(a.ora * n)} paste all'ora` : `Renderà ${num(a.ora)} paste all'ora`}
                  {n > 0 && n < CONFIG.negozio.livelli && <span className="tiro-poi"> → {num(a.ora * (n + 1))}</span>}
                </p>
              </div>
              <BuyButton what={{ kind: "negozio", id: a.id }} label={n ? `Più ${a.nome.toLowerCase()}` : `Metti in vendita: ${a.nome}`} text={n ? "Vendine di più" : "Metti in vendita"} />
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
