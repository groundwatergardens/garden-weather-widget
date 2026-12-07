// Ocean & coastal helpers: NDBC buoy parsing, tide curve, inversion / marine layer, fog spans.

export const PRESSURE_LEVELS = [1000, 975, 950, 925, 900, 850, 800, 700];

/** Parse an NDBC realtime2 .txt or .spec file. get(col) returns the newest non-missing value. */
export function parseNDBC(txt) {
  const lines = txt.split("\n").map((l) => l.trim()).filter(Boolean);
  const header = (lines[0] || "").replace(/^#/, "").trim().split(/\s+/);
  const rows = lines.filter((l) => !l.startsWith("#")).slice(0, 12).map((l) => l.split(/\s+/));
  const t = (r) => new Date(Date.UTC(+r[0], +r[1] - 1, +r[2], +r[3], +r[4]));
  const get = (col) => {
    const i = header.indexOf(col);
    if (i < 0) return null;
    for (const r of rows) if (r[i] != null && r[i] !== "MM") return { v: isNaN(+r[i]) ? r[i] : +r[i], time: t(r) };
    return null;
  };
  return { get, time: rows[0] ? t(rows[0]) : null };
}

/** NOAA hilo predictions → [{t: Date, v: number, type: 'H'|'L'}] */
export function parseTides(json) {
  return (json.predictions || []).map((p) => ({ t: new Date(p.t.replace(" ", "T")), v: +p.v, type: p.type }));
}

/** Cosine interpolation of tide height between successive extremes. */
export function tideAt(preds, at) {
  for (let i = 0; i < preds.length - 1; i++) {
    const a = preds[i], b = preds[i + 1];
    if (at >= a.t && at <= b.t) {
      const f = (at - a.t) / (b.t - a.t);
      return (a.v + b.v) / 2 + ((a.v - b.v) / 2) * Math.cos(Math.PI * f);
    }
  }
  return null;
}

/** Strongest temperature inversion in the column (metric in, metric out). */
export function inversionAt(h, i, elevation = 0) {
  const pts = [{ z: elevation + 2, t: h.temperature_2m?.[i] }];
  for (const p of PRESSURE_LEVELS) {
    const z = h[`geopotential_height_${p}hPa`]?.[i], t = h[`temperature_${p}hPa`]?.[i];
    if (z != null && t != null && z > pts[0].z + 20) pts.push({ z, t });
  }
  if (pts[0].t == null) pts.shift();
  pts.sort((a, b) => a.z - b.z);
  let best = null;
  for (let a = 0; a < pts.length - 1; a++) {
    if (pts[a + 1].t > pts[a].t) {
      let b = a + 1;
      while (b + 1 < pts.length && pts[b + 1].t >= pts[b].t) b++;
      const dT = pts[b].t - pts[a].t;
      if (!best || dT > best.dT) best = { base: pts[a].z, top: pts[b].z, dT, baseT: pts[a].t, topT: pts[b].t };
      a = b - 1;
    }
  }
  return best && best.dT >= 1 ? best : null;
}

/** Spans of hours (from index `from`, next `n`) where low cloud / fog is likely. */
export function fogSpans(h, from, n = 24) {
  const spans = [];
  let cur = null;
  for (let k = 0; k < n; k++) {
    const i = from + k;
    if (i >= h.time.length) break;
    const foggy = (h.cloud_cover_low?.[i] ?? 0) >= 75 || (h.visibility?.[i] ?? 1e9) < 1600;
    if (foggy && !cur) cur = { start: h.time[i], end: h.time[i], minVis: h.visibility?.[i] ?? null };
    else if (foggy) { cur.end = h.time[i]; if (h.visibility?.[i] != null) cur.minVis = Math.min(cur.minVis ?? 1e9, h.visibility[i]); }
    else if (cur) { spans.push(cur); cur = null; }
  }
  if (cur) spans.push(cur);
  return spans;
}

export const compass = (deg) =>
  deg == null ? "—" : ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round((deg % 360) / 22.5) % 16];
