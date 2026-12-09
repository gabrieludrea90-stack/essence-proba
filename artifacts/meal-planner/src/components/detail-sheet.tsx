// Every detail view uses the library sheets: shadcn Drawer (Vaul) on phones, shadcn Sheet (Radix Dialog) on wider screens.
import { type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Drawer, DrawerContent, DrawerTitle, DrawerFooter } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetTitle, SheetFooter } from "@/components/ui/sheet";

export function DetailSheet({ open, onOpenChange, title, children, hero, footer }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode; hero?: ReactNode; footer?: ReactNode;
}) {
  const mobile = useIsMobile();
  const body = (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      {hero && <div className="overflow-hidden">{hero}</div>}
      <div className={hero ? "px-5 pb-6 pt-4" : "px-5 pb-6 pt-7"}>{children}</div>
    </div>
  );
  if (mobile) return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs>
      <DrawerContent aria-describedby={undefined} className="max-h-[92dvh] overflow-hidden">
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        {body}
        {footer && <DrawerFooter className="border-t border-border bg-background pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent aria-describedby={undefined} className="flex w-full flex-col gap-0 p-0 sm:max-w-[520px]">
        <SheetTitle className="sr-only">{title}</SheetTitle>
        {body}
        {footer && <SheetFooter className="border-t border-border px-5 py-3">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}
