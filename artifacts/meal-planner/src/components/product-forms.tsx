import { useState } from "react";
import {
  useCreatePantryProduct, useUpdatePantryProduct, useAddProductLot,
  getListPantryProductsQueryKey, getGetPantryProductQueryKey, getGetCookNowSuggestionsQueryKey,
  type PantryProduct, type ProductInputCategory, type ProductInputStorageLocation,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { CATEGORY_KEYS, LOCATION_KEYS, splitList, toISODate, useInvalidate } from "@/lib/kit";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return toISODate(d); };

function LotFields({ v, set }: { v: LotState; set: (k: keyof LotState, val: string) => void }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3">
      <div><Label>{t("form.quantity")}</Label><Input type="number" inputMode="decimal" step="0.1" value={v.quantity} onChange={(e) => set("quantity", e.target.value)} data-testid="input-lot-quantity" /></div>
      <div><Label>{t("form.lotCode")}</Label><Input value={v.lotCode} onChange={(e) => set("lotCode", e.target.value)} placeholder="L-0412" data-testid="input-lot-code" /></div>
      <div><Label>{t("form.purchased")}</Label><Input type="date" value={v.purchasedAt} onChange={(e) => set("purchasedAt", e.target.value)} data-testid="input-lot-purchased" /></div>
      <div><Label>{t("form.expires")}</Label><Input type="date" value={v.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} data-testid="input-lot-expires" /></div>
      <div><Label>{t("form.store")}</Label><Input value={v.storeName} onChange={(e) => set("storeName", e.target.value)} data-testid="input-lot-store" /></div>
      <div><Label>{t("form.price")}</Label><Input type="number" inputMode="decimal" step="0.01" value={v.purchasePrice} onChange={(e) => set("purchasePrice", e.target.value)} data-testid="input-lot-price" /></div>
    </div>
  );
}
type LotState = { quantity: string; lotCode: string; purchasedAt: string; expiresAt: string; storeName: string; purchasePrice: string };
const emptyLot = (): LotState => ({ quantity: "1", lotCode: "", purchasedAt: toISODate(new Date()), expiresAt: plusDays(7), storeName: "", purchasePrice: "" });
const lotBody = (l: LotState) => ({
  quantity: Number(l.quantity) || 1, lotCode: l.lotCode || undefined, purchasedAt: l.purchasedAt, expiresAt: l.expiresAt,
  storeName: l.storeName || null, purchasePrice: l.purchasePrice ? Number(l.purchasePrice) : null,
});

export function ProductFormDialog({ open, onOpenChange, product }: { open: boolean; onOpenChange: (o: boolean) => void; product?: PantryProduct | null }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto rounded-3xl">
        {open && <ProductForm product={product ?? null} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ProductForm({ product, onDone }: { product: PantryProduct | null; onDone: () => void }) {
  const { t, label } = useI18n();
  const { toast } = useToast();
  const create = useCreatePantryProduct();
  const update = useUpdatePantryProduct();
  const invalidate = useInvalidate();
  const [f, setF] = useState({
    name: product?.name ?? "", brand: product?.brand ?? "", category: (product?.category ?? "produce") as ProductInputCategory,
    storageLocation: (product?.storageLocation ?? "fridge_middle") as ProductInputStorageLocation, unit: product?.unit ?? "pcs",
    minStockThreshold: String(product?.minStockThreshold ?? 1), estimatedUnitPrice: String(product?.estimatedUnitPrice ?? ""),
    allergens: (product?.allergens ?? []).join(", "), babySafeMinMonths: product?.babySafeMinMonths != null ? String(product.babySafeMinMonths) : "",
    notes: product?.notes ?? "",
  });
  const [lot, setLot] = useState<LotState>(emptyLot());
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const pending = create.isPending || update.isPending;

  const submit = () => {
    if (!f.name.trim()) return;
    const body = {
      name: f.name.trim(), brand: f.brand || null, category: f.category, storageLocation: f.storageLocation, unit: f.unit || "pcs",
      minStockThreshold: Number(f.minStockThreshold) || 0, estimatedUnitPrice: Number(f.estimatedUnitPrice) || 0,
      allergens: splitList(f.allergens), babySafeMinMonths: f.babySafeMinMonths ? Number(f.babySafeMinMonths) : null, notes: f.notes || null,
    };
    const err = { onError: () => toast({ title: t("common.loadError"), variant: "destructive" as const }) };
    if (product) {
      update.mutate({ id: product.id, data: body }, { ...err, onSuccess: () => { invalidate(getListPantryProductsQueryKey(), getGetPantryProductQueryKey(product.id)); onDone(); } });
    } else {
      create.mutate({ data: { ...body, initialLot: lotBody(lot) } }, { ...err, onSuccess: () => { invalidate(getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey()); onDone(); } });
    }
  };

  return (
    <>
      <DialogHeader><DialogTitle className="font-display text-2xl">{product ? t("product.editProduct") : t("pantry.add")}</DialogTitle></DialogHeader>
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 sm:col-span-1"><Label>{t("common.name")}</Label><Input value={f.name} onChange={(e) => set("name", e.target.value)} data-testid="input-product-name" /></div>
          <div className="col-span-2 sm:col-span-1"><Label>{t("form.brand")}</Label><Input value={f.brand} onChange={(e) => set("brand", e.target.value)} data-testid="input-product-brand" /></div>
          <div><Label>{t("form.category")}</Label>
            <Select value={f.category} onValueChange={(v) => set("category", v)}>
              <SelectTrigger data-testid="select-product-category"><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORY_KEYS.map((c) => <SelectItem key={c} value={c}>{label("category", c)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>{t("form.location")}</Label>
            <Select value={f.storageLocation} onValueChange={(v) => set("storageLocation", v)}>
              <SelectTrigger data-testid="select-product-location"><SelectValue /></SelectTrigger>
              <SelectContent>{LOCATION_KEYS.map((c) => <SelectItem key={c} value={c}>{label("location", c)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>{t("form.unit")}</Label><Input value={f.unit} onChange={(e) => set("unit", e.target.value)} data-testid="input-product-unit" /></div>
          <div><Label>{t("form.minStock")}</Label><Input type="number" inputMode="decimal" value={f.minStockThreshold} onChange={(e) => set("minStockThreshold", e.target.value)} data-testid="input-product-min" /></div>
          <div><Label>{t("form.unitPrice")}</Label><Input type="number" inputMode="decimal" step="0.01" value={f.estimatedUnitPrice} onChange={(e) => set("estimatedUnitPrice", e.target.value)} data-testid="input-product-price" /></div>
          <div><Label>{t("form.babyMin")}</Label><Input type="number" inputMode="numeric" value={f.babySafeMinMonths} onChange={(e) => set("babySafeMinMonths", e.target.value)} data-testid="input-product-babymin" /></div>
        </div>
        <div><Label>{t("form.allergens")}</Label><Input value={f.allergens} onChange={(e) => set("allergens", e.target.value)} data-testid="input-product-allergens" /></div>
        <div><Label>{t("common.notes")}</Label><Textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} data-testid="input-product-notes" /></div>
        {!product && (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-3">
            <div className="label-tag mb-2 text-muted-foreground">{t("form.firstLot")}</div>
            <LotFields v={lot} set={(k, val) => setLot((p) => ({ ...p, [k]: val }))} />
          </div>
        )}
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" className="rounded-full" onClick={onDone}>{t("common.cancel")}</Button>
        <Button className="rounded-full" onClick={submit} disabled={pending || !f.name.trim()} data-testid="button-save-product">{pending ? t("common.saving") : t("common.save")}</Button>
      </DialogFooter>
    </>
  );
}

export function AddLotDialog({ open, onOpenChange, productId }: { open: boolean; onOpenChange: (o: boolean) => void; productId: number }) {
  const { t } = useI18n();
  const add = useAddProductLot();
  const invalidate = useInvalidate();
  const [lot, setLot] = useState<LotState>(emptyLot());
  return (
    <Dialog open={open} onOpenChange={(o) => { if (o) setLot(emptyLot()); onOpenChange(o); }}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("product.addLot")}</DialogTitle></DialogHeader>
        <LotFields v={lot} set={(k, val) => setLot((p) => ({ ...p, [k]: val }))} />
        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button className="rounded-full" disabled={add.isPending} data-testid="button-save-lot"
            onClick={() => add.mutate({ id: productId, data: lotBody(lot) }, { onSuccess: () => { invalidate(getGetPantryProductQueryKey(productId), getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey()); onOpenChange(false); } })}>
            {add.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
