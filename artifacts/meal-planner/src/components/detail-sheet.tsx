// Every sheet in the app: Vaul drawer on phones (pull down to close), Radix side sheet on wide screens.
// Small sheets close by pulling down or tapping outside, so they carry no button; tall ones (a recipe, a long list) keep a small X.
// Anything with typing is not a sheet but a page (EditorPage), where Safari handles the keyboard.
import { type ReactNode } from "react";
import { X } from "lucide-react";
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

export function DetailSheet({ open, onOpenChange, title, children, hero, footer, hideTitle, tall, leading }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode;
  hero?: ReactNode; footer?: ReactNode; hideTitle?: boolean; tall?: boolean; leading?: ReactNode;
}) {
  const mobile = useIsMobile() ?? true;
  const closable = tall || !!hero || !mobile;
  const header = hero ? (
    <div className="absolute right-3 top-3 z-10"><CloseButton onHero mobile={mobile} /></div>
  ) : (
    <div className="relative flex h-14 shrink-0 items-center justify-between gap-2 px-4">
      <div className="flex min-w-[30px] items-center">{leading}</div>
      <div className={cn("absolute left-1/2 max-w-[70%] -translate-x-1/2 truncate text-[17px] font-semibold", hideTitle && "sr-only")}>{title}</div>
      <div className="flex min-w-[30px] justify-end">{closable && <CloseButton mobile={mobile} />}</div>
    </div>
  );
  const body = (
    <>
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {hero}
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

