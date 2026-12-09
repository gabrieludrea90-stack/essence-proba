import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, CalendarDays, Archive, ShoppingBasket, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Today", icon: Home },
  { href: "/menu", label: "Menu", icon: CalendarDays },
  { href: "/pantry", label: "Pantry", icon: Archive },
  { href: "/grocery", label: "Grocery", icon: ShoppingBasket },
  { href: "/household", label: "Home", icon: Users },
];

function Mark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-[0_3px_0_hsl(14_70%_40%)]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M6 3h12M7 7h10v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7z" />
          <path d="M10 12h4" />
        </svg>
      </div>
      <span className="font-display text-xl font-extrabold tracking-tight">Pantrywise</span>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const active = (h: string) => (h === "/" ? loc === "/" : loc.startsWith(h));
  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="sticky top-0 hidden h-[100dvh] w-64 shrink-0 flex-col bg-sidebar p-5 text-sidebar-foreground md:flex">
        <Mark />
        <p className="mt-2 text-xs text-sidebar-foreground/60">The shared shelf, sorted.</p>
        <nav className="mt-10 space-y-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              data-testid={`link-nav-${n.label.toLowerCase()}`}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors",
                active(n.href) ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent",
              )}
            >
              <n.icon className="h-[18px] w-[18px]" />
              {n.label === "Home" ? "Household" : n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-sidebar-accent p-4 text-xs leading-relaxed text-sidebar-foreground/70">
          <div className="label-tag mb-1 text-accent">Fridge rule</div>
          First in, first out. Oldest lot goes to the front.
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border/70 bg-background/85 px-4 py-3 backdrop-blur md:hidden">
          <Mark />
        </div>
        <main className="mx-auto max-w-5xl px-4 pb-32 pt-6 md:px-8 md:pb-16 md:pt-10">{children}</main>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-[26px] bg-foreground p-1.5 text-background shadow-2xl md:hidden">
        {NAV.map((n) => {
          const a = active(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              data-testid={`tab-${n.label.toLowerCase()}`}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[10px] font-semibold transition-all",
                a ? "bg-primary text-primary-foreground" : "text-background/65",
              )}
            >
              <n.icon className={cn("h-5 w-5 transition-transform", a && "-translate-y-px scale-110")} />
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
