// Climate normals (1991–2020) and last-season comparisons from the Open-Meteo ERA5 archive.
// Fetched once and cached ~30 days. All values °F / inches.

const DAY = 864e5;
const iso = (d) => d.toISOString().slice(0, 10);
const doyFrom = (startIso, dIso) => Math.round((new Date(dIso + "T12:00Z") - new Date(startIso + "T12:00Z")) / DAY);

function pct(arr, p) {
  const a = arr.filter((v) => v != null).sort((x, y) => x - y);
  if (!a.length) return null;
  const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
}

/** Build water-year (Oct 1) cumulative rain curves and calendar-year GDD curves, and frost dates. */
export function computeDailyNormals(daily, todayStr) {
  const [ty, tm] = todayStr.split("-").map(Number);
  const curWY = tm >= 10 ? ty + 1 : ty; // water year label = year it ends
  const byYearRain = {}, byYearGdd = {}, firstFrost = [], lastFrost = [];
  const mx = daily.temperature_2m_max, mn = daily.temperature_2m_min, pr = daily.precipitation_sum;
  daily.time.forEach((t, i) => {
    const [y, m] = t.split("-").map(Number);
    const wy = m >= 10 ? y + 1 : y;
    const wyStart = `${wy - 1}-10-01`;
    const k = doyFrom(wyStart, t);
    (byYearRain[wy] ||= [])[k] = pr[i] ?? 0;
    const jan1 = `${y}-01-01`;
    const g = mx[i] != null && mn[i] != null ? Math.max(0, (Math.min(mx[i], 86) + Math.max(mn[i], 50)) / 2 - 50) : 0;
    (byYearGdd[y] ||= [])[doyFrom(jan1, t)] = g;
  });
  // frost dates per season (Jul 1 → Jun 30): first fall frost & last spring frost (≤32°F)
  const seasons = {};
  daily.time.forEach((t, i) => {
    if (mn[i] == null || mn[i] > 32) return;
    const [y, m] = t.split("-").map(Number);
    const s = m >= 7 ? y : y - 1;
    const rec = (seasons[s] ||= { first: null, last: null });
    if (m >= 7) { if (!rec.first) rec.first = t; } else rec.last = t;
  });
  const toCum = (arr) => { let c = 0; return Array.from({ length: arr.length }, (_, k) => (c += arr[k] ?? 0)); };
  const normalYears = (from, to) => Object.keys(byYearRain).map(Number).filter((y) => y >= from && y <= to);

  const rainCurves = {};
  for (const y of normalYears(1991, 2020)) rainCurves[y] = toCum(byYearRain[y]);
  const rainNormal = { p25: [], p50: [], p75: [] };
  for (let k = 0; k < 366; k++) {
    const vals = Object.values(rainCurves).map((c) => c[Math.min(k, c.length - 1)]);
    rainNormal.p25[k] = pct(vals, 0.25); rainNormal.p50[k] = pct(vals, 0.5); rainNormal.p75[k] = pct(vals, 0.75);
  }
  const rainNormalTotal = pct(Object.values(rainCurves).map((c) => c[c.length - 1]), 0.5);
  const lastWY = byYearRain[curWY - 1] ? toCum(byYearRain[curWY - 1]) : null;

  const gddCurves = Object.keys(byYearGdd).map(Number).filter((y) => y >= 1991 && y <= 2020).map((y) => toCum(byYearGdd[y]));
  const gddNormal = Array.from({ length: 366 }, (_, k) => pct(gddCurves.map((c) => c[Math.min(k, c.length - 1)]), 0.5));
  const lastYearGdd = byYearGdd[ty - 1] ? toCum(byYearGdd[ty - 1]) : null;

  const md = (t) => { const [, m, d] = t.split("-").map(Number); return m * 100 + d; };
  const firsts = Object.entries(seasons).filter(([s]) => s >= 1991 && s <= 2020).map(([, r]) => r.first).filter(Boolean);
  const lasts = Object.entries(seasons).filter(([s]) => s >= 1990 && s <= 2019).map(([, r]) => r.last).filter(Boolean);
  // median by day-of-season (Jul 1 based) so Dec/Jan sort correctly
  const sod = (t) => { const [y, m, d] = t.split("-").map(Number); return doyFrom(`${m >= 7 ? y : y - 1}-07-01`, t); };
  const medDate = (arr) => {
    if (!arr.length) return null;
    const v = pct(arr.map(sod), 0.5);
    const d = new Date(Date.UTC(2001, 6, 1) + Math.round(v) * DAY);
    return d.toLocaleDateString([], { month: "short", day: "numeric", timeZone: "UTC" });
  };
  const frostYears = Object.entries(seasons).filter(([s]) => s >= 1991 && s <= 2020).length;
  return {
    rainNormal, rainNormalTotal, lastWY, gddNormal, lastYearGdd,
    medianFirstFrost: medDate(firsts), medianLastFrost: medDate(lasts),
    frostFreeYears: 30 - Math.min(30, frostYears),
  };
}

/** Chill-hour curves (Nov 1 → Feb 28) for each of the last N winters. */
export function computeChillNormals(hourly, winters) {
  const curves = {};
  hourly.time.forEach((t, i) => {
    const [y, m] = t.split("-").map(Number);
    if (!(m >= 11 || m <= 2)) return;
    const cy = m >= 11 ? y : y - 1;
    if (!winters.includes(cy)) return;
    const k = doyFrom(`${cy}-11-01`, t.slice(0, 10));
    const tF = hourly.temperature_2m[i];
    const c = (curves[cy] ||= []);
    c[k] = (c[k] ?? 0) + (tF != null && tF >= 32 && tF <= 45 ? 1 : 0);
  });
  const cum = {};
  for (const [cy, arr] of Object.entries(curves)) { let c = 0; cum[cy] = Array.from({ length: 120 }, (_, k) => (c += arr[k] ?? 0)); }
  const ys = Object.keys(cum).map(Number).sort();
  const median = Array.from({ length: 120 }, (_, k) => pct(ys.map((y) => cum[y][k]), 0.5));
  const totals = ys.map((y) => cum[y][119]);
  return { median, last: cum[ys[ys.length - 1]] || null, lastWinter: ys[ys.length - 1], medianTotal: pct(totals, 0.5), years: ys.length };
}

export { doyFrom, iso };
