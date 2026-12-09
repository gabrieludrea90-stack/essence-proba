// Top-down illustrated plate for a dish. Colours and toppings come from the dish's name and ingredients,
// so the same dish always looks the same and similar dishes look related.
import { memo, useId, useMemo } from "react";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const LOOKS: Array<[string[], [string, string, string, string], string[]]> = [
  [["linte", "fasole", "naut", "ciuperc"], ["#9a5b2e", "#e8782a", "#f2d9a8", "#f3c98b"], ["grain", "slice", "chunk"]],
  [["dovleac", "morcov", "supa", "crema"], ["#e3842b", "#f4b961", "#fff1d6", "#f7d2a6"], ["swirl", "seed", "leaf"]],
  [["pastrav", "peste", "cod", "dorad", "somon", "sardin"], ["#d9a77a", "#f1cf3a", "#f7efe2", "#cfe3e8"], ["fish", "slice", "leaf"]],
  [["oua", "omleta"], ["#f0c84a", "#d9442f", "#fff3c4", "#f9d9a0"], ["egg", "slice", "leaf"]],
  [["paste", "rosii", "tomat"], ["#c75b33", "#e9b26a", "#f7d9b8", "#f3c4a8"], ["pasta", "leaf", "seed"]],
  [["iaurt", "ovaz", "terci", "banan"], ["#f4efe4", "#e7c14b", "#ffffff", "#e8dcc6"], ["slice", "grain", "seed"]],
  [["pui", "curcan", "bulgur", "orez", "quinoa"], ["#c9a466", "#4d9b4f", "#f2e2b8", "#d8e8c4"], ["grain", "floret", "chunk"]],
  [["broccoli", "spanac", "salata", "mazare", "legume", "verde"], ["#5b9a4a", "#9ccf6b", "#e3f0cf", "#d6e9c8"], ["floret", "leaf", "seed"]],
];
const rnd = (s: string) => { let h = 1779033703 ^ s.length; for (const c of s) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };

type Mode = "tile" | "wide" | "thumb" | "bare";
function build(title: string, ingredients: string[], mode: Mode, id: string) {
  const text = norm(title + " " + ingredients.join(" "));
  const look = LOOKS.find((l) => l[0].some((k) => text.includes(k))) ?? LOOKS[Math.floor(rnd(title)() * LOOKS.length)];
  const [b, a, l, t] = look[1];
  const rn = rnd(title);
  const W = 400, H = mode === "tile" ? 250 : mode === "wide" ? 225 : 400, cx = W / 2, cy = H / 2;
  const R0 = mode === "bare" ? 185 : mode === "thumb" ? 170 : mode === "wide" ? 88 : 96, Rf = R0 * 0.74, N = mode === "bare" ? 1.4 : 1;
  const pt = () => { const an = rn() * Math.PI * 2, rr = Math.sqrt(rn()) * Rf * 0.82; return [cx + Math.cos(an) * rr, cy + Math.sin(an) * rr]; };
  const COUNT: Record<string, number> = { grain: 46, seed: 22, slice: 7, chunk: 8, leaf: 7, floret: 7, egg: 2, fish: 1, swirl: 1, pasta: 12 };
  let top = "";
  for (const k of look[2]) for (let i = 0; i < Math.round(COUNT[k] * N); i++) {
    const [x, y] = pt(), rot = rn() * 360, s = (0.7 + rn() * 0.6) * (R0 / 185);
    if (k === "grain") top += `<ellipse cx="${x}" cy="${y}" rx="${3.2 * s}" ry="${1.8 * s}" transform="rotate(${rot} ${x} ${y})" fill="${l}" opacity=".9"/>`;
    else if (k === "seed") top += `<circle cx="${x}" cy="${y}" r="${2.6 * s}" fill="${i % 2 ? "#3d5a2c" : "#f7f1df"}"/>`;
    else if (k === "slice") top += `<g transform="translate(${x} ${y}) scale(${s})"><circle r="15" fill="${a}"/><circle r="10.5" fill="${l}" opacity=".55"/><circle r="4" fill="${a}"/></g>`;
    else if (k === "chunk") top += `<rect x="${x - 9 * s}" y="${y - 7 * s}" width="${18 * s}" height="${14 * s}" rx="${4 * s}" fill="${i % 2 ? a : l}" transform="rotate(${rot} ${x} ${y})"/>`;
    else if (k === "leaf") top += `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-14 0Q0-11 14 0Q0 11-14 0z" fill="#4f9a45"/><path d="M-12 0H12" stroke="#2f6d2d" stroke-width="1.4"/></g>`;
    else if (k === "floret") top += `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="2" width="6" height="12" rx="3" fill="#8cc06f"/><circle cx="-6" cy="-1" r="7" fill="#3f8a3f"/><circle cx="5" cy="-2" r="7.5" fill="#4d9b4f"/><circle cx="0" cy="-8" r="7" fill="#58a957"/></g>`;
    else if (k === "egg") top += `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s * 1.3})"><path d="M-30 4C-34-18-8-26 6-22S36-6 30 10-4 30-18 24-28 12-30 4z" fill="#fffaf0"/><circle cx="2" cy="1" r="12" fill="#f4b425"/></g>`;
    else if (k === "fish") top += `<g transform="translate(${cx} ${cy}) rotate(-20) scale(${R0 / 185})"><path d="M-90 0C-50-38 40-38 70 0C40 38-50 38-90 0z" fill="${b}"/><path d="M70 0l36-26v52z" fill="${b}"/><path d="M-60-6C-20-26 30-24 58-4" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none"/><circle cx="-70" cy="-6" r="5" fill="#2a1a10"/></g>`;
    else if (k === "swirl") top += `<path d="M${cx - Rf * 0.5} ${cy}a${Rf * 0.5} ${Rf * 0.5} 0 1 1 ${Rf * 0.5} ${Rf * 0.5}a${Rf * 0.33} ${Rf * 0.33} 0 1 1 ${Rf * 0.15} -${Rf * 0.6}" fill="none" stroke="${l}" stroke-width="${(7 * R0) / 185}" stroke-linecap="round" opacity=".85"/>`;
    else if (k === "pasta") top += `<path d="M${x - 22 * s} ${y}q${11 * s}-${14 * s} ${22 * s} 0t${22 * s} 0" fill="none" stroke="${l}" stroke-width="${7 * s}" stroke-linecap="round" transform="rotate(${rot} ${x} ${y})"/>`;
  }
  const bg = mode === "bare" ? "" : `<rect width="${W}" height="${H}" fill="${t}"/><g opacity=".2" stroke="#fff" stroke-width="18">${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 40 - 80} 0 L${i * 40 + H - 80} ${H}"/>`).join("")}</g>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="display:block;width:100%;height:100%"><defs><radialGradient id="f${id}" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="${l}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${b}"/></radialGradient><radialGradient id="p${id}" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e9e4d8"/></radialGradient><clipPath id="c${id}"><circle cx="${cx}" cy="${cy}" r="${Rf}"/></clipPath></defs>${bg}<ellipse cx="${cx + R0 * 0.06}" cy="${cy + R0 * 0.09}" rx="${R0}" ry="${R0 * 0.96}" fill="#000" opacity=".2"/><circle cx="${cx}" cy="${cy}" r="${R0}" fill="url(#p${id})"/><circle cx="${cx}" cy="${cy}" r="${Rf}" fill="url(#f${id})"/><g clip-path="url(#c${id})">${top}</g><path d="M${cx - R0 * 0.7} ${cy - R0 * 0.55}a${R0} ${R0} 0 0 1 ${R0 * 0.9} -${R0 * 0.35}" stroke="#fff" stroke-opacity=".8" stroke-width="${(6 * R0) / 185}" fill="none" stroke-linecap="round"/></svg>`;
}

export const Plate = memo(function Plate({ title, ingredients = [], mode = "tile", className }: { title: string; ingredients?: string[]; mode?: Mode; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const html = useMemo(() => build(title, ingredients, mode, id), [title, ingredients.join("|"), mode, id]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Ring showing how many ingredients are at home, e.g. 3/4. */
export function HaveRing({ have, total, className }: { have: number; total: number; className?: string }) {
  const p = total ? have / total : 0, C = 2 * Math.PI * 18;
  return (
    <svg viewBox="0 0 46 46" className={className} aria-label={`${have} din ${total} ingrediente în casă`}>
      <circle cx="23" cy="23" r="21" fill="rgba(255,255,255,.95)" />
      <circle cx="23" cy="23" r="18" fill="none" stroke="#e7e1d3" strokeWidth="4" />
      <circle cx="23" cy="23" r="18" fill="none" stroke={p === 1 ? "#43a865" : "#f2a516"} strokeWidth="4" strokeDasharray={`${C * p} ${C}`} transform="rotate(-90 23 23)" strokeLinecap="round" />
      <text x="23" y="27" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1b1d17">{have}/{total}</text>
    </svg>
  );
}


// The illustrated plate is the dish picture everywhere (real photos were tried and set aside).
export const dishPhoto = (_title: string): string | null => null;
export const DishImage = Plate;
