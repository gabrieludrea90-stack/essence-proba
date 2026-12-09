// Add what you bought: a photo of the receipt or a list written freely. The assistant reads it; you untick what to leave out.
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Camera, Loader2, Sparkles, X } from "lucide-react";
import { type ParsedFood, useAiParseFood, useQuickAddFoods } from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { aiErrorText } from "@/lib/kitchen";
import { LOCATION, amount, lei, count } from "@/lib/ro";
import { useKitchen } from "@/components/kitchen";

export async function toJpegBase64(file: File): Promise<{ data: string; type: string }> {
  // Phone photos are large; 1600 px keeps a receipt legible and the upload quick.
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return { data: c.toDataURL("image/jpeg", 0.85).split(",")[1], type: "image/jpeg" };
}

export function AddFoodSheet({ open, onOpenChange }: { photo?: boolean; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [items, setItems] = useState<ParsedFood[] | null>(null);
  const [store, setStore] = useState<string | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const parse = useAiParseFood();
  const add = useQuickAddFoods();
  useEffect(() => { if (open) { setText(""); setPhoto(null); setItems(null); setStore(null); } }, [open]);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);

  const read = async () => {
    try {
      const img = photo ? await toJpegBase64(photo) : null;
      const res = await parse.mutateAsync({ data: { text: text.trim(), ...(img ? { imageBase64: img.data, imageType: img.type } : {}) } });
      setItems(res.items); setKeep(res.items.map(() => true)); setStore(res.storeName ?? null);
      if (!res.items.length) toast("N-am găsit alimente. Scrie-le altfel sau încearcă altă poză.");
    } catch (e) { toast(aiErrorText(e)); }
  };
  const save = async () => {
    const chosen = (items ?? []).filter((_, i) => keep[i]);
    await add.mutateAsync({ data: { items: chosen, storeName: store } });
    k.refresh(); onOpenChange(false);
    toast(`În Alimente: ${count(chosen.length, "produs", "produse")}`);
  };
  const n = keep.filter(Boolean).length;
  const total = (items ?? []).reduce((a, it, i) => a + (keep[i] && it.price ? it.price : 0), 0);

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Adaugă cumpărăturile"
      footer={items?.length
        ? <Button size="lg" className="w-full" onClick={save} disabled={add.isPending || !n}>{add.isPending && <Loader2 className="animate-spin" />}Pune {count(n, "produs", "produse")} în Alimente</Button>
        : <Button size="lg" className="w-full" onClick={read} disabled={parse.isPending || (!text.trim() && !photo)}>{parse.isPending ? <><Loader2 className="animate-spin" />Citesc…</> : <><Sparkles />Citește</>}</Button>}>
      {!items ? (
        <div className="space-y-4 pt-1">
          <label className="surface flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden text-center">
            {photo ? <img src={preview} alt="Bonul ales" className="max-h-64 w-full object-contain" /> : <><Camera className="h-7 w-7 text-muted-foreground" /><span className="text-[15px] text-muted-foreground">Fotografiază bonul</span></>}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          {photo && <button className="mx-auto flex items-center gap-1 text-[15px] text-primary" onClick={() => setPhoto(null)}><X className="h-4 w-4" />Altă poză</button>}
          <div className="flex items-center gap-3 px-1 text-[13px] text-muted-foreground"><span className="h-px flex-1 bg-border" />sau scrie<span className="h-px flex-1 bg-border" /></div>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="2 kg cartofi, 10 ouă, lapte, un dovleac de la mama…" />
        </div>
      ) : (
        <div className="pt-1">
          {(store || total > 0) && <p className="mb-2 px-1 text-[13px] text-muted-foreground">{[store, total > 0 && lei(total)].filter(Boolean).join(" · ")}</p>}
          <ul className="group-list" style={{ ["--sep" as string]: "52px" }}>
            {items.map((it, i) => (
              <li key={i} className="row"><label className="flex w-full items-center gap-3">
                <Checkbox checked={keep[i]} onCheckedChange={(c) => setKeep((x) => x.map((v, j) => (j === i ? c === true : v)))} className="h-6 w-6 rounded-full" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{it.name}</span>
                  <span className="block text-[13px] text-muted-foreground">{LOCATION[it.storageLocation]}{it.expiresInDays != null ? ` · ține ~${count(it.expiresInDays, "zi", "zile")}` : ""}</span>
                </span>
                <span className="shrink-0 text-right text-[15px] tabular text-muted-foreground">{amount(it.quantity, it.unit)}{it.price ? <span className="block text-[13px]">{lei(it.price)}</span> : null}</span>
              </label></li>
            ))}
          </ul>
          <Button variant="ghost" className="mt-2 w-full" onClick={() => setItems(null)}>Înapoi</Button>
        </div>
      )}
    </DetailSheet>
  );
}
