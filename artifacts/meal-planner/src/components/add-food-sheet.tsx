// Add foods by writing freely or photographing the receipt; AI reads them, you tick what to keep.
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, Sparkles, X } from "lucide-react";
import { type ParsedFood, useAiParseFood, useQuickAddFoods, getListPantryProductsQueryKey, getListGroceryItemsQueryKey } from "@workspace/api-client-react";
import { DetailSheet } from "@/components/detail-sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { aiErrorText } from "@/lib/kitchen";
import { useI18n } from "@/lib/i18n";
import { useInvalidate } from "@/lib/kit";

async function toJpegBase64(file: File): Promise<{ data: string; type: string }> {
  // Phone photos are large; shrink to 1600px so the upload is quick and the receipt stays legible.
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.85);
  return { data: url.split(",")[1], type: "image/jpeg" };
}

export function AddFoodSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { label } = useI18n();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [items, setItems] = useState<ParsedFood[] | null>(null);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [error, setError] = useState("");
  const parse = useAiParseFood();
  const add = useQuickAddFoods();
  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (open) { setText(""); setPhoto(null); setItems(null); setError(""); } }, [open]);

  const read = async () => {
    setError("");
    if (!text.trim() && !photo) { setError("Scrie ce ați cumpărat sau alege o poză cu bonul."); return; }
    try {
      const img = photo ? await toJpegBase64(photo) : null;
      const res = await parse.mutateAsync({ data: { text: text.trim(), ...(img ? { imageBase64: img.data, imageType: img.type } : {}) } });
      setItems(res.items); setKeep(res.items.map(() => true));
      if (!res.items.length) setError("N-am găsit alimente. Scrie-le altfel sau încearcă altă poză.");
    } catch (e) { setError(aiErrorText(e)); }
  };
  const save = async () => {
    const chosen = (items ?? []).filter((_, i) => keep[i]);
    if (!chosen.length) return;
    await add.mutateAsync({ data: { items: chosen } });
    qc.invalidateQueries({ queryKey: getListPantryProductsQueryKey() });
    invalidate(getListGroceryItemsQueryKey());
    onOpenChange(false);
  };

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title="Adaugă alimente"
      footer={items?.length ? (
        <Button className="h-12 w-full rounded-xl text-base" onClick={save} disabled={add.isPending || !keep.some(Boolean)}>
          {add.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Adaugă {keep.filter(Boolean).length} în stoc
        </Button>
      ) : (
        <Button className="h-12 w-full rounded-xl text-base" onClick={read} disabled={parse.isPending}>
          {parse.isPending ? <><Loader2 className="h-4 w-4 animate-spin" />Citesc…</> : <><Sparkles className="h-4 w-4" />Citește</>}
        </Button>
      )}>
      <h2 className="text-2xl font-semibold">Adaugă alimente</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">Scrie liber ce ați cumpărat sau ce aveți, ori fotografiază bonul. AI-ul pune fiecare produs la locul lui.</p>
      {!items ? (
        <>
          <Textarea ref={ta} autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={4} enterKeyHint="done"
            placeholder="ex. „2 kg cartofi, 10 ouă, lapte, piept de pui și un dovleac; a venit mama cu ceapă”" className="mt-4 resize-none bg-card" />
          <div className="mt-3 flex items-center gap-2">
            <Button variant="outline" className="h-10 rounded-lg" asChild>
              <label className="cursor-pointer"><Camera className="h-4 w-4" />{photo ? "Poză aleasă" : "Poză cu bonul"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
            </Button>
            {photo && <Button variant="ghost" size="icon" onClick={() => setPhoto(null)} aria-label="Scoate poza"><X className="h-4 w-4" /></Button>}
          </div>
        </>
      ) : (
        <ul className="ticket mt-4 divide-y divide-border overflow-hidden">
          {items.map((it, i) => (
            <li key={i}>
              <label className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
                <Checkbox checked={keep[i]} onCheckedChange={(c) => setKeep((k) => k.map((v, j) => (j === i ? c === true : v)))} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{it.name}</span>
                  <span className="block text-xs text-muted-foreground">{label("location", it.storageLocation)}{it.expiresInDays != null ? ` · expiră în ~${it.expiresInDays} zile` : ""}</span>
                </span>
                <span className="shrink-0 text-sm tabular text-muted-foreground">{it.quantity} {it.unit}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-3 text-sm text-destructive" role="alert">{error}</p>}
      {items && <Button variant="ghost" className="mt-2 w-full" onClick={() => setItems(null)}>Scrie din nou</Button>}
    </DetailSheet>
  );
}
