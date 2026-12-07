// Fire weather & air quality helpers.

/** Fosberg Fire Weather Index from °F, RH %, wind mph. 0–100. */
export function fosberg(tF, rh, windMph) {
  if (tF == null || rh == null || windMph == null) return null;
  const h = rh, T = tF;
  let m;
  if (h < 10) m = 0.03229 + 0.281073 * h - 0.000578 * h * T;
  else if (h <= 50) m = 2.22749 + 0.160107 * h - 0.01478 * T;
  else m = 21.0606 + 0.005565 * h * h - 0.00035 * h * T - 0.483199 * h;
  const x = m / 30;
  const eta = Math.max(0, 1 - 2 * x + 1.5 * x * x - 0.5 * x * x * x);
  return Math.min(100, (eta * Math.sqrt(1 + windMph * windMph)) / 0.3002);
}

export const ffwiLevel = (v) => v == null ? "—" : v >= 50 ? "high" : v >= 30 ? "elevated" : "low";

/** US EPA AQI from PM2.5 (µg/m³), 2024 breakpoints. */
export function aqiFromPM25(pm) {
  if (pm == null || !isFinite(pm)) return null;
  const c = Math.floor(pm * 10) / 10;
  const bp = [[0, 9, 0, 50], [9.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 125.4, 151, 200], [125.5, 225.4, 201, 300], [225.5, 500.4, 301, 500]];
  for (const [cl, ch, il, ih] of bp) if (c >= cl && c <= ch) return Math.round(((ih - il) / (ch - cl)) * (c - cl) + il);
  return 500;
}

/** EPA correction for PurpleAir (US-wide, low-concentration form). */
export const paCorrect = (pa, rh) => Math.max(0, 0.524 * pa - 0.0862 * (rh ?? 50) + 5.75);

export function aqiCategory(a) {
  if (a == null) return { label: "—", color: "var(--muted)" };
  if (a <= 50) return { label: "Good", color: "#8fcf7a" };
  if (a <= 100) return { label: "Moderate", color: "#e0c062" };
  if (a <= 150) return { label: "Unhealthy for sensitive groups", color: "#e79a5e" };
  if (a <= 200) return { label: "Unhealthy", color: "#e7645e" };
  if (a <= 300) return { label: "Very unhealthy", color: "#b37fd1" };
  return { label: "Hazardous", color: "#a0525e" };
}
