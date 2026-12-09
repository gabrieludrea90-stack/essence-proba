// Write or correct a recipe by hand: plain lines for ingredients and steps, as in Paprika or Crouton.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { type Recipe, type RecipeDraft, useCreateRecipe, useUpdateRecipe } from "@workspace/api-client-react";
import { DetailSheet, Field } from "@/components/detail-sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useKitchen, isSaved, type AnyRecipe } from "@/components/kitchen";

const QTY = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?\s*(?:g|kg|ml|l|buc|bucăți|bucată|linguri|lingură|lingurițe|linguriță|căni|cană|felii|felie|căței|cățel|legături|legătură|vârf|praf)?\.?)\s+(.+)$/i;
const toLine = (i: { name: string; quantity: string }) => (i.quantity ? `${i.quantity} ${i.name}` : i.name);
export function fromLine(l: string) {
  const t = l.trim().replace(/^[-•*]\s*/, "");
  const m = t.match(QTY);
  return m ? { name: m[2].trim().toLowerCase(), quantity: m[1].trim() } : { name: t.toLowerCase(), quantity: "" };
}

export function RecipeEditor({ recipe, open, onOpenChange }: { recipe?: AnyRecipe; open: boolean; onOpenChange: (o: boolean) => void }) {
  const k = useKitchen();
  const create = useCreateRecipe();
  const update = useUpdateRecipe();
  const blank: RecipeDraft = { title: "", description: "", prepMinutes: 30, servings: 4, isFasting: false, forBaby: true, isBreakfast: false, ingredients: [], steps: [], babyNote: "", source: "book" };
  const [f, setF] = useState(() => toForm(recipe ?? blank));
  useEffect(() => { if (open) setF(toForm(recipe ?? blank)); }, [open, recipe]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof typeof f>(key: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [key]: v }));

  const save = async () => {
    const data: RecipeDraft = {
      title: f.title.trim(), description: f.description.trim(), prepMinutes: Math.max(1, Number(f.prepMinutes) || 30), servings: Math.max(1, Number(f.servings) || 2),
      isFasting: f.isFasting, forBaby: f.forBaby, isBreakfast: f.isBreakfast,
      ingredients: f.ingredients.split("\n").map((l) => l.trim()).filter(Boolean).map(fromLine),
      steps: f.steps.split("\n").map((l) => l.trim().replace(/^\d+[.)]\s*/, "")).filter(Boolean), babyNote: f.babyNote.trim(),
      source: (recipe?.source as "book" | "ai") ?? "book",
    };
    const saved: Recipe = recipe && isSaved(recipe) ? await update.mutateAsync({ id: recipe.id, data }) : await create.mutateAsync({ data });
    k.refresh();
    toast(recipe && isSaved(recipe) ? "Rețeta e actualizată" : "Salvată în Rețete");
    k.open({ kind: "recipe", recipe: saved });
  };
  const pending = create.isPending || update.isPending;

  return (
    <DetailSheet open={open} onOpenChange={onOpenChange} title={recipe && isSaved(recipe) ? "Editează rețeta" : "Rețetă nouă"} tall
      left={<button className="text-[17px] text-primary" onClick={() => onOpenChange(false)}>Renunță</button>}
      right={<button className="text-[17px] font-semibold text-primary disabled:opacity-40" onClick={save} disabled={!f.title.trim() || pending}>{pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Salvează"}</button>}>
      <div className="space-y-5 pt-2">
        <Field label="Nume"><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="ex. Ciorbă de perișoare" autoCapitalize="sentences" /></Field>
        <Field label="Pe scurt"><Input value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="o propoziție, opțional" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minute"><Input inputMode="numeric" value={f.prepMinutes} onChange={(e) => set("prepMinutes", e.target.value.replace(/\D/g, ""))} /></Field>
          <Field label="Porții"><Input inputMode="numeric" value={f.servings} onChange={(e) => set("servings", e.target.value.replace(/\D/g, ""))} /></Field>
        </div>
        <div className="group-list">
          {([["isFasting", "De post"], ["forBaby", "Bună și pentru Iosif"], ["isBreakfast", "Pentru micul dejun"]] as const).map(([key, label]) => (
            <label key={key} className="row justify-between text-[16px]">{label}<Switch checked={f[key]} onCheckedChange={(v) => set(key, v)} /></label>
          ))}
        </div>
        <Field label="Ingrediente" hint="Câte unul pe rând, cu cantitatea în față: 250 g spanac">
          <Textarea rows={7} value={f.ingredients} onChange={(e) => set("ingredients", e.target.value)} placeholder={"500 g carne tocată\n1 ceapă\n2 linguri orez"} />
        </Field>
        <Field label="Pași" hint="Câte un pas pe rând">
          <Textarea rows={7} value={f.steps} onChange={(e) => set("steps", e.target.value)} placeholder={"Călește ceapa 5 minute.\nAdaugă…"} />
        </Field>
        <Field label="Pentru Iosif"><Textarea rows={2} value={f.babyNote} onChange={(e) => set("babyNote", e.target.value)} placeholder="cum se adaptează porția lui, opțional" /></Field>
      </div>
    </DetailSheet>
  );
}

function toForm(r: AnyRecipe) {
  return {
    title: r.title, description: r.description ?? "", prepMinutes: String(r.prepMinutes), servings: String(r.servings),
    isFasting: r.isFasting, forBaby: r.forBaby, isBreakfast: r.isBreakfast,
    ingredients: r.ingredients.map(toLine).join("\n"), steps: r.steps.join("\n"), babyNote: r.babyNote ?? "",
  };
}
