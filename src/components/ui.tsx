/** Primitive UI condivise: card, badge, titoli, stati vuoti, statistiche. */
import Link from "next/link";
import type { ReactNode } from "react";
import { Ball } from "./scene/ball";
import { Icona, type IconaName } from "./scene/icona";
import { Roll } from "./scene/roll";
import { IconAlert, IconChevronRight, IconInfo } from "./icons";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function Card({ children, className, as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={cx("card", className)}>{children}</Tag>;
}

export function SectionTitle({ children, action, eyebrow, icon }: { children: ReactNode; action?: ReactNode; eyebrow?: string; icon?: IconaName }) {
  return (
    <div className={cx("titolo", icon && "titolo-icona")}>
      {icon && <Icona name={icon} size={64} />}
      <h2 className="display">
        <span>{children}</span>
      </h2>
      {eyebrow && <p>{eyebrow}</p>}
      {action}
    </div>
  );
}

export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="tocco inline-flex items-center gap-0.5 text-sm font-semibold text-primary hover:underline">
      {children}
      <IconChevronRight size={16} />
    </Link>
  );
}

type BadgeTone = "neutral" | "primary" | "win" | "loss" | "warning" | "secondary";
const tones: Record<BadgeTone, string> = {
  neutral: "text-muted",
  primary: "text-primary",
  secondary: "text-secondary",
  win: "text-win",
  loss: "text-loss",
  warning: "text-warning",
};
export function Badge({ children, tone = "neutral", className, title }: { children: ReactNode; tone?: BadgeTone; className?: string; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 text-[0.9375rem] font-bold", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Stato vuoto: alto abbastanza da non far saltare la pagina, con eventuali pulsanti. */
export function EmptyState({ title, children, icon, actions }: { title: string; children?: ReactNode; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      {icon ? <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">{icon}</div> : <Ball size={52} className="palla-vuoto" />}
      <h2 className="display text-3xl leading-none">{title}</h2>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

/** Pulsante-link: pieno (principale) o con il bordo. */
export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "outline" }) {
  return (
    <Link
      href={href}
      className={cx(
        "press inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
        variant === "primary" ? "bg-primary text-primary-ink hover:opacity-90" : "border border-border hover:border-primary/60 hover:text-primary",
      )}
    >
      {children}
    </Link>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warning" }) {
  return (
    <div
      className={cx(
        "flex items-start gap-2.5 border-l-4 py-1 pl-3.5 text-[0.9375rem]",
        tone === "warning" ? "border-warning text-warning" : "border-secondary text-text/90",
      )}
    >
      <span className="mt-0.5 shrink-0">{tone === "warning" ? <IconAlert size={16} /> : <IconInfo size={16} className="text-secondary" />}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function StatCard({ label, value, hint, accent, className }: { label: string; value: ReactNode; hint?: ReactNode; accent?: "primary" | "secondary" | "accent"; className?: string }) {
  const color = accent === "secondary" ? "text-secondary" : accent === "accent" ? "text-accent" : accent === "primary" ? "text-accent" : "text-text";
  return (
    <div className={cx("cifra", className)}>
      <p className={cx("display", color)}>{typeof value === "string" || typeof value === "number" ? <Roll text={value} /> : value}</p>
      <p>{label}</p>
      {hint && <p>{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, children, icon }: { title: ReactNode; children?: ReactNode; icon?: IconaName }) {
  return (
    <header className="testa-pagina">
      <h1 className="display murale">{title}</h1>
      {children && <div>{children}</div>}
      {icon && <Icona name={icon} size={92} />}
    </header>
  );
}
