import { useMemo, useState } from "react";
import { RefreshCw, Plus, Trash2, Check, ShoppingBasket, PackageCheck, MapPin, Loader2 } from "lucide-react";
import {
  useListGroceryItems, getListGroceryItemsQueryKey, useCreateGroceryItem, useSyncGroceryListFromMenu,
  useCheckoutGroceryItems, useUpdateGroceryItem, useDeleteGroceryItem,
  getListPantryProductsQueryKey, getGetCookNowSuggestionsQueryKey,
  type GroceryItem, type GroceryItemInputCategory,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { CATEGORY_KEYS, CategoryIcon, EmptyState, ErrorState, PageHeader, SkeletonRows, toISODate, useInvalidate } from "@/lib/kit";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ShoppingIdeas } from "@/components/shopping-ideas";

export default function GroceryPage() {
  const { t, label, money, settings } = useI18n();
  const { toast } = useToast();
  const { data, isLoading, isError, refetch } = useListGroceryItems({ query: { queryKey: getListGroceryItemsQueryKey() } });
  const sync = useSyncGroceryListFromMenu();
  const create = useCreateGroceryItem();
  const invalidate = useInvalidate();
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [cat, setCat] = useState<GroceryItemInputCategory>("produce");
  const [price, setPrice] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const items = data ?? [];
  const checked = items.filter((i) => i.checked);
  const total = items.reduce((s, i) => s + i.estimatedPrice, 0);
  const budget = settings?.weeklyBudget ?? 0;
  const groups = useMemo(() => {
    const g: Record<string, GroceryItem[]> = {};
    for (const i of data ?? []) (g[i.category] ??= []).push(i);
    return CATEGORY_KEYS.filter((c) => g[c]?.length).map((c) => [c, g[c].sort((a, b) => Number(a.checked) - Number(b.checked))] as const);
  }, [data]);

  const add = () => {
    if (!name.trim()) return;
    create.mutate({ data: { name: name.trim(), quantity: Number(qty) || 1, unit: unit || "pcs", category: cat, estimatedPrice: price ? Number(price) : undefined } }, {
      onSuccess: () => { setName(""); setQty("1"); setPrice(""); invalidate(getListGroceryItemsQueryKey()); },
    });
  };

  return (
    <div>
      <PageHeader title="Listă" sub="Grupată pe raioane. Ce bifezi și treci la stoc intră în Alimente."
        action={<Button variant="outline" className="rounded-full" disabled={sync.isPending} data-testid="button-sync-grocery"
          onClick={() => sync.mutate(undefined, {
            onSuccess: (r) => { invalidate(getListGroceryItemsQueryKey()); toast({ title: t("grocery.synced", { a: r.addedCount, b: r.updatedCount, c: r.coveredByPantryCount }) }); },
            onError: () => toast({ title: t("common.loadError"), variant: "destructive" }),
          })}>
          <RefreshCw className={cn("h-4 w-4", sync.isPending && "animate-spin")} />{t("grocery.sync")}</Button>} />
      <ShoppingIdeas />

      <section className="ticket mb-4 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-sm text-muted-foreground">{t("grocery.cart")}</div>
            <div className="font-display text-3xl font-semibold tabular" data-testid="text-cart-total">{money(total)}</div>
            <div className={cn("text-xs", budget && total > budget ? "text-destructive" : "text-muted-foreground")}>{t("grocery.of", { b: money(budget) })}</div>
          </div>
          <div className="text-right text-sm font-medium tabular">{t("grocery.progress", { a: checked.length, b: items.length })}</div>
        </div>
        <Progress value={items.length ? (checked.length / items.length) * 100 : 0} className="mt-3 h-2 bg-muted" />
      </section>

      <form className="ticket mb-6 grid gap-2 p-3 sm:grid-cols-[1fr_auto]" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("grocery.itemPlaceholder")} className="h-11 rounded-xl" data-testid="input-grocery-name" />
        <div className="grid grid-cols-[4rem_4.5rem_1fr_4.5rem_auto] gap-2 sm:flex">
          <Input type="number" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="h-11 rounded-xl sm:w-16" aria-label={t("form.quantity")} data-testid="input-grocery-qty" />
          <Input value={unit} onChange={(e) => setUnit(e.target.value)} className="h-11 rounded-xl sm:w-20" aria-label={t("form.unit")} data-testid="input-grocery-unit" />
          <Select value={cat} onValueChange={(v) => setCat(v as GroceryItemInputCategory)}>
            <SelectTrigger className="h-11 rounded-xl sm:w-40" data-testid="select-grocery-category"><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORY_KEYS.map((c) => <SelectItem key={c} value={c}>{label("category", c)}</SelectItem>)}</SelectContent>
          </Select>
          <Input type="number" inputMode="decimal" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder={t("form.price")} className="h-11 rounded-xl sm:w-24" data-testid="input-grocery-price" />
          <Button type="submit" className="h-11 rounded-xl px-3" disabled={!name.trim() || create.isPending} data-testid="button-add-grocery" aria-label={t("grocery.addItem")}><Plus className="h-4 w-4" /></Button>
        </div>
      </form>

      {isLoading ? <SkeletonRows n={5} h="h-16" /> : isError ? <ErrorState onRetry={() => refetch()} /> : items.length === 0 ? (
        <EmptyState icon={<ShoppingBasket className="h-7 w-7" />} title={t("grocery.empty")} sub={t("grocery.emptySub")} />
      ) : (
        <div className="space-y-6">
          {groups.map(([c, list]) => (
            <section key={c}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <CategoryIcon category={c} size="sm" />
                <h2 className="text-lg font-semibold">{label("category", c)}</h2>
                <span className="text-sm tabular text-muted-foreground">{list.filter((i) => i.checked).length}/{list.length}</span>
              </div>
              <div className="ticket divide-y divide-border overflow-hidden">
                {list.map((i) => <GroceryRow key={i.id} item={i} />)}
              </div>
            </section>
          ))}
        </div>
      )}

      {checked.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-64">
          <div className="mx-auto max-w-5xl">
            <Button className="h-13 w-full rounded-full py-3.5 text-[15px] shadow-lg" onClick={() => setCheckoutOpen(true)} data-testid="button-checkout-open">
              <PackageCheck className="h-5 w-5" />{t("grocery.checkout")} <span className="rounded-full bg-primary-foreground/20 px-2 tabular">{checked.length}</span>
            </Button>
          </div>
        </div>
      )}
      <CheckoutDialog open={checkoutOpen} onOpenChange={setCheckoutOpen} />
    </div>
  );
}

function GroceryRow({ item }: { item: GroceryItem }) {
  const { t, label, money } = useI18n();
  const upd = useUpdateGroceryItem();
  const del = useDeleteGroceryItem();
  const invalidate = useInvalidate();
  const done = { onSuccess: () => invalidate(getListGroceryItemsQueryKey()) };
  return (
    <div className="flex items-start gap-3 px-3.5 py-3" data-testid={`row-grocery-${item.id}`}>
      <button onClick={() => upd.mutate({ id: item.id, data: { checked: !item.checked } }, done)} disabled={upd.isPending} data-testid={`checkbox-grocery-${item.id}`}
        className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 transition-colors",
          item.checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")}>
        {item.checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("font-medium", item.checked && "text-muted-foreground line-through")}>{item.name}</span>
          <span className="shrink-0 text-sm tabular text-muted-foreground">{money(item.estimatedPrice)}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="chip tabular bg-muted text-foreground">{item.quantity} {item.unit}</span>
          <span className="chip bg-secondary text-secondary-foreground"><MapPin />{label("location", item.storageLocationHint)}</span>
          {item.neededForMeals.length > 0 && <span className="truncate text-xs text-muted-foreground">{t("grocery.for", { x: item.neededForMeals.slice(0, 2).join(", ") })}</span>}
        </div>
      </div>
      <button onClick={() => del.mutate({ id: item.id }, done)} disabled={del.isPending} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive" data-testid={`button-delete-grocery-${item.id}`} aria-label={t("common.delete")}>
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function CheckoutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, money } = useI18n();
  const { toast } = useToast();
  const checkout = useCheckoutGroceryItems();
  const invalidate = useInvalidate();
  const [store, setStore] = useState("");
  const [date, setDate] = useState(toISODate(new Date()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("grocery.checkoutTitle")}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{t("grocery.checkoutSub")}</p>
        <div className="grid gap-3">
          <div><Label>{t("form.store")} <span className="text-muted-foreground">({t("common.optional")})</span></Label><Input value={store} onChange={(e) => setStore(e.target.value)} data-testid="input-checkout-store" /></div>
          <div><Label>{t("form.purchased")}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-checkout-date" /></div>
        </div>
        <DialogFooter>
          <Button className="h-11 w-full rounded-full" disabled={checkout.isPending} data-testid="button-checkout"
            onClick={() => checkout.mutate({ data: { storeName: store || null, purchasedAt: date } }, {
              onSuccess: (r) => {
                invalidate(getListGroceryItemsQueryKey(), getListPantryProductsQueryKey(), getGetCookNowSuggestionsQueryKey());
                toast({ title: t("grocery.checkedOut", { n: r.lotsCreated, s: money(r.totalSpent) }) });
                onOpenChange(false);
              },
              onError: () => toast({ title: t("common.loadError"), variant: "destructive" }),
            })}>
            {checkout.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}{t("grocery.checkoutGo")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
