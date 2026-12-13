// Local-date helpers. Never use toISOString() for day keys: it is UTC and
// would put late-evening IST entries on the wrong day.
export function toDateStr(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromDateStr(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number) {
  const d = fromDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function prettyDate(s: string) {
  const today = toDateStr();
  if (s === today) return "Today";
  if (s === addDays(today, -1)) return "Yesterday";
  return fromDateStr(s).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function parseNum(s: string) {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}
