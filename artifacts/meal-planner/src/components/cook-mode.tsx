// Cooking, one step at a time: big text, the amounts that step needs, a timer when the step names minutes,
// the screen kept awake, and at the end "Am terminat" which takes the ingredients out of stock.
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Timer, X, Check, Pause, Play } from "lucide-react";
import type { MealPlanEntry, Recipe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { norm, scaleQuantity, stepMinutes } from "@/lib/kitchen";
import { useKitchen, isSaved, type AnyRecipe } from "@/components/kitchen";
import { cn } from "@/lib/utils";

type T = { id: number; label: string; total: number; left: number; running: boolean };

function beep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch { /* no sound available */ }
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export function CookMode({ recipe, servings, entry, open, onOpenChange }: { recipe: AnyRecipe; servings: number; entry?: MealPlanEntry; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const [step, setStep] = useState(0); // 0 = what to get ready, then the steps
  const [timers, setTimers] = useState<T[]>([]);
  const factor = servings / Math.max(1, recipe.servings);
  const total = recipe.steps.length;
  useEffect(() => { if (open) { setStep(0); } }, [open]);

  // Keep the screen on while cooking (iOS 18.4+ for Home Screen apps; elsewhere where supported).
  useEffect(() => {
    if (!open) return;
    let lock: any = null;
    const get = () => (navigator as any).wakeLock?.request?.("screen").then((l: any) => (lock = l)).catch(() => {});
    get();
    const vis = () => document.visibilityState === "visible" && get();
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); lock?.release?.(); };
  }, [open]);

  useEffect(() => {
    if (!timers.some((t) => t.running)) return;
    const i = setInterval(() => setTimers((ts) => ts.map((t) => {
      if (!t.running) return t;
      const left = t.left - 1;
      if (left === 0) beep();
      return { ...t, left, running: left > -600 };
    })), 1000);
    return () => clearInterval(i);
  }, [timers]);

  const text = step > 0 ? recipe.steps[step - 1] : "";
  const minutes = step > 0 ? stepMinutes(text) : null;
  const used = useMemo(() => step > 0 ? recipe.ingredients.filter((i) => norm(text).includes(norm(i.name).split(" ")[0])) : [], [step, text, recipe]);
  const go = (d: number) => setStep((s) => Math.max(0, Math.min(total, s + d)));
  const touch = useRef<number | null>(null);

  const finish = () => {
    onOpenChange(false);
    if (isSaved(recipe)) k.open({ kind: "cooked", recipe: recipe as Recipe, servings, entry });
  };
  const addTimer = (m: number) => setTimers((ts) => [...ts, { id: Date.now(), label: `Pasul ${step}`, total: m * 60, left: m * 60, running: true }]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined}
          className="fixed inset-0 z-[60] flex flex-col bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1); touch.current = null; }}>
          <Dialog.Title className="sr-only">Gătește: {recipe.title}</Dialog.Title>
          <div className="flex h-14 shrink-0 items-center justify-between px-4">
            <Dialog.Close asChild><button className="grid h-9 w-9 place-items-center rounded-full bg-muted" aria-label="Închide"><X className="h-5 w-5" /></button></Dialog.Close>
            <div className="text-[15px] font-medium text-muted-foreground tabular">{step === 0 ? "Pregătește" : `Pasul ${step} din ${total}`}</div>
            <div className="w-9" />
          </div>
          <div className="flex gap-1 px-4" aria-hidden>
            {Array.from({ length: total + 1 }).map((_, i) => <div key={i} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />)}
          </div>

          {timers.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-4 pt-3 scrollbar-none">
              {timers.map((t) => (
                <div key={t.id} className={cn("flex h-10 shrink-0 items-center gap-2 rounded-full pl-3.5 pr-1.5 text-[15px] font-semibold tabular", t.left <= 0 ? "animate-pulse bg-destructive text-white" : "bg-secondary text-secondary-foreground")}>
                  <Timer className="h-4 w-4" />{t.left <= 0 ? "Gata" : mmss(t.left)}<span className="font-normal opacity-70">{t.label}</span>
                  {t.left > 0 && <button className="grid h-7 w-7 place-items-center rounded-full bg-black/10" onClick={() => setTimers((ts) => ts.map((x) => x.id === t.id ? { ...x, running: !x.running } : x))} aria-label={t.running ? "Pauză" : "Continuă"}>{t.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}</button>}
                  <button className="grid h-7 w-7 place-items-center rounded-full bg-black/10" onClick={() => setTimers((ts) => ts.filter((x) => x.id !== t.id))} aria-label="Oprește cronometrul"><X className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
            {step === 0 ? (
              <>
                <h2 className="text-[28px] font-semibold leading-tight">{recipe.title}</h2>
                <p className="mt-1 text-[16px] text-muted-foreground">{servings} {servings === 1 ? "porție" : "porții"} · {recipe.prepMinutes} min</p>
                <ul className="mt-6 space-y-3">
                  {recipe.ingredients.map((i) => (
                    <li key={i.name} className="flex items-baseline justify-between gap-4 text-[20px]">
                      <span>{i.name}</span><span className="shrink-0 text-muted-foreground tabular">{scaleQuantity(i.quantity, factor)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p className="text-[26px] font-medium leading-snug">{text}</p>
                {used.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {used.map((i) => <span key={i.name} className="rounded-full bg-muted px-3.5 py-1.5 text-[16px]">{i.name} <span className="text-muted-foreground">{scaleQuantity(i.quantity, factor)}</span></span>)}
                  </div>
                )}
                {minutes && (
                  <Button variant="secondary" size="lg" className="mt-6" onClick={() => addTimer(minutes)}><Timer />Pornește {minutes} min</Button>
                )}
                {step === total && recipe.babyNote && <p className="mt-6 rounded-2xl bg-[hsl(var(--warn)/0.12)] px-4 py-3 text-[17px]"><b>Pentru Iosif.</b> {recipe.babyNote}</p>}
              </>
            )}
          </div>

          <div className="flex shrink-0 gap-3 px-4 pb-4 pt-2">
            <Button variant="outline" size="lg" className="h-14 w-14 shrink-0 rounded-2xl p-0" onClick={() => go(-1)} disabled={step === 0} aria-label="Pasul anterior"><ChevronLeft className="!size-6" /></Button>
            {step < total
              ? <Button size="lg" className="h-14 flex-1 rounded-2xl text-[17px]" onClick={() => go(1)}>{step === 0 ? "Începe" : "Următorul"}<ChevronRight className="!size-5" /></Button>
              : <Button size="lg" className="h-14 flex-1 rounded-2xl text-[17px]" onClick={finish}><Check className="!size-5" />Am terminat</Button>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
