import { useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import { ArrowLeft, Pencil, Trash2, Plus, Minus, Check, PackageOpen, Ban, Store, Baby, AlertTriangle, MapPin } from "lucide-react";
import {
  useGetPantryProduct, getGetPantryProductQueryKey, useDeletePantryProduct,
  useUpdateInventoryLot, useDeleteInventoryLot, getListPantryProductsQueryKey, getGetCookNowSuggestionsQueryKey,
  type InventoryLot, type LotUpdate,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { CategoryIcon, EmptyState, ErrorState, ExpiryBadge, SkeletonRows, toISODate, useInvalidate } from "@/lib/kit";
import { ProductFormDialog, AddLotDialog } from "@/components/product-forms";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_CLS: Record<string, string> = {
  fresh: "bg-secondary text-secondary-foreground",
  expiring_soon: "bg-accent/35 text-accent-foreground",
  expired: "bg-destructive text-destructive-foreground",
  consumed: "bg-muted text-muted-foreground",
  discarded: "bg-muted text-muted-foreground line-through",
};

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const [, navigate] = useLocation();
  const { t, label, money } = useI18n();
  const { data: p, isLoading, isError, refetch } = useGetPantryProduct(id, { query: { enabled: !!id, queryKey: getGetPantryProductQueryKey(id) } });
  const del = useDeletePantryProduct();
  const invalidate = useInvalidate();
  const [editOpen, setEditOpen] = useState(false);
  const [lotOpen, setLotOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const back = <Link href="/alimente" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground" data-testid="link-back"><ArrowLeft className="h-4 w-4" />{t("nav.pantry")}</Link>;
  if (isLoading) return <div className="space-y-4 pt-2">{back}<SkeletonRows n={4} h="h-24" /></div>;
  if (isError || !p) return <div className="space-y-4 pt-2">{back}{isError ? <ErrorState onRetry={() => refetch()} /> : <EmptyState icon={<AlertTriangle className="h-7 w-7" />} title={t("product.notFound")} />}</div>;

  const lots = [...p.lots].sort((a, b) => {
    const act = (l: InventoryLot) => (l.status === "consumed" || l.status === "discarded" ? 1 : 0);
    return act(a) - act(b) || a.expiresAt.localeCompare(b.expiresAt);
  });
  const firstActive = lots.find((l) => l.status !== "consumed" && l.status !== "discarded");

  const facts: [string, string][] = [
    [t("product.total"), `${p.totalActiveQuantity} ${p.unit}`],
    [t("product.minStock"), `${p.minStockThreshold} ${p.unit}`],
    [t("product.unitPrice"), money(p.estimatedUnitPrice)],
    [t("product.babySafe"), p.babySafeMinMonths != null ? t("product.months", { n: p.babySafeMinMonths }) : "—"],
  ];

  return (
    <div className="space-y-6 pt-2">
      {back}
      <section className="rise ticket p-5">
        <div className="flex items-start gap-4">
          <CategoryIcon category={p.category} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="label-tag text-muted-foreground">{label("category", p.category)}</div>
            <h1 className="text-3xl font-semibold leading-tight" data-testid="text-product-name">{p.name}</h1>
            {p.brand && <div className="text-sm text-muted-foreground">{p.brand}</div>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="chip bg-muted text-foreground"><MapPin />{label("location", p.storageLocation)}</span>
              {p.isLowStock && <span className="chip bg-destructive/10 text-destructive"><AlertTriangle />{t("pantry.lowStock")}</span>}
              <ExpiryBadge days={p.nearestDaysUntilExpiry} />
            </div>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="bg-card px-3 py-2.5">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="font-display text-lg font-semibold tabular">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-muted-foreground">{t("product.allergens")}:</span>
          {p.allergens.length ? p.allergens.map((a) => <span key={a} className="chip bg-destructive/10 text-destructive">{a}</span>) : <span>{t("product.none")}</span>}
          {p.babySafeMinMonths != null && <span className="chip bg-accent/30 text-accent-foreground"><Baby />{p.babySafeMinMonths}+</span>}
        </div>
        {p.notes && <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-sm">{p.notes}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setEditOpen(true)} data-testid="button-edit-product"><Pencil className="h-4 w-4" />{t("common.edit")}</Button>
          <Button variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={() => setConfirmDel(true)} data-testid="button-delete-product"><Trash2 className="h-4 w-4" />{t("common.delete")}</Button>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 className="text-xl font-semibold">{t("product.lots")}</h2><p className="text-sm text-muted-foreground">{t("product.lotsSub")}</p></div>
          <Button size="sm" className="rounded-full" onClick={() => setLotOpen(true)} data-testid="button-add-lot"><Plus className="h-4 w-4" />{t("product.addLot")}</Button>
        </div>
        {lots.length === 0 ? <EmptyState icon={<PackageOpen className="h-7 w-7" />} title={t("product.noLots")} /> : (
          <ol className="relative space-y-3 pl-6 before:absolute before:bottom-3 before:left-[9px] before:top-3 before:w-px before:bg-border">
            {lots.map((l) => <LotRow key={l.id} lot={l} unit={p.unit} productId={p.id} first={l.id === firstActive?.id} />)}
          </ol>
        )}
      </section>

      <ProductFormDialog open={editOpen} onOpenChange={setEditOpen} product={p} />
      <AddLotDialog open={lotOpen} onOpenChange={setLotOpen} productId={p.id} />
      <Dialog open={confirmDel} onOpenChange={setConfirmDel}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader><DialogTitle className="font-display">{t("product.deleteProduct")}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{p.name} — {t("common.confirmDeleteBody")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-full" onClick={() => setConfirmDel(false)}>{t("common.cancel")}</Button>
            <Button variant="destructive" className="rounded-full" disabled={del.isPending} data-testid="button-confirm-delete-product"
              onClick={() => del.mutate({ id: p.id }, { onSuccess: () => { invalidate(getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey()); navigate("/alimente"); } })}>{t("common.delete")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LotRow({ lot, unit, productId, first }: { lot: InventoryLot; unit: string; productId: number; first: boolean }) {
  const { t, label, date, money } = useI18n();
  const upd = useUpdateInventoryLot();
  const del = useDeleteInventoryLot();
  const invalidate = useInvalidate();
  const keys = [getGetPantryProductQueryKey(productId), getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey()];
  const done = { onSuccess: () => invalidate(...keys) };
  const patch = (data: LotUpdate) => upd.mutate({ lotId: lot.id, data }, done);
  const inactive = lot.status === "consumed" || lot.status === "discarded";
  const pct = lot.initialQuantity > 0 ? (lot.quantity / lot.initialQuantity) * 100 : 0;
  const busy = upd.isPending || del.isPending;

  return (
    <li className={cn("relative", inactive && "opacity-60")} data-testid={`row-lot-${lot.id}`}>
      <span className={cn("absolute -left-6 top-4 grid h-[19px] w-[19px] place-items-center rounded-full border-2 border-background",
        first ? "bg-destructive" : inactive ? "bg-muted-foreground/40" : "bg-primary")} />
      <div className={cn("ticket p-3.5", first && "ring-2 ring-destructive/30")}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-sm font-medium">{lot.lotCode}</span>
          <span className={cn("chip", STATUS_CLS[lot.status])}>{label("lotStatus", lot.status)}</span>
          {first && <span className="chip bg-destructive text-destructive-foreground">{t("product.useFirst")}</span>}
          {!inactive && <ExpiryBadge days={lot.daysUntilExpiry} className="ml-auto" />}
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="text-sm tabular">{t("product.remaining", { a: lot.quantity, b: lot.initialQuantity, u: unit })}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full origin-left rounded-full bg-primary transition-transform" style={{ transform: `scaleX(${pct / 100})` }} /></div>
        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
          <span>{t("product.purchased")}: <b className="font-medium text-foreground">{date(lot.purchasedAt)}</b></span>
          <span>{t("product.expires")}: <b className="font-medium text-foreground">{date(lot.expiresAt)}</b></span>
          <span>{t("product.opened")}: <b className="font-medium text-foreground">{date(lot.openedAt)}</b></span>
          <span className="inline-flex items-center gap-1"><Store className="h-3 w-3" />{lot.storeName ?? "—"}{lot.purchasePrice != null && ` · ${money(lot.purchasePrice)}`}</span>
        </div>
        {!inactive && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" className="h-8 rounded-full px-3" disabled={busy || lot.quantity <= 0} data-testid={`button-lot-minus-${lot.id}`}
              onClick={() => { const q = Math.max(0, +(lot.quantity - 1).toFixed(2)); patch(q === 0 ? { quantity: 0, status: "consumed" } : { quantity: q }); }}><Minus className="h-3.5 w-3.5" />1</Button>
            <Button size="sm" variant="outline" className="h-8 rounded-full px-3" disabled={busy} data-testid={`button-lot-consume-${lot.id}`}
              onClick={() => patch({ quantity: 0, status: "consumed" })}><Check className="h-3.5 w-3.5" />{t("product.consume")}</Button>
            {!lot.openedAt && <Button size="sm" variant="outline" className="h-8 rounded-full px-3" disabled={busy} data-testid={`button-lot-open-${lot.id}`}
              onClick={() => patch({ openedAt: toISODate(new Date()) })}><PackageOpen className="h-3.5 w-3.5" />{t("product.markOpened")}</Button>}
            <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-destructive" disabled={busy} data-testid={`button-lot-discard-${lot.id}`}
              onClick={() => patch({ status: "discarded" })}><Ban className="h-3.5 w-3.5" />{t("product.discard")}</Button>
            <Button size="sm" variant="ghost" className="ml-auto h-8 w-8 rounded-full p-0 text-muted-foreground" disabled={busy} data-testid={`button-lot-delete-${lot.id}`}
              onClick={() => del.mutate({ lotId: lot.id }, done)} aria-label={t("common.delete")}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        )}
        {inactive && (
          <div className="mt-2 flex justify-end">
            <Button size="sm" variant="ghost" className="h-8 rounded-full px-3 text-muted-foreground" disabled={busy} onClick={() => del.mutate({ lotId: lot.id }, done)} data-testid={`button-lot-delete-${lot.id}`}><Trash2 className="h-3.5 w-3.5" />{t("common.delete")}</Button>
          </div>
        )}
      </div>
    </li>
  );
}
