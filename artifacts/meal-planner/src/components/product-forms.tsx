// Product sheets: create or edit a product, add what was bought (a lot), use some of it.
import { useEffect, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  type PantryProduct, type InventoryLot,
  useCreatePantryProduct, useUpdatePantryProduct, useAddProductLot, useUpdateInventoryLot,
} from "@workspace/api-client-react";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useKitchen } from "@/components/kitchen";
import { CATEGORY, CATEGORY_ORDER, LOCATION, amount, unit as unitWord } from "@/lib/ro";
import { guessCategory, isoDay } from "@/lib/kitchen";
import { cn } from "@/lib/utils";

const UNITS = ["buc", "g", "kg", "ml", "l", "pachet", "borcan"];
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const DEFAULT_DAYS: Record<string, number> = { produce: 7, dairy_eggs: 10, meat_fish: 3, grains_pasta: 180, pantry_staples: 365, frozen: 90, snacks_drinks: 120, baby_food: 30, condiments_spices: 365, leftovers: 3 };
const DEFAULT_LOC: Record<string, string> = { produce: "fridge_crisper", dairy_eggs: "fridge_middle", meat_fish: "fridge_middle", frozen: "freezer", leftovers: "fridge_top" };

export function NativeSelect({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn("h-12 w-full appearance-none rounded-xl bg-card px-4 pr-10 text-base ring-1 ring-inset ring-[hsl(var(--input))] focus:outline-none focus:ring-2 focus:ring-primary", className)} {...rest}>{children}</select>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m7 10 5 5 5-5" /></svg>
    </div>
  );
}
const num = (s: string) => Number(s.replace(",", "."));

export function ProductSheet({ open, onOpenChange, product, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; product?: PantryProduct | null; onCreated?: (id: number) => void }) {
  const k = useKitchen();
  const create = useCreatePantryProduct();
  const update = useUpdatePantryProduct();
  const blank = { name: "", category: "produce", storageLocation: "fridge_crisper", unit: "buc", quantity: "1", expiresAt: inDays(7), minStockThreshold: "1", estimatedUnitPrice: "", babySafeMinMonths: "", allergens: "", notes: "" };
  const [f, setF] = useState(blank);
  const [touchedCat, setTouchedCat] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTouchedCat(!!product);
    setF(product ? {
      name: product.name, category: product.category, storageLocation: product.storageLocation, unit: unitWord(product.unit), quantity: "", expiresAt: "",
      minStockThreshold: String(product.minStockThreshold), estimatedUnitPrice: product.estimatedUnitPrice ? String(product.estimatedUnitPrice) : "",
      babySafeMinMonths: product.babySafeMinMonths != null ? String(product.babySafeMinMonths) : "", allergens: product.allergens.join(", "), notes: product.notes ?? "",
    } : blank);
  }, [open, product]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (key: keyof typeof f, v: string) => setF((x) => {
    const n = { ...x, [key]: v };
    if (key === "name" && !touchedCat && !product) { const c = guessCategory(v); n.category = c; n.storageLocation = DEFAULT_LOC[c] ?? "pantry_shelf"; n.expiresAt = inDays(DEFAULT_DAYS[c] ?? 7); }
    if (key === "category" && !product) { n.storageLocation = DEFAULT_LOC[v] ?? "pantry_shelf"; n.expiresAt = inDays(DEFAULT_DAYS[v] ?? 7); }
    return n;
  });
  const common = {
    name: f.name.trim(), category: f.category as "produce", storageLocation: f.storageLocation as "pantry_shelf", unit: f.unit,
    minStockThreshold: num(f.minStockThreshold) || 0, estimatedUnitPrice: num(f.estimatedUnitPrice) || 0,
    babySafeMinMonths: f.babySafeMinMonths ? Number(f.babySafeMinMonths) : null, allergens: f.allergens.split(",").map((s) => s.trim()).filter(Boolean), notes: f.notes.trim() || null,
  };
  const save = async () => {
    if (product) { await update.mutateAsync({ id: product.id, data: common }); k.refresh(); onOpenChange(false); toast("Salvat"); return; }
    const p = await create.mutateAsync({ data: { ...common, initialLot: num(f.quantity) > 0 ? { quantity: num(f.quantity), purchasedAt: isoDay(), expiresAt: f.expiresAt || inDays(7) } : undefined } });
    k.refresh(); onOpenChange(false); toast(`În Alimente: ${p.name}`); onCreated?.(p.id);
  };
  const pending = create.isPending || update.isPending;
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={product ? "Editează" : "Aliment nou"} tall
      left={<button className="text-[17px] text-primary" onClick={() => onOpenChange(false)}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary disabled:opacity-40" onClick={save} disabled={!f.name.trim() || pending}>{pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Salvează"}</button>}>
      <div className="space-y-5 pt-2">
        <Field label="Nume"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="ex. iaurt grecesc" autoCapitalize="sentences" autoFocus={!product} /></Field>
        {!product && (
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <Field label="Cât aveți"><Input inputMode="decimal" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} /></Field>
            <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => set("unit", e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>
          </div>
        )}
        {!product && <Field label="Expiră"><Input type="date" value={f.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} className="appearance-none" /></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Raion"><NativeSelect value={f.category} onChange={(e) => { setTouchedCat(true); set("category", e.target.value); }}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}</NativeSelect></Field>
          <Field label="Unde stă"><NativeSelect value={f.storageLocation} onChange={(e) => set("storageLocation", e.target.value)}>{Object.entries(LOCATION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</NativeSelect></Field>
        </div>
        {product && <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => set("unit", e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pe terminate sub"><Input inputMode="decimal" value={f.minStockThreshold} onChange={(e) => set("minStockThreshold", e.target.value)} /></Field>
          <Field label={`Preț pe ${f.unit}`}><Input inputMode="decimal" value={f.estimatedUnitPrice} onChange={(e) => set("estimatedUnitPrice", e.target.value)} placeholder="lei" /></Field>
        </div>
        <Field label="Pentru Iosif, de la (luni)"><Input inputMode="numeric" value={f.babySafeMinMonths} onChange={(e) => set("babySafeMinMonths", e.target.value.replace(/\D/g, ""))} placeholder="gol dacă nu e pentru el" /></Field>
        <Field label="Alergeni"><Input value={f.allergens} onChange={(e) => set("allergens", e.target.value)} placeholder="ex. lapte, ou" /></Field>
        <Field label="Notă"><Textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      </div>
    </DetailSheet>
  );
}

/** What was just bought of a product already in the list. */
export function AddLotSheet({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product: PantryProduct }) {
  const k = useKitchen();
  const add = useAddProductLot();
  const [f, setF] = useState({ quantity: "1", expiresAt: inDays(7), price: "", store: "" });
  useEffect(() => { if (open) setF({ quantity: String(product.lots[0]?.initialQuantity ?? 1), expiresAt: inDays(DEFAULT_DAYS[product.category] ?? 7), price: "", store: "" }); }, [open, product]);
  const save = async () => {
    await add.mutateAsync({ id: product.id, data: { quantity: num(f.quantity) || 1, purchasedAt: isoDay(), expiresAt: f.expiresAt, purchasePrice: f.price ? num(f.price) : null, storeName: f.store.trim() || null } });
    k.refresh(); onOpenChange(false); toast(`Adăugat: ${amount(num(f.quantity) || 1, product.unit)} ${product.name.toLowerCase()}`);
  };
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Am cumpărat"
      footer={<Button size="lg" className="w-full" onClick={save} disabled={add.isPending || !(num(f.quantity) > 0)}>{add.isPending && <Loader2 className="animate-spin" />}Adaugă</Button>}>
      <div className="space-y-5 pt-1">
        <Field label={`Cât (${unitWord(product.unit)})`}><Input inputMode="decimal" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} autoFocus /></Field>
        <Field label="Expiră"><Input type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preț plătit"><Input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="lei" /></Field>
          <Field label="Magazin"><Input value={f.store} onChange={(e) => setF({ ...f, store: e.target.value })} placeholder="opțional" /></Field>
        </div>
      </div>
    </DetailSheet>
  );
}

/** Took some out: the amount comes from the oldest package first. */
export function UseSheet({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product: PantryProduct }) {
  const k = useKitchen();
  const upd = useUpdateInventoryLot();
  const [q, setQ] = useState("");
  useEffect(() => { if (open) setQ(""); }, [open]);
  const active = product.lots.filter((l) => l.status !== "consumed" && l.status !== "discarded" && l.quantity > 0).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  const take = async (all: boolean, discard = false) => {
    let rest = all ? Infinity : num(q);
    const before: Array<[InventoryLot, number, string]> = [];
    for (const l of active) {
      if (rest <= 0) break;
      const used = Math.min(l.quantity, rest); rest -= used;
      const left = Number((l.quantity - used).toFixed(2));
      before.push([l, l.quantity, l.status]);
      await upd.mutateAsync({ lotId: l.id, data: { quantity: left, status: left <= 0 ? (discard ? "discarded" : "consumed") : undefined } });
    }
    k.refresh(); onOpenChange(false);
    toast(discard ? `Aruncat: ${product.name}` : all ? `S-a terminat: ${product.name}` : `Folosit: ${amount(num(q), product.unit)}`, {
      action: { label: "Anulează", onClick: async () => { for (const [l, qty, st] of before) await upd.mutateAsync({ lotId: l.id, data: { quantity: qty, status: st as "fresh" } }); k.refresh(); } },
    });
  };
  const presets = product.unit === "g" ? [50, 100, 250] : product.unit === "ml" ? [100, 250, 500] : [1, 2, 3];
  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Am folosit"
      footer={<Button size="lg" className="w-full" onClick={() => take(false)} disabled={!(num(q) > 0) || upd.isPending}>{upd.isPending && <Loader2 className="animate-spin" />}Scade {q ? amount(num(q), product.unit) : ""}</Button>}>
      <div className="space-y-4 pt-1">
        <p className="px-1 text-[15px] text-muted-foreground">Aveți {amount(product.totalActiveQuantity, product.unit)}. Se scade întâi din ce expiră primul.</p>
        <Input inputMode="decimal" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`cât, în ${unitWord(product.unit)}`} autoFocus />
        <div className="flex gap-2">{presets.map((n) => <button key={n} className="h-10 flex-1 rounded-xl bg-muted text-[15px] font-medium" onClick={() => setQ(String(n))}>{amount(n, product.unit)}</button>)}</div>
        <div className="group-list">
          <button className="row text-[16px] text-primary" onClick={() => take(true)}>S-a terminat tot</button>
          <button className="row text-[16px] text-destructive" onClick={() => take(true, true)}>S-a stricat, aruncă tot</button>
        </div>
      </div>
    </DetailSheet>
  );
}
