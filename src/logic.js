export const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate()+n); return iso(d); };
const serial = s => { const [y,m,d] = s.split("-").map(Number); return Date.UTC(y, m-1, d) / 864e5; };

export function isDue(r, date) {
  if (date < r.start || (r.end && date >= r.end)) return false;
  const gap = serial(date) - serial(r.start);
  if (r.repeat === "alternate") return gap % 2 === 0;
  if (r.repeat === "every") return gap % Math.max(1, r.n || 1) === 0;
  if (r.repeat === "weekdays") return (r.days || []).includes(parse(date).getDay());
  return true;
}

export const LEVELS = [[100,"🤩","l6"],[80,"😄","l5"],[60,"🙂","l4"],[40,"😐","l3"],[20,"😟","l2"],[0,"😢","l1"]];

export function dayStatus(resolutions, day = {}, date, today) {
  const due = resolutions.filter(r => isDue(r, date));
  if (day.pause) return { paused: true, due, emoji: "⏸️", cls: "paused" };
  const done = due.filter(r => day.done?.[r.id]).length;
  const pct = due.length ? Math.round(done / due.length * 100) : null;
  // Future days, and today before the first tick, get no face yet.
  if (pct === null || date > today || (date === today && done === 0)) return { due, done, pct: null, emoji: "", cls: "" };
  const [, emoji, cls] = LEVELS.find(([min]) => pct >= min);
  return { due, done, pct, emoji, cls };
}
