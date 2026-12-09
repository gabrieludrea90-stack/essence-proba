import { unitRo } from "@/lib/kitchen";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Search, SlidersHorizontal, Plus, ChevronRight, Archive, MapPin, X, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { AddFoodSheet } from "@/components/add-food-sheet";
import { useInvalidate } from "@/lib/kit";
import {
  useListPantryProducts, getListPantryProductsQueryKey,
  type ListPantryProductsParams, type ListPantryProductsExpiryFilter, type PantryProduct,
  useUpdatePantryProduct, getListGroceryItemsQueryKey,
} from "@workspace/api-client-react";
import { useI18n } from "@/lib/i18n";
import { CATEGORY_KEYS, LOCATION_KEYS, CategoryIcon, EmptyState, ErrorState, ExpiryBadge, PageHeader, Pill, SkeletonRows } from "@/lib/kit";
import { ProductFormDialog } from "@/components/product-forms";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function PantryPage() {
  const { t, label } = useI18n();
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<ListPantryProductsExpiryFilter>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const update = useUpdatePantryProduct();
  // Tapping the circle moves green → yellow → red → green; red also puts the product on the shopping list (server side).
  const cycle = async (p: PantryProduct) => {
    const next = ({ g: "y", y: "r", r: "g" } as const)[p.stockState];
    await update.mutateAsync({ id: p.id, data: { stockState: next } });
    qc.invalidateQueries({ queryKey: getListPantryProductsQueryKey() });
    if (next === "r") invalidate(getListGroceryItemsQueryKey());
  };

  const params: ListPantryProductsParams = {};
  if (search.trim()) params.search = search.trim();
  if (zone !== "all") params.storageLocation = zone;
  if (category !== "all") params.category = category;
  if (status !== "all") params.expiryFilter = status;
  const { data, isLoading, isError, refetch } = useListPantryProducts(params, { query: { queryKey: getListPantryProductsQueryKey(params) } });

  const groups = useMemo(() => {
    const g: Record<string, PantryProduct[]> = {};
    for (const p of data ?? []) (g[p.category] ??= []).push(p);
    return CATEGORY_KEYS.filter((c) => g[c]?.length).map((c) => [c, g[c].sort((a, b) => (a.nearestDaysUntilExpiry ?? 999) - (b.nearestDaysUntilExpiry ?? 999))] as const);
  }, [data]);
  const filterCount = (category !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0);
  const anyFilter = filterCount > 0 || zone !== "all" || !!search.trim();
  const clear = () => { setSearch(""); setZone("all"); setCategory("all"); setStatus("all"); };

  return (
    <div>
      <PageHeader title="Alimente" sub="Atinge cercul ca să schimbi starea: verde, galben, roșu. Ce e roșu ajunge pe listă."
        action={<div className="flex gap-2">
          <Button className="rounded-xl bg-[hsl(var(--honey))] font-semibold text-[#2a1a00] hover:bg-[hsl(var(--honey)/0.9)]" onClick={() => setAiOpen(true)}><Sparkles className="h-4 w-4" />Adaugă cu AI</Button>
          <Button variant="outline" size="icon" className="rounded-xl" onClick={() => setAddOpen(true)} aria-label="Adaugă manual" data-testid="button-add-product"><Plus className="h-4 w-4" /></Button>
        </div>} />

      <div className="sticky top-14 z-20 -mx-4 space-y-2.5 bg-background/90 px-4 pb-3 pt-1 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("pantry.search")} data-testid="input-pantry-search"
              className="h-11 w-full rounded-full border border-input bg-card pl-10 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-ring/40" />
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <button className={cn("relative grid h-11 w-11 shrink-0 place-items-center rounded-full border", filterCount ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card")} data-testid="button-pantry-filter" aria-label={t("pantry.filter")}>
                <SlidersHorizontal className="h-4 w-4" />
                {filterCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">{filterCount}</span>}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3 rounded-2xl">
              <div>
                <div className="label-tag mb-1.5 text-muted-foreground">{t("pantry.category")}</div>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger data-testid="select-pantry-category"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("pantry.allCategories")}</SelectItem>
                    {CATEGORY_KEYS.map((c) => <SelectItem key={c} value={c}>{label("category", c)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <div className="label-tag mb-1.5 text-muted-foreground">{t("pantry.status")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {([["all", t("pantry.allStatus")], ["expiring_soon", t("pantry.expiringSoon")], ["expired", t("pantry.expired")], ["low_stock", t("pantry.lowStock")]] as const).map(([v, l]) => (
                    <Pill key={v} active={status === v} onClick={() => setStatus(v)} testId={`pill-status-${v}`}>{l}</Pill>
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Select value={zone} onValueChange={setZone}>
            <SelectTrigger className="h-9 w-auto min-w-[10rem] rounded-full border-input bg-card text-sm font-medium" data-testid="select-pantry-zone"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {LOCATION_KEYS.map((l) => <SelectItem key={l} value={l}>{label("location", l)}</SelectItem>)}
            </SelectContent>
          </Select>
          {anyFilter && <button onClick={clear} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-muted-foreground" data-testid="button-clear-filters"><X className="h-3.5 w-3.5" />{t("pantry.clear")}</button>}
        </div>
      </div>

      <div className="mt-3">
        {isLoading ? <SkeletonRows n={6} h="h-16" /> : isError ? <ErrorState onRetry={() => refetch()} /> :
          groups.length === 0 ? (
            anyFilter
              ? <EmptyState icon={<Search className="h-7 w-7" />} title={t("pantry.noResults")} action={<Button variant="outline" className="rounded-full" onClick={clear}>{t("pantry.clear")}</Button>} />
              : <EmptyState icon={<Archive className="h-7 w-7" />} title={t("pantry.empty")} sub={t("pantry.emptySub")} action={<Button className="rounded-full" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" />{t("pantry.add")}</Button>} />
          ) : (
            <div className="space-y-6">
              {groups.map(([cat, items]) => (
                <section key={cat} className="rise">
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <h2 className="text-lg font-semibold">{label("category", cat)}</h2>
                    <span className="text-sm tabular text-muted-foreground">{items.length}</span>
                  </div>
                  <div className="ticket divide-y divide-border overflow-hidden">
                    {items.map((p) => (
                      <div key={p.id} className="flex items-center gap-1 pl-2">
                        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-full" onClick={() => cycle(p)}
                          aria-label={`${p.name}: ${({ g: "în stoc", y: "pe terminate", r: "terminat" })[p.stockState]}. Atinge ca să schimbi.`}>
                          <span className={cn("h-5 w-5 rounded-full ring-2 ring-offset-2 ring-offset-card",
                            p.stockState === "g" ? "bg-[hsl(var(--ok))] ring-[hsl(var(--ok)/0.25)]" : p.stockState === "y" ? "bg-[hsl(var(--warn))] ring-[hsl(var(--warn)/0.3)]" : "bg-destructive ring-destructive/25")} />
                        </Button>
                        <Link href={`/alimente/${p.id}`} data-testid={`link-product-${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-3.5 transition-colors hover:bg-muted/50">
                          <CategoryIcon category={p.category} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold leading-snug">{p.name}</div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="tabular whitespace-nowrap font-medium text-foreground">{p.totalActiveQuantity} {unitRo(p.unit)}</span>
                            <span aria-hidden>·</span><span className="truncate">{label("location", p.storageLocation)}</span>
                            {p.isLowStock && <span className="chip shrink-0 bg-destructive/10 text-destructive">{t("pantry.low")}</span>}
                          </div>
                        </div>
                        {p.nearestDaysUntilExpiry != null ? <ExpiryBadge days={p.nearestDaysUntilExpiry} short className="shrink-0" /> : <span className="shrink-0 text-xs text-muted-foreground">{t("pantry.noLots")}</span>}
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
      </div>
      <ProductFormDialog open={addOpen} onOpenChange={setAddOpen} />
      <AddFoodSheet open={aiOpen} onOpenChange={setAiOpen} />
    </div>
  );
}
