// Alimente: everything at home, what to use first on top, then by aisle. The dot is the state: tap it to go
// green → yellow → red; red puts the food on the list.
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { Plus, Receipt, Search, Refrigerator } from "lucide-react";
import { type PantryProduct, useListPantryProducts, useUpdatePantryProduct, getListPantryProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Page, Section, ListSkeleton, Empty, LoadError, AddMenu } from "@/components/page";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useKitchen } from "@/components/kitchen";
import { norm } from "@/lib/kitchen";
import { CATEGORY, CATEGORY_ORDER, LOCATION, PLACES, type Place, placeOf, amount, count, expiry, expiryTone } from "@/lib/ro";
import { cn } from "@/lib/utils";

const STATE_COLOR = { g: "hsl(var(--ok))", y: "hsl(var(--warn))", r: "hsl(var(--destructive))" } as const;
const STATE_WORD = { g: "în stoc", y: "pe terminate", r: "terminat" } as const;

export default function PantryPage() {
  const k = useKitchen();
  const { data, isLoading, isError, refetch } = useListPantryProducts({});
  const update = useUpdatePantryProduct();
  const [q, setQ] = useState("");
  const [place, setPlace] = useState<Place>("all");
  const [, go] = useLocation();

  const qc = useQueryClient();
  const cycle = async (p: PantryProduct) => {
    const next = ({ g: "y", y: "r", r: "g" } as const)[p.stockState];
    const prev = p.stockState;
    // The dot changes at once; the server confirms behind it (React Query optimistic update).
    qc.setQueryData<PantryProduct[]>(getListPantryProductsQueryKey({}), (old) => old?.map((x) => (x.id === p.id ? { ...x, stockState: next } : x)));
    await update.mutateAsync({ id: p.id, data: { stockState: next } });
    k.refresh();
    if (next === "r") toast(`${p.name}: terminat, e pe listă`, { action: { label: "Anulează", onClick: async () => { await update.mutateAsync({ id: p.id, data: { stockState: prev } }); k.refresh(); } } });
  };

  const products = data ?? [];
  const shown = products.filter((p) => (place === "all" || placeOf(p.storageLocation) === place) && (!q || norm(p.name + " " + (p.brand ?? "")).includes(norm(q))));
  const soon = shown.filter((p) => p.stockState !== "r" && p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry <= 3).sort((a, b) => (a.nearestDaysUntilExpiry ?? 0) - (b.nearestDaysUntilExpiry ?? 0));
  const groups = useMemo(() => CATEGORY_ORDER.map((c) => [c, shown.filter((p) => p.category === c && !soon.includes(p)).sort((a, b) => a.name.localeCompare(b.name, "ro"))] as const).filter(([, l]) => l.length), [shown, soon]);
  const soonAll = products.filter((p) => p.stockState !== "r" && p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry <= 3).length;

  return (
    <Page title="Alimente" sub={data ? `${count(products.filter((p) => p.stockState !== "r").length, "produs", "produse")} acasă${soonAll ? ` · ${soonAll} expiră curând` : ""}` : undefined}
      actions={<AddMenu label="Adaugă" icon={<Plus />} items={[
        { label: "Din bonul de cumpărături", icon: <Receipt />, onSelect: () => k.open({ kind: "add-food" }) },
        { label: "Un aliment", icon: <Plus />, onSelect: () => go("/alimente/nou") },
      ]} />}>
      <div className="-mt-2 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută un aliment" className="h-11 pl-10" />
        </div>
        <ToggleGroup type="single" value={place} onValueChange={(v) => v && setPlace(v as Place)} className="-mx-4 justify-start gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
          {PLACES.map(([key, l]) => <ToggleGroupItem key={key} value={key} variant="chip" size="chip" className="shrink-0">{l}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>

      {isError ? <LoadError onRetry={() => refetch()} /> : isLoading ? <ListSkeleton rows={6} /> : !products.length ? (
        <Empty icon={<Refrigerator />} title="Aici apare ce aveți în casă. Începe cu poza ultimului bon."
          action={<button className="text-[15px] font-medium text-primary" onClick={() => k.open({ kind: "add-food" })}>Adaugă cumpărăturile</button>} />
      ) : !shown.length ? (
        <Empty title="Nimic aici." action={<button className="text-[15px] font-medium text-primary" onClick={() => { setQ(""); setPlace("all"); }}>Arată tot</button>} />
      ) : (
        <>
          {soon.length > 0 && <Section title="De folosit curând"><List items={soon} onCycle={cycle} /></Section>}
          {groups.map(([c, items]) => <Section key={c} title={CATEGORY[c]}><List items={items} onCycle={cycle} /></Section>)}
        </>
      )}
    </Page>
  );
}

function List({ items, onCycle }: { items: PantryProduct[]; onCycle: (p: PantryProduct) => void }) {
  return (
    <div className="group-list" style={{ ["--sep" as string]: "52px" }}>
      {items.map((p) => (
        <div key={p.id} className="row gap-0 p-0">
          <button onClick={() => onCycle(p)} className="grid h-[56px] w-[52px] shrink-0 place-items-center" aria-label={`${p.name}: ${STATE_WORD[p.stockState]}. Atinge ca să schimbi.`}>
            <span className="h-3.5 w-3.5 rounded-full ring-[3px] ring-[hsl(var(--card))] [box-shadow:0_0_0_4px_color-mix(in_srgb,currentColor_22%,transparent)]" style={{ background: STATE_COLOR[p.stockState], color: STATE_COLOR[p.stockState] }} />
          </button>
          <Link href={`/alimente?aliment=${p.id}`} className="row-press flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 pr-4">
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-[16px]", p.stockState === "r" && "text-muted-foreground")}>{p.name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{p.stockState === "r" ? "terminat · pe listă" : `${amount(p.totalActiveQuantity, p.unit)} · ${LOCATION[p.storageLocation]}`}</span>
            </span>
            {p.stockState !== "r" && p.nearestDaysUntilExpiry !== null && (
              <span className={cn("shrink-0 text-[15px] tabular", expiryTone(p.nearestDaysUntilExpiry), (p.nearestDaysUntilExpiry ?? 9) <= 3 && "font-medium")}>{expiry(p.nearestDaysUntilExpiry)}</span>
            )}
          </Link>
        </div>
      ))}
    </div>
  );
}
