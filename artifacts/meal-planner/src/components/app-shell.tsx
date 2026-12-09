import { type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Sun, CalendarDays, BookOpen, Archive, ShoppingBasket, Leaf } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: typeof Sun }[] = [
  { href: "/", label: "Azi", icon: Sun },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/retete", label: "Rețete", icon: BookOpen },
  { href: "/alimente", label: "Alimente", icon: Archive },
  { href: "/lista", label: "Listă", icon: ShoppingBasket },
];

function isActive(loc: string, href: string) {
  return href === "/" ? loc === "/" : loc === href || loc.startsWith(href + "/");
}

export function LangToggle() {
  const { lang, setLang } = useI18n();
  return (
    <div className="flex rounded-full border border-border bg-card p-0.5 text-xs font-semibold" role="group" aria-label="Language">
      {(["en", "ro"] as const).map((l) => (
        <button key={l} onClick={() => l !== lang && setLang(l)} data-testid={`button-lang-${l}`}
          className={cn("rounded-full px-2.5 py-1 uppercase tracking-wide transition-colors",
            lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const { t, settings } = useI18n();
  return (
    <div className="min-h-[100dvh] lg:flex">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-[100dvh] w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground lg:flex">
        <Link href="/" className="mb-8 flex items-center gap-2.5 px-2" data-testid="link-logo">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><Leaf className="h-5 w-5" /></span>
          <span className="font-display text-xl font-semibold">Mâncare</span>
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const a = isActive(loc, href);
            return (
              <Link key={href} href={href} data-testid={`link-nav-${href.replace("/", "") || "today"}`}
                className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors",
                  a ? "bg-sidebar-accent text-sidebar-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground")}>
                <Icon className={cn("h-[18px] w-[18px]", a && "text-sidebar-primary")} /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-2xl bg-sidebar-accent/70 p-4 text-sm">
          <div className="label-tag text-sidebar-foreground/60">{t("settings.name")}</div>
          <div className="mt-1 font-display text-lg leading-tight">{settings?.householdName ?? "—"}</div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <div className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2 lg:hidden" data-testid="link-logo-mobile">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Leaf className="h-4 w-4" /></span>
              <span className="font-display text-lg font-semibold">Mâncare</span>
            </Link>
            <span className="hidden truncate text-sm text-muted-foreground lg:block">{settings?.householdName}</span>
          </div>
        </div>
        <main className="pb-nav mx-auto max-w-5xl px-4 pt-4 sm:px-6">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const a = isActive(loc, href);
            return (
              <Link key={href} href={href} data-testid={`link-tab-${href.replace("/", "") || "today"}`}
                className={cn("flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold transition-colors",
                  a ? "text-primary" : "text-muted-foreground")}>
                <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-colors", a && "bg-secondary")}>
                  <Icon className="h-[19px] w-[19px]" strokeWidth={a ? 2.3 : 1.9} />
                </span>
                <span className="max-w-full truncate px-1">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
