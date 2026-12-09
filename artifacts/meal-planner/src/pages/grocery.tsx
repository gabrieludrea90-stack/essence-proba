// Listă: one shared list, by aisle, that stays in step on both phones. Type "2 kg cartofi, lapte" and it is sorted;
// what you tick goes into the basket, and from the basket into Alimente.
import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowUp, Check, Loader2, Sparkles, CalendarRange, ShoppingBasket, Trash2 } from "lucide-react";
import {
  type GroceryItem, getListGroceryItemsQueryKey, useListGroceryItems, useCreateGroceryItem, useUpdateGroceryItem, useDeleteGroceryItem,
  useCheckoutGroceryItems, useListPantryProducts, usePlanToList,
} from "@workspace/api-client-react";
import { Page, NavButton, Section, ListSkeleton, Empty } from "@/components/page";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { NativeSelect } from "@/components/product-forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useKitchen } from "@/components/kitchen";
import { guessCategory, isoDay, norm, parseLine, weekStartOf } from "@/lib/kitchen";
import { CATEGORY, CATEGORY_ORDER, amount, count, lei } from "@/lib/ro";
import { cn } from "@/lib/utils";

export default function GroceryPage() {
  const k = useKitchen();
  const qc = useQueryClient();
  const key = getListGroceryItemsQueryKey();
  // Both phones see each other's changes within seconds while the list is open.
  const { data, isLoading } = useListGroceryItems({ query: { queryKey: key, refetchInterval: () => (document.visibilityState === "visible" ? 4000 : false) } });
  const { data: products } = useListPantryProducts({});
  const create = useCreateGroceryItem();
  const update = useUpdateGroceryItem();
  const del = useDeleteGroceryItem();
  const checkout = useCheckoutGroceryItems();
  const toList = usePlanToList();
  const [text, setText] = useState("");
  const [edit, setEdit] = useState<GroceryItem | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const items = data ?? [];
  const open = items.filter((g) => !g.checked);
  const basket = items.filter((g) => g.checked);
  const groups = CATEGORY_ORDER.map((c) => [c, open.filter((g) => g.category === c)] as const).filter(([, l]) => l.length);
  const est = open.reduce((a, g) => a + (g.estimatedPrice || 0), 0);
  const basketSum = basket.reduce((a, g) => a + (g.estimatedPrice || 0), 0);

  const names = useMemo(() => [...new Set((products ?? []).map((p) => p.name.toLowerCase()))], [products]);
  const last = text.split(",").pop()?.trim() ?? "";
  const hints = last.length >= 2 ? names.filter((n) => norm(n).startsWith(norm(parseLine(last).name)) && !items.some((g) => norm(g.name) === norm(n))).slice(0, 4) : [];
  const running = (products ?? []).filter((p) => p.stockState !== "g" && !items.some((g) => norm(g.name) === norm(p.name))).slice(0, 6);

  const add = async (raw: string) => {
    const parts = raw.split(/,|\n/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setText("");
    for (const part of parts) {
      const l = parseLine(part);
      const p = (products ?? []).find((x) => norm(x.name) === norm(l.name));
      await create.mutateAsync({ data: { name: l.name, quantity: l.quantity, unit: l.unit, category: (p?.category ?? guessCategory(l.name)) as "produce", storageLocationHint: p?.storageLocation as "pantry_shelf" | undefined, estimatedPrice: p ? Number((p.estimatedUnitPrice * l.quantity).toFixed(2)) || 0 : 0 } });
    }
    k.refresh();
  };
  const toggle = async (g: GroceryItem) => {
    qc.setQueryData<GroceryItem[]>(key, (old) => old?.map((x) => (x.id === g.id ? { ...x, checked: !x.checked } : x)));
    await update.mutateAsync({ id: g.id, data: { checked: !g.checked } });
    qc.invalidateQueries({ queryKey: key });
  };
  const remove = async (g: GroceryItem) => {
    qc.setQueryData<GroceryItem[]>(key, (old) => old?.filter((x) => x.id !== g.id));
    await del.mutateAsync({ id: g.id });
    k.refresh();
    toast(`Scos de pe listă: ${g.name}`, { action: { label: "Anulează", onClick: async () => { await create.mutateAsync({ data: { name: g.name, quantity: g.quantity, unit: g.unit, category: g.category as "produce", estimatedPrice: g.estimatedPrice, notes: g.notes } }); k.refresh(); } } });
  };
  const toPantry = async () => {
    const r = await checkout.mutateAsync({ data: { purchasedAt: isoDay(), storeName: null } });
    k.refresh();
    toast(`În Alimente: ${count(r.checkedOutCount, "produs", "produse")}`);
  };
  const fromPlan = async () => {
    const r = await toList.mutateAsync({ data: { weekStart: weekStartOf() } });
    k.refresh();
    toast(r.added.length ? `Din plan: ${r.added.slice(0, 4).join(", ")}${r.added.length > 4 ? ` și încă ${r.added.length - 4}` : ""}` : "Planul nu mai cere nimic în plus.");
  };

  return (
    <Page title="Listă" sub={open.length ? `${count(open.length, "produs", "produse")} de luat${est > 0 ? ` · cam ${lei(est)}` : ""}` : basket.length ? "Totul e în coș" : undefined}
      actions={<NavButton label="Ce mai trebuie cumpărat" onClick={() => k.open({ kind: "shopping" })}><Sparkles className="text-primary" /></NavButton>}>

      <form className="-mt-2" onSubmit={(e) => { e.preventDefault(); add(text); }}>
        <div className="relative">
          <Input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Adaugă: 2 kg cartofi, lapte…" enterKeyHint="done" autoCapitalize="none" autoCorrect="off" className="pr-12" aria-label="Adaugă pe listă" />
          {text.trim() && (
            <button type="submit" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-primary text-primary-foreground" aria-label="Adaugă">
              {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />}
            </button>
          )}
        </div>
        {(hints.length > 0 || (!text && running.length > 0)) && (
          <div className="-mx-4 mt-2.5 flex items-center gap-2 overflow-x-auto px-4 scrollbar-none">
            {!text && <span className="shrink-0 text-[13px] text-muted-foreground">Se termină:</span>}
            {(text ? hints : running.map((p) => p.name.toLowerCase())).map((n) => (
              <button key={n} type="button" className="h-8 shrink-0 rounded-full bg-card px-3 text-[14px] ring-1 ring-inset ring-[hsl(var(--input))]"
                onClick={() => { if (!text) { add(n); return; } setText((t) => t.split(",").slice(0, -1).concat(` ${n}`).join(",").trim()); input.current?.focus(); }}>+ {n}</button>
            ))}
          </div>
        )}
      </form>

      {isLoading ? <ListSkeleton rows={5} /> : !items.length ? (
        <Empty icon={<ShoppingBasket />} title="Lista e goală. Scrie mai sus ce lipsește sau ia ce cer mesele din plan."
          action={<button className="text-[15px] font-medium text-primary" onClick={fromPlan}>Din planul săptămânii</button>} />
      ) : (
        <>
          {groups.map(([c, list]) => (
            <Section key={c} title={CATEGORY[c]}>
              <div className="group-list" style={{ ["--sep" as string]: "52px" }}>{list.map((g) => <Item key={g.id} g={g} onToggle={toggle} onEdit={setEdit} />)}</div>
            </Section>
          ))}
          {basket.length > 0 && (
            <Section title="În coș">
              <div className="group-list" style={{ ["--sep" as string]: "52px" }}>{basket.map((g) => <Item key={g.id} g={g} onToggle={toggle} onEdit={setEdit} />)}</div>
            </Section>
          )}
        </>
      )}

      <Section title="Adaugă din">
        <div className="group-list" style={{ ["--sep" as string]: "60px" }}>
          <button className="row" onClick={fromPlan} disabled={toList.isPending}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">{toList.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarRange className="h-4 w-4" />}</span>
            <span className="flex-1 text-[16px]">Planul săptămânii</span>
          </button>
          <button className="row" onClick={() => k.open({ kind: "shopping" })}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Sparkles className="h-4 w-4" /></span>
            <span className="flex-1 text-[16px]">Sugestiile asistentului</span>
          </button>
        </div>
      </Section>

      {basket.length > 0 && (
        <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
          <div className="flex items-center gap-3 rounded-2xl bg-[hsl(var(--hero))] py-2.5 pl-4 pr-2.5 text-[hsl(var(--hero-foreground))] shadow-[var(--shadow-lg)]">
            <span className="min-w-0 flex-1 truncate text-[15px]"><b>{count(basket.length, "produs", "produse")}</b> în coș{basketSum > 0 ? ` · ${lei(basketSum)}` : ""}</span>
            <Button className="bg-[hsl(var(--hero-foreground))] text-[hsl(var(--hero))]" onClick={toPantry} disabled={checkout.isPending}>{checkout.isPending && <Loader2 className="animate-spin" />}Pune în Alimente</Button>
          </div>
        </div>
      )}

      {basket.length > 0 && <div className="h-4" aria-hidden />}
      <EditItem item={edit} onClose={() => setEdit(null)} onRemove={remove} />
    </Page>
  );
}

function Item({ g, onToggle, onEdit }: { g: GroceryItem; onToggle: (g: GroceryItem) => void; onEdit: (g: GroceryItem) => void }) {
  const note = g.notes || (g.neededForMeals.length ? `pentru ${g.neededForMeals.slice(0, 2).join(", ").toLowerCase()}` : "");
  const qty = g.quantity === 1 && (g.unit === "buc" || g.unit === "pcs") ? "" : amount(g.quantity, g.unit);
  return (
    <div className="row gap-0 p-0">
      <button onClick={() => onToggle(g)} className="grid h-[52px] w-[52px] shrink-0 place-items-center" role="checkbox" aria-checked={g.checked} aria-label={g.name}>
        <span className={cn("grid h-[22px] w-[22px] place-items-center rounded-full transition-colors", g.checked ? "bg-primary text-primary-foreground" : "ring-[1.5px] ring-inset ring-[hsl(var(--muted-foreground)/0.5)]")}>
          {g.checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      </button>
      <button onClick={() => onEdit(g)} className="row-press flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2 pr-4 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[16px]", g.checked && "text-muted-foreground line-through decoration-[1.5px]")}>{g.name}</span>
          {note && !g.checked && <span className="block truncate text-[13px] text-muted-foreground">{note}</span>}
        </span>
        {qty && <span className="shrink-0 text-[15px] tabular text-muted-foreground">{qty}</span>}
      </button>
    </div>
  );
}

function EditItem({ item, onClose, onRemove }: { item: GroceryItem | null; onClose: () => void; onRemove: (g: GroceryItem) => void }) {
  const k = useKitchen();
  const update = useUpdateGroceryItem();
  const [f, setF] = useState({ name: "", quantity: "", unit: "buc", category: "produce", price: "", notes: "" });
  const [last, setLast] = useState<GroceryItem | null>(null);
  if (item && item !== last) {
    setLast(item);
    setF({ name: item.name, quantity: String(item.quantity), unit: item.unit === "pcs" ? "buc" : item.unit, category: item.category, price: item.estimatedPrice ? String(item.estimatedPrice) : "", notes: item.notes ?? "" });
  }
  const g = item ?? last;
  const save = async () => {
    if (!g) return;
    await update.mutateAsync({ id: g.id, data: { name: f.name.trim(), quantity: Number(f.quantity.replace(",", ".")) || 1, unit: f.unit, category: f.category as "produce", estimatedPrice: Number(f.price.replace(",", ".")) || 0, notes: f.notes.trim() || null } });
    k.refresh(); onClose();
  };
  return (
    <DetailSheet open={!!item} onOpenChange={(o) => !o && onClose()} title={g?.name ?? ""}
      left={<button className="text-[17px] text-primary" onClick={onClose}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary" onClick={save} disabled={!f.name.trim()}>Salvează</button>}>
      <div className="space-y-5 pt-2">
        <Field label="Nume"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Cât"><Input inputMode="decimal" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></Field>
          <Field label="Unitate"><NativeSelect value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{["buc", "g", "kg", "ml", "l", "pachet", "borcan", "legătură"].map((u) => <option key={u}>{u}</option>)}</NativeSelect></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Raion"><NativeSelect value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY[c]}</option>)}</NativeSelect></Field>
          <Field label="Preț estimat"><Input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="lei" /></Field>
        </div>
        <Field label="Notă"><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="ex. marca preferată" /></Field>
        {g && <div className="group-list"><button className="row text-[16px] text-destructive" onClick={() => { onClose(); onRemove(g); }}><Trash2 className="h-5 w-5" />Scoate de pe listă</button></div>}
      </div>
    </DetailSheet>
  );
}
