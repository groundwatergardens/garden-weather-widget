// Seasonal garden statistics: chill hours, chill portions (Dynamic Model), GDD, frost.

/** Chill season window containing / most recently before `todayStr`: Nov 1 → end of Feb. */
export function chillWindow(todayStr) {
  const [y, m] = todayStr.split("-").map(Number);
  const cy = m >= 11 ? y : y - 1;
  const start = `${cy}-11-01`, end = `${cy + 1}-02-28`;
  return { start, end, active: todayStr >= start && todayStr <= end };
}

/** Dynamic Model chill portions (Fishman et al. 1987, as in chillR). Input °C hourly. Returns cumulative array. */
export function chillPortions(tempsC) {
  const e0 = 4153.5, e1 = 12888.8, a0 = 139500, a1 = 2.567e18, slp = 1.6, tetmlt = 277;
  const aa = a0 / a1, ee = e1 - e0;
  const out = [];
  let x = 0, xiPrev = 0, total = 0;
  for (const c of tempsC) {
    if (c == null) { out.push(total); continue; }
    const tk = c + 273.15;
    const ftmprt = (slp * tetmlt * (tk - tetmlt)) / tk;
    const sr = Math.exp(ftmprt);
    const xi = sr / (1 + sr);
    const xs = aa * Math.exp(ee / tk);
    const ak1 = a1 * Math.exp(-e1 / tk);
    const s = x >= 1 ? x * (1 - xiPrev) : x;
    x = xs - (xs - s) * Math.exp(-ak1);
    if (x >= 1) total += x * xi;
    xiPrev = xi;
    out.push(total);
  }
  return out;
}

/**
 * Merge archive hourly + forecast hourly into one series over the chill window.
 * Returns { times[], tempsF[], nowIdx } where values after nowIdx are forecast.
 */
export function mergeHourly(archive, fcHourly, window, nowKey, toF) {
  const map = new Map();
  if (archive) archive.time.forEach((t, i) => { if (archive.temperature_2m[i] != null) map.set(t, toF(archive.temperature_2m[i])); });
  fcHourly.time.forEach((t, i) => {
    const v = fcHourly.temperature_2m[i];
    if (v == null) return;
    if (t > nowKey || !map.has(t)) map.set(t, toF(v));
  });
  const keys = [...map.keys()].filter((t) => t >= window.start && t <= window.end + "T23:59").sort();
  return { times: keys, tempsF: keys.map((k) => map.get(k)), nowIdx: keys.filter((k) => k <= nowKey).length - 1 };
}

/** Chill hours (32–45°F model), cumulative per hour. */
export function chillHoursCum(tempsF) {
  let c = 0;
  return tempsF.map((t) => (c += t >= 32 && t <= 45 ? 1 : 0));
}

/** GDD (base 50°F, cap 86°F, simple average method) cumulative per day. */
export function gddCum(maxF, minF) {
  let c = 0;
  return maxF.map((mx, i) => {
    const mn = minF[i];
    if (mx == null || mn == null) return c;
    const a = (Math.min(mx, 86) + Math.max(mn, 50)) / 2;
    return (c += Math.max(0, a - 50));
  });
}

/** Rough fruit chill requirements in chill hours (32–45°F) and portions. */
export const CHILL_BANDS = [
  { ch: 300, cp: 25, label: "Low", eg: "Anna & Dorsett apple, Santa Rosa plum, Royal Lee cherry, low-chill peaches" },
  { ch: 600, cp: 45, label: "Mid", eg: "Fuji & Gala apple, Blenheim apricot, Asian pears, most plums" },
  { ch: 900, cp: 60, label: "High", eg: "Bing cherry, Bartlett pear, Gravenstein, many European plums" },
];
