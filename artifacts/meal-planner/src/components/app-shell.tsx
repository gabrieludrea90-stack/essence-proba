import { type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Sun, CalendarDays, BookOpen, Refrigerator, ShoppingBasket, Leaf, Users } from "lucide-react";
import { useListGroceryItems } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { useTrackHistory } from "@/lib/nav";

const NAV: { href: string; label: string; icon: typeof Sun }[] = [
  { href: "/", label: "Azi", icon: Sun },
  { href: "/plan", label: "Plan", icon: CalendarDays },
  { href: "/retete", label: "Rețete", icon: BookOpen },
  { href: "/alimente", label: "Alimente", icon: Refrigerator },
  { href: "/lista", label: "Listă", icon: ShoppingBasket },
];

const isActive = (loc: string, href: string) => (href === "/" ? loc === "/" : loc === href || loc.startsWith(href + "/"));

export function AppShell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  useTrackHistory();
  const { data: list } = useListGroceryItems();
  const toBuy = (list ?? []).filter((g) => !g.checked).length;
  return (
    <div className="min-h-[100dvh] lg:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-border bg-card px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Leaf className="h-4 w-4" /></span>
          <span className="font-display text-xl font-semibold">Mâncare</span>
        </Link>
        <nav className="flex flex-col gap-0.5">
          {[...NAV, { href: "/familie", label: "Familie", icon: Users }].map(({ href, label, icon: Icon }) => {
            const a = isActive(loc, href);
            return (
              <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition-colors",
                a ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                <Icon className="h-[18px] w-[18px]" />{label}
                {href === "/lista" && toBuy > 0 && <span className="ml-auto text-[13px] tabular text-muted-foreground">{toBuy}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="pb-nav mx-auto w-full max-w-3xl px-4 sm:px-6 lg:pt-4">{children}</main>

      <nav className="hairline-t fixed inset-x-0 bottom-0 z-40 bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Secțiuni">
        <div className="mx-auto grid h-[52px] max-w-lg grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const a = isActive(loc, href);
            return (
              <Link key={href} href={href} aria-current={a ? "page" : undefined} onClick={(e) => { if (loc === href) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); } }}
                className={cn("relative flex flex-col items-center justify-center gap-[3px] text-[10.5px] font-medium", a ? "text-primary" : "text-muted-foreground")}>
                <span className="relative">
                  <Icon className="h-[23px] w-[23px]" strokeWidth={a ? 2.2 : 1.8} />
                  {href === "/lista" && toBuy > 0 && (
                    <span className="absolute -right-2.5 -top-1 min-w-[17px] rounded-full bg-destructive px-1 text-center text-[11px] font-semibold leading-[17px] text-white tabular">{toBuy}</span>
                  )}
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
