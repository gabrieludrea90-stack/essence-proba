// One food, as a sheet over the screen it was opened from (pull down, X or Back closes it):
// how much there is and until when, its state, the packages bought, and the details.
// Its place is in the address (?aliment=id), so Back closes it and a link opens it; anything that takes typing is a page.
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Minus, Plus, Pencil, Trash2 } from "lucide-react";
import {
  type InventoryLot, useGetPantryProduct, getGetPantryProductQueryKey, useDeletePantryProduct, useUpdatePantryProduct, useUpdateInventoryLot,
} from "@workspace/api-client-react";
import { Section, ListSkeleton, LoadError } from "@/components/page";
import { DetailSheet } from "@/components/detail-sheet";
import { StockStatePicker } from "@/components/choices";
import { Button } from "@/components/ui/button";
import { useKitchen } from "@/components/kitchen";
import { CATEGORY, LOCATION, amount, dateLong, expiry, expiryTone, lei } from "@/lib/ro";
import { cn } from "@/lib/utils";

export function ProductSheet({ id, open, onClose }: { id: number; open: boolean; onClose: () => void }) {
  const [, go] = useLocation();
  const k = useKitchen();
  const { data: p, isLoading, isError, refetch } = useGetPantryProduct(id, { query: { enabled: !!id, queryKey: getGetPantryProductQueryKey(id) } });
  const update = useUpdatePantryProduct();
  const del = useDeletePantryProduct();
  const onOpenChange = (o: boolean) => { if (!o) onClose(); };

  if (isError || isLoading || !p) return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Aliment" tall>
      {isError ? <LoadError onRetry={() => refetch()} /> : <ListSkeleton rows={4} />}
    </DetailSheet>
  );

  const active = p.lots.filter((l) => l.status !== "consumed" && l.status !== "discarded" && l.quantity > 0).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
  const remove = async () => {
    await del.mutateAsync({ id: p.id });
    k.refresh(); onClose();
    toast(`Șters: ${p.name}`);
  };
  const setState = async (s: "g" | "y" | "r") => { await update.mutateAsync({ id: p.id, data: { stockState: s } }); k.refresh(); if (s === "r") toast(`${p.name} e pe listă`); };
  // Typing happens on pages: the sheet slides away, and Back from the page brings it back.
  const toPage = (path: string) => go(path);

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={p.name} tall>
      <div className="-mt-1 mb-3 text-center text-[13px] text-muted-foreground">{CATEGORY[p.category]} · {LOCATION[p.storageLocation]}</div>
      <div className="surface -mt-1 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[13px] text-muted-foreground">Acasă</div>
            <div className="font-display text-[34px] font-semibold leading-none tabular">{amount(p.totalActiveQuantity, p.unit)}</div>
          </div>
          {p.nearestDaysUntilExpiry !== null && active.length > 0 && (
            <div className="text-right">
              <div className={cn("text-[17px] font-semibold", expiryTone(p.nearestDaysUntilExpiry))}>{p.nearestDaysUntilExpiry > 1 ? `expiră în ${expiry(p.nearestDaysUntilExpiry)}` : expiry(p.nearestDaysUntilExpiry)}</div>
              <div className="text-[13px] text-muted-foreground">{p.nearestExpiryDate ? dateLong(p.nearestExpiryDate) : ""}</div>
            </div>
          )}
        </div>
        <div className="mt-4"><StockStatePicker value={p.stockState} onChange={setState} /></div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Button variant="secondary" onClick={() => toPage(`/alimente/${p.id}/folosit`)} disabled={!active.length}><Minus />Am folosit</Button>
          <Button variant="secondary" onClick={() => toPage(`/alimente/${p.id}/cumparat`)}><Plus />Am cumpărat</Button>
        </div>
      </div>

      <Section title="Pachete" hint={active.length > 1 ? "Se folosește întâi cel care expiră primul." : undefined}>
        {active.length === 0 ? <div className="surface px-4 py-4 text-[15px] text-muted-foreground">Nu mai e nimic acasă.</div> : (
          <div className="group-list">{active.map((l, i) => <LotRow key={l.id} lot={l} unit={p.unit} first={i === 0 && active.length > 1} />)}</div>
        )}
      </Section>

      <Section title="Detalii">
        <div className="group-list">
          <Detail k="Pe terminate sub" v={amount(p.minStockThreshold, p.unit)} />
          {p.estimatedUnitPrice > 0 && <Detail k="Preț obișnuit" v={lei(p.estimatedUnitPrice)} />}
          <Detail k="Pentru Iosif" v={p.babySafeMinMonths != null ? `de la ${p.babySafeMinMonths} luni` : "nu e marcat"} />
          <Detail k="Alergeni" v={p.allergens.length ? p.allergens.join(", ") : "niciunul"} />
          {p.notes && <div className="row block py-3 text-[15px] leading-relaxed">{p.notes}</div>}
        </div>
      </Section>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <button className="surface row-press flex min-h-12 items-center justify-center gap-2 text-[16px] font-medium text-primary" onClick={() => toPage(`/alimente/${p.id}/editeaza`)}><Pencil className="h-[18px] w-[18px]" />Editează</button>
        <button className="surface row-press flex min-h-12 items-center justify-center gap-2 text-[16px] font-medium text-destructive" onClick={remove}><Trash2 className="h-[18px] w-[18px]" />Șterge</button>
      </div>

    </DetailSheet>
  );
}

const Detail = ({ k, v }: { k: string; v: string }) => (
  <div className="row justify-between text-[15px]"><span>{k}</span><span className="text-right text-muted-foreground">{v}</span></div>
);

function LotRow({ lot, unit, first }: { lot: InventoryLot; unit: string; first: boolean }) {
  const k = useKitchen();
  const upd = useUpdateInventoryLot();
  const remove = async () => {
    await upd.mutateAsync({ lotId: lot.id, data: { quantity: 0, status: "discarded" } });
    k.refresh();
    toast("Pachet aruncat", { action: { label: "Anulează", onClick: async () => { await upd.mutateAsync({ lotId: lot.id, data: { quantity: lot.quantity, status: lot.status } }); k.refresh(); } } });
  };
  const pct = Math.max(4, Math.round((lot.quantity / Math.max(lot.initialQuantity, lot.quantity)) * 100));
  return (
    <div className="row items-start py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[16px] tabular">{amount(lot.quantity, unit)}<span className="text-muted-foreground"> din {amount(lot.initialQuantity, unit)}</span></span>
          <span className={cn("shrink-0 text-[15px]", expiryTone(lot.daysUntilExpiry), lot.daysUntilExpiry <= 3 && "font-medium")}>{expiry(lot.daysUntilExpiry)}</span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${pct}%` }} /></div>
        <div className="mt-1.5 text-[13px] text-muted-foreground">
          {[`cumpărat ${dateLong(lot.purchasedAt)}`, lot.storeName, lot.purchasePrice ? lei(lot.purchasePrice) : null, first ? "se folosește primul" : null].filter(Boolean).join(" · ")}
        </div>
      </div>
      <button className="-mr-1 ml-1 grid h-9 w-9 place-items-center text-muted-foreground" onClick={remove} aria-label="Aruncă pachetul"><Trash2 className="h-[18px] w-[18px]" /></button>
    </div>
  );
}
