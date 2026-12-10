// Every sheet in the app: Vaul drawer on phones (pull down to close), Radix side sheet on wide screens.
// Small sheets close by pulling down or tapping outside, so they carry no button; tall ones (a recipe, a long list) keep a small X.
// Anything with typing is not a sheet but a page (EditorPage), where Safari handles the keyboard.
import { useRef, useState, type ReactNode } from "react";
import { Check, Ellipsis, Loader2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerTitle, DrawerClose } from "@/components/ui/drawer";
import { Sheet as SideSheet, SheetContent, SheetTitle, SheetClose } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function CloseButton({ onHero, mobile }: { onHero?: boolean; mobile: boolean }) {
  const btn = (
    <button type="button" aria-label="Închide"
      className={cn("grid h-[30px] w-[30px] place-items-center rounded-full",
        onHero ? "bg-black/35 text-white" : "bg-muted text-muted-foreground")}>
      <X className="h-4 w-4" strokeWidth={2.4} />
    </button>
  );
  return mobile ? <DrawerClose asChild>{btn}</DrawerClose> : <SheetClose asChild>{btn}</SheetClose>;
}

export type MenuItem = { label: string; icon: ReactNode; onSelect: () => void; destructive?: boolean };

/** The sheet's More menu (⋯), on the trailing side: secondary actions; the destructive one last, in red, after a separator. */
function MoreMenu({ items, onHero }: { items: MenuItem[]; onHero?: boolean }) {
  const normal = items.filter((i) => !i.destructive), bad = items.filter((i) => i.destructive);
  const item = (i: MenuItem) => (
    <DropdownMenuItem key={i.label} onSelect={i.onSelect}
      className={cn("h-12 gap-3 rounded-xl px-3 text-[16px] [&_svg]:h-5 [&_svg]:w-5", i.destructive ? "text-destructive focus:text-destructive [&_svg]:text-destructive" : "[&_svg]:text-primary")}>
      {i.icon}{i.label}
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Acțiuni"
          className={cn("grid h-[30px] w-[30px] place-items-center rounded-full", onHero ? "bg-black/35 text-white" : "bg-muted text-muted-foreground")}>
          <Ellipsis className="h-4 w-4" strokeWidth={2.4} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-64 rounded-2xl p-1.5">
        {normal.map(item)}
        {bad.length > 0 && normal.length > 0 && <DropdownMenuSeparator />}
        {bad.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Header layout, as in Apple's sheets (Cancel/Close on the leading edge) and Material's app bars (close icon leading, overflow at the far end):
// X on the left, title in the middle, ⋯ on the right.
export type Confirm = { label: string; onClick: () => void; disabled?: boolean; busy?: boolean };

/** A form sheet's confirm button (iOS: Cancel/X leading, Done/✓ trailing): same size as the X, filled when it can be used. */
function ConfirmButton({ c }: { c: Confirm }) {
  return (
    <button type="button" aria-label={c.label} onClick={c.onClick} disabled={c.disabled || c.busy}
      className="grid h-[30px] w-[30px] place-items-center rounded-full bg-primary text-primary-foreground transition-colors disabled:bg-muted disabled:text-muted-foreground">
      {c.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" strokeWidth={2.6} />}
    </button>
  );
}

export function DetailSheet({ open, onOpenChange, title, children, hero, footer, hideTitle, tall, menu, confirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode;
  hero?: ReactNode; footer?: ReactNode; hideTitle?: boolean; tall?: boolean; menu?: MenuItem[]; confirm?: Confirm;
}) {
  const mobile = useIsMobile() ?? true;
  const closable = tall || !!hero || !mobile || !!confirm;
  // With a picture on top: once it scrolls away, a solid bar with the title takes its place (like the app's pages),
  // so the grabber and the X never sit on top of text.
  const heroRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const onScroll = hero ? (e: React.UIEvent<HTMLDivElement>) => {
    const h = heroRef.current?.offsetHeight ?? 0;
    const c = e.currentTarget.scrollTop > h - 56;
    if (c !== compact) setCompact(c);
  } : undefined;
  const header = hero ? (
    <div className={cn("absolute inset-x-0 top-0 z-10 flex h-14 items-center justify-between px-3 transition-colors duration-200", compact && "hairline-b bg-background")}>
      <CloseButton onHero={!compact} mobile={mobile} />
      <div className={cn("absolute left-1/2 max-w-[66%] -translate-x-1/2 truncate text-[17px] font-semibold transition-opacity duration-200", compact ? "opacity-100" : "opacity-0")} aria-hidden={!compact}>{title}</div>
      {menu?.length ? <MoreMenu items={menu} onHero={!compact} /> : <span />}
    </div>
  ) : (
    <div className="relative flex h-14 shrink-0 items-center justify-between gap-2 px-4">
      <div className="flex min-w-[30px] items-center">{closable && <CloseButton mobile={mobile} />}</div>
      <div className={cn("absolute left-1/2 max-w-[70%] -translate-x-1/2 truncate text-[17px] font-semibold", hideTitle && "sr-only")}>{title}</div>
      <div className="flex min-w-[30px] justify-end">{confirm ? <ConfirmButton c={confirm} /> : menu?.length ? <MoreMenu items={menu} /> : null}</div>
    </div>
  );
  const body = (
    <>
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={onScroll}>
        {hero && <div ref={heroRef}>{hero}</div>}
        <div className="px-4 pb-6 pt-1">{children}</div>
      </div>
      {footer && <div className="hairline-t shrink-0 bg-background px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </>
  );
  if (mobile) return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent aria-describedby={undefined} className={cn("flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[20px]", tall && "h-[92dvh]")}>
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        {body}
      </DrawerContent>
    </Drawer>
  );
  return (
    <SideSheet open={open} onOpenChange={onOpenChange}>
      <SheetContent aria-describedby={undefined} className="flex w-full flex-col gap-0 p-0 sm:max-w-[480px] [&>button:last-child]:hidden">
        <SheetTitle className="sr-only">{title}</SheetTitle>
        {body}
      </SheetContent>
    </SideSheet>
  );
}

/** A labelled field inside a sheet. */
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[13px] font-medium text-muted-foreground">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-[13px] text-muted-foreground">{hint}</span>}
    </label>
  );
}

