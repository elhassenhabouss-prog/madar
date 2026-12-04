const DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(DIGITS.indexOf(c)));

const foldChar = (c: string): string => {
  if (/[ً-ٰٟـ]/.test(c)) return '';
  if ('أإآٱ'.includes(c)) return 'ا';
  if (c === 'ى') return 'ي';
  if (c === 'ة') return 'ه';
  if (c === 'ؤ') return 'و';
  if (c === 'ئ') return 'ي';
  if (c === 'œ' || c === 'Œ') return 'oe';
  return latinDigits(c).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
};

/** Search folding: Arabic spelling variants, diacritics, French accents and case all compare equal. */
export const fold = (s: string) => {
  let o = '';
  for (const c of s) o += foldChar(c);
  return o;
};

/** Folding that remembers where each folded character came from, so matches can be mapped back. */
export function foldMap(s: string) {
  let out = '';
  const map: number[] = [];
  let i = 0;
  for (const c of s) {
    const f = foldChar(c);
    for (let k = 0; k < f.length; k++) map.push(i);
    out += f;
    i += c.length;
  }
  map.push(s.length);
  return { out, map };
}

export function highlight(s: string, terms: string[]): { t: string; hit: boolean }[] {
  const { out, map } = foldMap(s);
  const marks = new Uint8Array(s.length);
  for (const q of terms) {
    if (!q) continue;
    for (let i = out.indexOf(q); i >= 0; i = out.indexOf(q, i + q.length)) marks.fill(1, map[i], map[i + q.length]);
  }
  const parts: { t: string; hit: boolean }[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i + 1;
    while (j < s.length && marks[j] === marks[i]) j++;
    parts.push({ t: s.slice(i, j), hit: !!marks[i] });
    i = j;
  }
  return parts;
}
