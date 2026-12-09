// Reading a recipe ingredient line: "250 g spanac" → {name: spanac, quantity: 250 g}.

const QTY = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?\s*(?:g|kg|ml|l|buc|bucăți|bucată|linguri|lingură|lingurițe|linguriță|căni|cană|felii|felie|căței|cățel|legături|legătură|vârf|praf)?\.?)\s+(.+)$/i;
export function fromLine(l: string) {
  const t = l.trim().replace(/^[-•*]\s*/, "");
  const m = t.match(QTY);
  return m ? { name: m[2].trim().toLowerCase(), quantity: m[1].trim() } : { name: t.toLowerCase(), quantity: "" };
}

