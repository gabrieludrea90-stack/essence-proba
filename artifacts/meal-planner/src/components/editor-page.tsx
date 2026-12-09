// Editing happens on an ordinary page, so Safari handles the keyboard itself: X to leave, the tick to save.
// The tick turns green only once there is something to save. Leaving with changes asks first (shadcn AlertDialog, i.e. Radix).
import { useEffect, useState, type ReactNode } from "react";
import { Check, Loader2, X } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { NavButton } from "@/components/page";
import { useGoBack } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function EditorPage({ title, parent, onSave, canSave = true, saving, dirty, children }: {
  title: string; parent: string; onSave?: () => void | Promise<unknown>; canSave?: boolean; saving?: boolean; dirty?: boolean; children: ReactNode;
}) {
  const back = useGoBack(parent);
  const [ask, setAsk] = useState(false);
  useEffect(() => { document.body.dataset.editor = "1"; return () => { delete document.body.dataset.editor; }; }, []);
  return (
    <div className="fade-in">
      <div className="sticky top-0 z-30 -mx-4 bg-background px-4 pt-[env(safe-area-inset-top)] sm:-mx-6 sm:px-6">
        <div className="relative flex h-[52px] items-center justify-between">
          <NavButton label="Închide" onClick={() => (dirty ? setAsk(true) : back())}><X /></NavButton>
          <h1 className="pointer-events-none absolute left-1/2 max-w-[60%] -translate-x-1/2 truncate font-sans text-[17px] font-semibold tracking-normal">{title}</h1>
          {onSave ? (
            <button type="button" aria-label="Salvează" onClick={() => onSave()} disabled={!canSave || !dirty || saving}
              className={cn("-mx-1.5 grid h-11 w-11 place-items-center rounded-full text-primary transition-colors active:bg-muted disabled:text-muted-foreground/50")}>
              {saving ? <Loader2 className="h-[22px] w-[22px] animate-spin" /> : <Check className="h-[24px] w-[24px]" strokeWidth={2.6} />}
            </button>
          ) : <span className="w-9" />}
        </div>
      </div>
      <div className="space-y-5 pb-10 pt-5">{children}</div>
      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent className="max-w-[320px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-sans text-[17px] tracking-normal">Renunți la modificări?</AlertDialogTitle>
            <AlertDialogDescription>Ce ai schimbat aici nu se salvează.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-11 rounded-xl">Continuă editarea</AlertDialogCancel>
            <AlertDialogAction className="h-11 rounded-xl bg-destructive text-destructive-foreground" onClick={() => back()}>Renunță la ele</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
