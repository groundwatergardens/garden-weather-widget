// v0.3 sections: personal station, orchard, irrigation zones, normals, creek & coho, fire & air,
// fog satellite, and Windows notifications.
import { TREES, diseaseRisk, DISEASE_LABEL } from "./trees.js";
import { DEFAULT_ZONES, zoneRuntimes } from "./zones.js";
import { autodetectHA, normalizeHA, normalizeAmbient, HA_ROLES } from "./station.js";
import { fosberg, ffwiLevel, aqiFromPM25, paCorrect, aqiCategory } from "./fire.js";
import { computeDailyNormals, computeChillNormals, doyFrom } from "./normals.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const stat = (k, v) => `<div class="stat"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;
const dayShort = (d) => new Date(d).toLocaleDateString([], { weekday: "short" });
const hourLabel = (d) => new Date(d).toLocaleTimeString([], { hour: "numeric" }).replace(/\s?(AM|PM)/, (m) => m.trim()[0].toLowerCase());
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? `${m} min` : `${Math.round(m / 60)} h`; };

export const NOTIFY_DEFAULTS = {
  enabled: true, quiet: true,
  frost: true, frostF: 32, trees: true, redflag: true, nwsSevere: true,
  rain: true, rainIn: 1.5, wind: true, windMph: 45, tide: true, tideFt: -0.5,
  mushroom: true, aqi: true, aqiMax: 100, creek: true, outage: true,
};
export const DEFAULT_GAUGES = "11460400 Lagunitas Creek @ Samuel P. Taylor";

/* ======================= FETCHING ======================= */
export async function fetchExtras(s, { getText, getJSON, invoke, todayStr }) {
  const jobs = {
    station: fetchStation(s, { getText, invoke }),
    normals: fetchNormals(s, todayStr, getJSON),
    creek: fetchCreek(s, getJSON),
    air: fetchAir(s, getJSON),
    outages: fetchOutages(s, getJSON),
  };
  const out = { errs: {} };
  await Promise.all(Object.entries(jobs).map(([k, p]) => p.then((v) => (out[k] = v)).catch((e) => { out.errs[k] = e.message || String(e); console.warn(k, e); })));
  return out;
}

export async function fetchStation(s, { getText, invoke }) {
  if (s.haUrl && s.haToken && invoke) {
    try {
      const states = JSON.parse(await invoke("fetch_local", { url: s.haUrl.replace(/\/$/, "") + "/api/states", token: s.haToken }));
      const map = s.haMap && Object.values(s.haMap).some(Boolean) ? s.haMap : autodetectHA(states);
      const st = normalizeHA(states, map);
      if (st) return st;
    } catch (e) { console.info("HA not reachable (away from home?)", e); }
  }
  if (s.awApiKey && s.awAppKey) {
    const devs = JSON.parse(await getText(`https://rt.ambientweather.net/v1/devices?applicationKey=${encodeURIComponent(s.awAppKey)}&apiKey=${encodeURIComponent(s.awApiKey)}`));
    const dev = (s.awMac && devs.find((d) => d.macAddress?.toLowerCase() === s.awMac.toLowerCase())) || devs[0];
    if (dev) return normalizeAmbient(dev);
  }
  return null;
}

async function fetchNormals(s, todayStr, getJSON) {
  const key = `gw.normals.v1:${(+s.lat).toFixed(2)},${(+s.lon).toFixed(2)}`;
  const cached = store.get(key, null);
  if (cached && Date.now() - cached.at < 30 * 864e5 && cached.forYear === todayStr.slice(0, 7)) return cached.data;
  if (cached && Date.now() - cached.at < 30 * 864e5) return cached.data;
  const y = new Date(todayStr + "T12:00"); y.setDate(y.getDate() - 1);
  const yesterday = y.toISOString().slice(0, 10);
  const base = `https://archive-api.open-meteo.com/v1/archive?latitude=${s.lat}&longitude=${s.lon}&timezone=auto&temperature_unit=fahrenheit&precipitation_unit=inch`;
  const [ty, tm] = todayStr.split("-").map(Number);
  const cy = tm >= 11 ? ty : ty - 1;
  const winters = [...Array(10).keys()].map((k) => cy - 10 + k);
  const hEnd = `${cy}-02-28` < yesterday ? `${cy}-02-28` : yesterday;
  const [daily, hourly] = await Promise.all([
    getJSON(`${base}&start_date=1990-07-01&end_date=${yesterday}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum`).then((j) => j.daily),
    getJSON(`${base}&start_date=${winters[0]}-11-01&end_date=${hEnd}&hourly=temperature_2m`).then((j) => j.hourly),
  ]);
  const data = { ...computeDailyNormals(daily, todayStr), chill: computeChillNormals(hourly, winters) };
  store.set(key, { at: Date.now(), data });
  return data;
}

function parseGauges(txt) {
  return String(txt || DEFAULT_GAUGES).split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [id, ...rest] = l.split(/\s+/); return { id: id.replace(/^USGS-/, ""), name: rest.join(" ") || id };
  }).slice(0, 3);
}

async function fetchCreek(s, getJSON) {
  const gauges = parseGauges(s.gauges);
  return Promise.all(gauges.map(async (g) => {
    const j = await getJSON(`https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items?f=json&skipGeometry=true&monitoring_location_id=USGS-${g.id}&parameter_code=00060&time=P14D&properties=time,value&limit=5000`);
    const pts = (j.features || []).map((f) => ({ t: new Date(f.properties.time), v: parseFloat(f.properties.value) }))
      .filter((p) => isFinite(p.v)).sort((a, b) => a.t - b.t);
    return { ...g, pts };
  }));
}

async function fetchAir(s, getJSON) {
  const om = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${s.lat}&longitude=${s.lon}&timezone=auto&forecast_days=3&current=us_aqi,pm2_5&hourly=us_aqi,pm2_5`);
  let pa = null;
  if (s.paKey) {
    try {
      const d = 0.06;
      const j = await getJSON(`https://api.purpleair.com/v1/sensors?fields=pm2.5_10minute,humidity,last_seen&location_type=0&max_age=3600&nwlat=${+s.lat + d}&nwlng=${+s.lon - d}&selat=${+s.lat - d}&selng=${+s.lon + d}`, { "X-API-Key": s.paKey });
      const fi = (n) => j.fields.indexOf(n);
      const vals = j.data.map((r) => paCorrect(r[fi("pm2.5_10minute")], r[fi("humidity")])).filter((v) => isFinite(v)).sort((a, b) => a - b);
      if (vals.length) pa = { n: vals.length, pm: vals[Math.floor(vals.length / 2)], aqi: aqiFromPM25(vals[Math.floor(vals.length / 2)]) };
    } catch (e) { console.warn("purpleair", e); }
  }
  return { om, pa };
}

async function fetchOutages(s, getJSON) {
  const url = "https://services.arcgis.com/BLN4oKB0N1YSgvY8/arcgis/rest/services/Power_Outages_(View)/FeatureServer/0/query" +
    `?where=1%3D1&geometry=${s.lon},${s.lat}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects` +
    "&distance=8&units=esriSRUnit_StatuteMile&outFields=UtilityCompany,StartDate,EstimatedRestoreDate,Cause,ImpactedCustomers,OutageType,OutageStatus&returnGeometry=false&f=json";
  const j = await getJSON(url);
  if (j.error) throw new Error(j.error.message || "outage query failed");
  return (j.features || []).map((f) => f.attributes);
}

/* ======================= STATION ======================= */
export function renderStation(st, ctx, configured) {
  const { imperial } = ctx;
  const T = (f) => imperial ? f : (f - 32) * 5 / 9, uT = imperial ? "°F" : "°C";
  const P = (v) => v == null ? "—" : imperial ? `${v.toFixed(2)}″` : `${(v * 25.4).toFixed(1)} mm`;
  const W = (v) => v == null ? "—" : `${Math.round(imperial ? v : v * 1.609)}`;
  const line = $("stationLine"), grid = $("stationStats");
  if (!st) {
    line.innerHTML = configured ? `<span class="badge ending">station offline</span> using model data` : `<span class="muted">Model data. Add your station in ⚙ for readings from your yard.</span>`;
    grid.innerHTML = ""; grid.classList.add("hidden");
    return;
  }
  const stale = st.time && Date.now() - st.time > 30 * 60e3;
  line.innerHTML = `<span class="badge ${stale ? "ending" : "peak"}">📡 ${esc(st.source)}</span> <span class="muted">${st.time ? ago(st.time) + " ago" : ""}</span>`;
  if (st.temp != null) {
    $("nowTemp").textContent = `${Math.round(T(st.temp))}°`;
    $("miniTemp").textContent = `${Math.round(T(st.temp))}°`;
  }
  grid.classList.remove("hidden");
  grid.innerHTML = [
    st.humidity != null && stat("Humidity (yard)", `${Math.round(st.humidity)}%`),
    st.wind != null && stat("Wind (yard)", `${W(st.wind)}${st.gust != null ? ` <span class="muted small">g${W(st.gust)}</span>` : ""} ${imperial ? "mph" : "km/h"}`),
    st.rainToday != null && stat("Rain today (gauge)", P(st.rainToday)),
    st.rainEvent != null && stat("Storm total", P(st.rainEvent)),
    st.rainRate != null && st.rainRate > 0 && stat("Rain rate", `${P(st.rainRate)}/h`),
    st.rainMonth != null && stat("Rain this month", P(st.rainMonth)),
    st.soilMoisture != null && stat("Soil moisture", `${Math.round(st.soilMoisture)}%`),
    st.soilTemp != null && stat("Soil temp", `${Math.round(T(st.soilTemp))}${uT}`),
  ].filter(Boolean).join("");
}

/* ======================= ORCHARD ======================= */
export function renderOrchard(ctx) {
  const { fc, hi, month, chillNow, cpNow, imperial, s } = ctx;
  const h = fc.hourly, d = fc.daily, t = ctx.t;
  const toF = (v) => imperial ? v : v * 9 / 5 + 32;
  const toIn = (v) => imperial ? v : v / 25.4;
  const fromF = (f) => imperial ? f : (f - 32) * 5 / 9;
  const uT = imperial ? "°F" : "°C";
  const hh = { time: h.time, tempF: h.temperature_2m.map((v) => v == null ? null : toF(v)), precip: h.precipitation.map((v) => v == null ? null : toIn(v)), rh: h.relative_humidity_2m || [] };
  const risk = diseaseRisk(hh, hi, month);
  const offset = +s.frostOffset || 0;
  const days = [...Array(7).keys()].map((k) => t + k).filter((i) => i < d.time.length);
  const lows = days.map((i) => ({ i, f: toF(d.temperature_2m_min[i]) - offset }));
  const coldest = lows.reduce((a, b) => (b.f < a.f ? b : a), lows[0]);

  const inBloomWindow = (tr) => tr.bloom && (month >= tr.bloom[0] - 1 && month <= tr.bloom[1]);
  const chips = (tr) => (tr.diseases || []).map((k) => {
    const r = risk[k]; if (!r) return "";
    if (k === "leafcurl") return r.level === "off" ? "" : `<span class="badge ${r.level === "window" ? "peak" : "soon"}" title="${esc(r.text)}">${DISEASE_LABEL[k]}: ${r.level === "window" ? "spray window" : "wait"}</span>`;
    if (k === "powdery" && !(month >= 4 && month <= 7)) return "";
    if ((k === "fireblight" || k === "brownrot") && !inBloomWindow(tr)) return "";
    const cls = r.level === "low" ? "soon" : r.level === "moderate" ? "ending" : "closed";
    return `<span class="badge ${cls}" title="${esc(r.text)}">${DISEASE_LABEL[k]}: ${r.level}</span>`;
  }).join("");

  const SC = 1000;
  const bar = (tr) => {
    const [lo, hiC] = tr.chill, W = 120, x = (v) => (Math.min(v, SC) / SC) * W;
    const met = chillNow >= lo;
    return `<svg class="tbar" viewBox="0 0 ${W} 12"><rect x="0" y="4" width="${W}" height="4" rx="2" fill="rgba(255,255,255,.07)"/>
      <rect x="${x(lo)}" y="2" width="${Math.max(2, x(hiC) - x(lo))}" height="8" rx="2" fill="#8db4d6" opacity=".25"><title>needs ${lo}–${hiC} h</title></rect>
      <rect x="0" y="4" width="${x(chillNow)}" height="4" rx="2" fill="${met ? "var(--good)" : "#8db4d6"}"/>
      <line x1="${x(chillNow)}" x2="${x(chillNow)}" y1="1" y2="11" stroke="var(--text)" stroke-width="1.2"/></svg>`;
  };
  const decid = TREES.filter((tr) => tr.chill).map((tr) => {
    const [lo, hiC] = tr.chill;
    const st = chillNow >= hiC ? `<span class="good">met ✓</span>` : chillNow >= lo ? `<span class="good">low end met</span>` : `${Math.round((chillNow / lo) * 100)}% <span class="muted">of ${lo}${hiC !== lo ? "–" + hiC : ""}</span>`;
    return `<details class="tree"><summary><span class="tn">${esc(tr.name)}</span>${bar(tr)}<span class="ts">${st}</span></summary>
      <div class="tchips">${chips(tr)}</div><div class="d">${esc(tr.note)}</div></details>`;
  }).join("");

  const thermo = (tr) => {
    const W = 120, lo = 18, hiT = 46, x = (v) => Math.max(0, Math.min(W, ((v - lo) / (hiT - lo)) * W));
    const danger = coldest.f <= tr.protect, watch = coldest.f <= tr.protect + 3;
    return `<svg class="tbar" viewBox="0 0 ${W} 12"><rect x="0" y="4" width="${W}" height="4" rx="2" fill="rgba(255,255,255,.07)"/>
      <rect x="0" y="4" width="${x(tr.protect)}" height="4" rx="2" fill="var(--warn)" opacity=".45"><title>damage below ~${Math.round(fromF(tr.protect))}${uT}</title></rect>
      <circle cx="${x(coldest.f)}" cy="6" r="3.5" fill="${danger ? "var(--warn)" : watch ? "var(--watch)" : "var(--good)"}" stroke="#161b17" stroke-width="1.5"><title>coldest forecast night ${Math.round(fromF(coldest.f))}${uT}${offset ? " (incl. yard offset)" : ""}</title></circle></svg>`;
  };
  const ever = TREES.filter((tr) => tr.protect != null).map((tr) => {
    const nights = lows.filter((l) => l.f <= tr.protect);
    const st = nights.length ? `<span class="bad">protect ${nights.map((l) => l.i === t ? "tonight" : dayShort(d.time[l.i] + "T12:00")).join(", ")}</span>`
      : coldest.f <= tr.protect + 3 ? `<span class="warnc">watch ${dayShort(d.time[coldest.i] + "T12:00")}</span>` : `<span class="good">OK</span>`;
    return `<details class="tree"><summary><span class="tn">${esc(tr.name)}</span>${thermo(tr)}<span class="ts">${st}</span></summary>
      <div class="d">${esc(tr.note)} Protect at ${Math.round(fromF(tr.protect))}${uT}.</div></details>`;
  }).join("");

  $("orchard").innerHTML = `
    <div class="sub">Chill so far: ${Math.round(chillNow)} h · ${cpNow.toFixed(1)} portions <span class="muted">(bar scale 0–1000 h, shaded = needed)</span></div>
    ${decid}
    <div class="sub">Frost-tender trees: coldest night this week ${Math.round(fromF(coldest.f))}${uT}${offset ? ` <span class="muted">(forecast −${offset}° yard offset)</span>` : ""}</div>
    ${ever}`;
  const protectNow = TREES.filter((tr) => tr.protect != null && lows.slice(0, 2).some((l) => l.f <= tr.protect));
  $("sumOrchard").textContent = protectNow.length ? `⚠ protect: ${protectNow.map((tr) => tr.name.split(" (")[0]).join(", ")}` : `${Math.round(chillNow)} chill h · trees OK`;
  return { protectNow, lows, risk };
}

/* ======================= IRRIGATION ======================= */
export function renderIrrigation(ctx) {
  const { d, t, imperial, month, s, station, past7 } = ctx;
  const toIn = (v) => imperial ? v : v / 25.4;
  const days = [...Array(7).keys()].map((k) => t + k).filter((i) => i < d.time.length);
  const sum = (idx, key) => idx.reduce((a, i) => a + (d[key][i] ?? 0), 0);
  const et7 = toIn(sum(days, "et0_fao_evapotranspiration")), rain7 = toIn(sum(days, "precipitation_sum"));
  const recent = station?.rainWeek != null ? station.rainWeek : toIn(sum(past7, "precipitation_sum"));
  const zones = (s.zones && s.zones.length ? s.zones : DEFAULT_ZONES);
  const rows = zoneRuntimes(zones, month, et7, rain7, recent);
  const max = Math.max(60, ...rows.map((r) => r.minutes));
  $("zones").innerHTML = rows.map((r) => {
    const label = r.kc === 0 ? `<span class="muted">off (${month >= 11 || month <= 2 ? "dormant" : "summer-dry"})</span>`
      : r.minutes === 0 ? `<span class="good">off</span> <span class="muted">rain covers it</span>`
      : `<b>${r.minutes} min</b> <span class="muted">/wk · ${r.sessions}× ${Math.round(r.minutes / r.sessions)} min</span>`;
    return `<div class="zone" title="Kc ${r.kc} · demand ${r.demand.toFixed(2)}″ · net need ${r.need.toFixed(2)}″ · ${r.rate}″/h @ ${Math.round(r.eff * 100)}%">
      <span class="zn">${esc(r.name)}</span>
      <svg viewBox="0 0 100 8" class="zbar"><rect width="100" height="8" rx="3" fill="rgba(255,255,255,.06)"/><rect width="${(r.minutes / max) * 100}" height="8" rx="3" fill="var(--rain)"/></svg>
      <span class="zl">${label}</span></div>`;
  }).join("") + `<div class="small muted" style="margin-top:4px">ET₀ ${et7.toFixed(2)}″ · forecast rain ${rain7.toFixed(2)}″ · last 7 d ${recent.toFixed(2)}″${station?.rainWeek != null ? " (gauge)" : ""}. Hover a zone for details.</div>`;
}

/* ======================= NORMALS ======================= */
export function renderNormals(ctx) {
  const { normals: n, byDate, wyStart, todayStr, imperial } = ctx;
  const el = $("seasonRainChart");
  if (!n) { el.innerHTML = ""; return null; }
  const IN = (v) => imperial ? v : v * 25.4, uP = imperial ? "″" : " mm";
  // This season cumulative by day since Oct 1 (inches)
  const toIn = (v) => imperial ? v : v / 25.4;
  const kToday = doyFrom(wyStart, todayStr);
  const cur = []; let acc = 0;
  for (let k = 0; k < kToday; k++) {
    const dt = new Date(new Date(wyStart + "T12:00Z").getTime() + k * 864e5).toISOString().slice(0, 10);
    acc += toIn(byDate[dt] ?? 0); cur.push(acc);
  }
  const W = 340, H = 92, L = 30, R = 8, TOP = 6, N = 365;
  const ymax = Math.max(n.rainNormal.p75[N - 1] ?? 0, n.lastWY?.[N - 1] ?? 0, acc) * 1.05 || 1;
  const x = (k) => L + (k / (N - 1)) * (W - L - R), y = (v) => TOP + (1 - v / ymax) * (H - TOP);
  const pathOf = (arr, n0 = arr.length) => arr.slice(0, n0).map((v, k) => v == null ? "" : `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const band = n.rainNormal.p75.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("") +
    n.rainNormal.p25.map((v, k) => [k, v]).reverse().map(([k, v]) => `L${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("") + "Z";
  const months = ["O", "N", "D", "J", "F", "M", "A", "M", "J", "J", "A", "S"];
  const mStarts = [0, 31, 61, 92, 123, 151, 182, 212, 243, 273, 304, 335];
  const normToDate = n.rainNormal.p50[Math.max(0, kToday - 1)] ?? 0;
  const pctN = normToDate > 0.05 ? Math.round((acc / normToDate) * 100) : null;
  const lastToDate = n.lastWY?.[Math.max(0, kToday - 1)];
  const ticks = [0, Math.round(ymax / 2 / 5) * 5 || Math.round(ymax / 2)].filter((v, i, a) => a.indexOf(v) === i);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H + 26}">
    <path d="${band}" fill="#8db4d6" opacity=".12"/>
    <path d="${pathOf(n.rainNormal.p50)}" fill="none" stroke="#8db4d6" stroke-width="1.4" stroke-dasharray="4 3" opacity=".8"/>
    ${n.lastWY ? `<path d="${pathOf(n.lastWY)}" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="1.5 2.5"/>` : ""}
    <path d="${pathOf(cur)}" fill="none" stroke="var(--rain)" stroke-width="2.2"/>
    ${cur.length ? `<circle cx="${x(cur.length - 1)}" cy="${y(acc)}" r="3.5" fill="var(--rain)" stroke="#161b17" stroke-width="2"/><text class="axis" x="${x(cur.length - 1) + 6}" y="${y(acc) - 4}" style="fill:var(--text)">${IN(acc).toFixed(imperial ? 1 : 0)}${uP}</text>` : ""}
    ${ticks.map((v) => `<text class="axis" x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${IN(v).toFixed(0)}</text>`).join("")}
    ${mStarts.map((k, i) => `<text class="axis" x="${x(k) + 2}" y="${H + 11}">${months[i]}</text>`).join("")}
    <line x1="${L}" x2="${W - R}" y1="${H}" y2="${H}" stroke="var(--line)"/>
    <g transform="translate(${L},${H + 24})"><line x1="0" x2="12" y1="-3" y2="-3" stroke="var(--rain)" stroke-width="2"/><text class="axis" x="15" y="0">this season</text>
      <line x1="72" x2="84" y1="-3" y2="-3" stroke="#8db4d6" stroke-dasharray="4 3"/><rect x="72" y="-6" width="12" height="6" fill="#8db4d6" opacity=".15"/><text class="axis" x="87" y="0">normal (middle 50%)</text>
      <line x1="185" x2="197" y1="-3" y2="-3" stroke="var(--muted)" stroke-dasharray="1.5 2.5"/><text class="axis" x="200" y="0">last season</text></g>
  </svg>`;
  return {
    pctN, normToDate, lastToDate, normalTotal: n.rainNormalTotal,
    stats: [
      stat("Rain vs normal to date", `<b>${pctN != null ? pctN + "%" : "—"}</b> <span class="muted small">normal ${IN(normToDate).toFixed(imperial ? 1 : 0)}${uP}${lastToDate != null ? ` · last yr ${IN(lastToDate).toFixed(imperial ? 1 : 0)}${uP}` : ""} · season normal ${IN(n.rainNormalTotal).toFixed(0)}${uP}</span>`),
      stat("Typical frost dates", `${n.medianFirstFrost ? `first ${n.medianFirstFrost}` : "rare"}${n.medianLastFrost ? ` · last ${n.medianLastFrost}` : ""} <span class="muted small">median 1991–2020</span>`),
    ],
  };
}

/* ======================= CREEK ======================= */
export function renderCreek(ctx) {
  const { creek, month } = ctx;
  const el = $("creek");
  if (!creek?.length) { el.innerHTML = `<span class="muted small">Creek data unavailable.</span>`; $("sumCreek").textContent = ""; return null; }
  const cohoSeason = month >= 11 || month <= 2;
  let pulseAny = false;
  const parts = creek.map((g) => {
    const p = g.pts; if (p.length < 4) return `<div class="small muted">${esc(g.name)}: no recent data</div>`;
    const now = p[p.length - 1], dayAgo = p.find((q) => q.t >= new Date(+now.t - 864e5)) || p[0];
    const last3 = p.filter((q) => q.t >= new Date(+now.t - 3 * 864e5));
    const prior = p.filter((q) => q.t < new Date(+now.t - 3 * 864e5));
    const peak3 = Math.max(...last3.map((q) => q.v)), base = prior.length ? Math.min(...prior.map((q) => q.v)) : Math.min(...p.map((q) => q.v));
    const pulse = peak3 >= Math.max(2 * base, 40);
    if (pulse) pulseAny = true;
    const ch = now.v - dayAgo.v;
    const W = 340, H = 70, L = 30, R = 8, TOP = 6;
    const vmin = Math.max(1, Math.min(...p.map((q) => q.v)) * 0.8), vmax = Math.max(...p.map((q) => q.v)) * 1.2;
    const lg = (v) => Math.log10(Math.max(v, vmin));
    const t0 = p[0].t, t1 = now.t;
    const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y = (v) => TOP + (1 - (lg(v) - lg(vmin)) / (lg(vmax) - lg(vmin))) * (H - TOP);
    const step = Math.max(1, Math.floor(p.length / 300));
    const path = p.filter((_, i) => i % step === 0 || i === p.length - 1).map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join("");
    const ticks = [1, 3, 10, 30, 100, 300, 1000, 3000, 10000].filter((v) => v >= vmin && v <= vmax);
    const days = []; for (let dd = new Date(t0); dd <= t1; dd.setDate(dd.getDate() + 1)) if (dd.getDate() % 3 === 0) days.push(new Date(dd));
    return `<div class="gauge"><div class="small"><b>${esc(g.name)}</b> <span class="muted">USGS ${esc(g.id)}</span></div>
      <div class="stats" style="margin:4px 0">${stat("Flow now", `<b>${now.v >= 100 ? Math.round(now.v) : now.v.toFixed(1)} cfs</b>`)}${stat("24 h change", `${ch >= 0 ? "↑" : "↓"} ${Math.abs(ch) >= 10 ? Math.round(Math.abs(ch)) : Math.abs(ch).toFixed(1)} cfs`)}${stat("14-day peak", `${Math.round(Math.max(...p.map((q) => q.v)))} cfs`)}</div>
      <svg viewBox="0 0 ${W} ${H + 14}"><path d="${path}L${x(t1)},${H}L${x(t0)},${H}Z" fill="var(--rain)" opacity=".12"/><path d="${path}" fill="none" stroke="var(--rain)" stroke-width="1.8"/>
        ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text class="axis" x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join("")}
        ${days.map((dd) => `<text class="axis" x="${x(dd)}" y="${H + 11}" text-anchor="middle">${dd.toLocaleDateString([], { month: "numeric", day: "numeric" })}</text>`).join("")}
        <circle cx="${x(now.t)}" cy="${y(now.v)}" r="3" fill="var(--rain)"/><text class="axis" x="${L + 4}" y="${TOP + 2}">cfs (log)</text></svg></div>`;
  });
  const flow = creek[0]?.pts?.at(-1)?.v;
  const coho = cohoSeason
    ? pulseAny ? { level: "good", icon: "🐟", title: "Flow pulse: coho likely moving upstream", body: "Adult coho run upstream on storm pulses. Spawning is often easiest to see 1–3 days after the peak, once the water clears. Peak spawning is mid-Dec to mid-Jan." }
      : flow != null && flow < 25 ? { level: "watch", icon: "🐟", title: "Low flow: coho waiting for rain", body: "Fish hold in Tomales Bay and the lower creek until storms raise the flow. Watch for the next pulse." }
      : { level: "info", icon: "🐟", title: "Coho spawning season", body: "Lagunitas coho spawn Nov–Feb, peaking mid-Dec to mid-Jan. Stay off gravel bars and keep dogs out of the creek." }
    : month >= 3 && month <= 5 ? { level: "info", icon: "🐟", title: "Smolt outmigration (spring)", body: "Juvenile coho and steelhead head to sea. Keep riparian shade and flows intact." } : null;
  el.innerHTML = (coho ? `<div class="tip-item ${coho.level}"><span>${coho.icon}</span><div><div class="t">${esc(coho.title)}</div><div class="b">${esc(coho.body)}</div></div></div>` : "") + parts.join("");
  $("sumCreek").textContent = flow != null ? `${flow >= 100 ? Math.round(flow) : flow.toFixed(1)} cfs${pulseAny && cohoSeason ? " · 🐟 pulse" : ""}` : "";
  return { pulse: pulseAny && cohoSeason, flow };
}

/* ======================= FIRE & AIR ======================= */
export function renderFire(ctx) {
  const { fc, t, hi, imperial, nws, air, outages, byDate, todayStr, month } = ctx;
  const h = fc.hourly, d = fc.daily;
  const toF = (v) => imperial ? v : v * 9 / 5 + 32, mph = (v) => imperial ? v : v / 1.609, toIn = (v) => imperial ? v : v / 25.4;
  // Fosberg per hour → daily max for 7 days
  const days = [...Array(7).keys()].map((k) => d.time[t + k]).filter(Boolean);
  const fwi = days.map((dt) => {
    let mx = 0, at = null;
    h.time.forEach((ht, i) => {
      if (!ht.startsWith(dt)) return;
      const v = fosberg(toF(h.temperature_2m[i]), h.relative_humidity_2m?.[i], mph(h.wind_gusts_10m?.[i] ?? h.wind_speed_10m?.[i] ?? 0) * 0.7);
      if (v != null && v > mx) { mx = v; at = ht; }
    });
    return { dt, v: mx, at };
  });
  const fNow = fosberg(toF(h.temperature_2m[hi]), h.relative_humidity_2m?.[hi], mph(h.wind_speed_10m?.[hi] ?? 0));
  // days since wetting rain (≥0.1")
  let since = 0;
  for (let k = 1; k < 200; k++) {
    const dd = new Date(todayStr + "T12:00"); dd.setDate(dd.getDate() - k);
    const v = byDate[dd.toISOString().slice(0, 10)];
    if (v == null) { since = null; break; }
    if (toIn(v) >= 0.1) { since = k - 1; break; }
    since = k;
  }
  const fireAlerts = (nws?.alerts || []).filter((a) => /red flag|fire weather|extreme fire/i.test(a.properties.event));
  const W = 340, H = 74, L = 10, R = 22, TOP = 14;
  const step = (W - L - R) / Math.max(1, fwi.length), bw = Math.min(30, step - 10);
  const y = (v) => TOP + (1 - Math.min(v, 80) / 80) * (H - TOP);
  const col = (v) => v >= 50 ? "var(--warn)" : v >= 30 ? "var(--watch)" : "var(--good)";
  const chart = `<svg viewBox="0 0 ${W} ${H + 14}">
    ${[30, 50].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--muted)" stroke-dasharray="3 3" opacity=".35"/><text class="axis" x="${W - 2}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join("")}
    ${fwi.map((f, k) => `<rect x="${L + step * k + (step - bw) / 2}" y="${y(f.v)}" width="${bw}" height="${H - y(f.v)}" rx="3" fill="${col(f.v)}" opacity=".75"><title>${dayShort(f.dt + "T12:00")}: peak FFWI ${Math.round(f.v)}${f.at ? " at " + hourLabel(f.at) : ""}</title></rect>
      <text class="axis" x="${L + step * k + step / 2}" y="${y(f.v) - 3}" text-anchor="middle" style="fill:var(--text)">${Math.round(f.v)}</text>
      <text class="axis" x="${L + step * k + step / 2}" y="${H + 11}" text-anchor="middle">${k === 0 ? "Today" : dayShort(f.dt + "T12:00")}</text>`).join("")}
    <line x1="${L}" x2="${W - R}" y1="${H}" y2="${H}" stroke="var(--line)"/></svg>`;

  // Air quality
  const om = air?.om, aqiNow = air?.pa?.aqi ?? om?.current?.us_aqi;
  const cat = aqiCategory(aqiNow);
  let aqChart = "";
  if (om?.hourly) {
    const start = om.hourly.time.findIndex((x) => x >= om.current.time.slice(0, 13));
    const idx = [...Array(72).keys()].map((k) => Math.max(0, start) + k).filter((i) => i < om.hourly.time.length);
    const vals = idx.map((i) => om.hourly.us_aqi[i] ?? 0);
    const vmax = Math.max(60, ...vals) * 1.1, AW = 340, AH = 40;
    const ax = (k) => 10 + (k / Math.max(1, idx.length - 1)) * (AW - 20), ay = (v) => 4 + (1 - v / vmax) * (AH - 4);
    aqChart = `<svg viewBox="0 0 ${AW} ${AH + 12}">
      ${[50, 100].filter((v) => v < vmax).map((v) => `<line x1="10" x2="${AW - 10}" y1="${ay(v)}" y2="${ay(v)}" stroke="${aqiCategory(v + 1).color}" stroke-dasharray="3 3" opacity=".4"/>`).join("")}
      <path d="${vals.map((v, k) => `${k ? "L" : "M"}${ax(k).toFixed(1)},${ay(v).toFixed(1)}`).join("")}" fill="none" stroke="${cat.color}" stroke-width="2"/>
      ${[0, 24, 48].filter((k) => k < idx.length).map((k) => `<text class="axis" x="${ax(k)}" y="${AH + 10}">${k === 0 ? "now" : dayShort(om.hourly.time[idx[k]])}</text>`).join("")}
    </svg>`;
  }
  const psps = (outages || []).filter((o) => /psps|public safety/i.test(`${o.Cause} ${o.OutageType}`));
  const outTxt = outages == null ? `<span class="muted">outage data unavailable</span>`
    : !outages.length ? `<span class="good">none within 8 mi</span>`
    : outages.slice(0, 3).map((o) => `${psps.includes(o) ? "⚡ <b>PSPS</b> " : ""}${esc(o.UtilityCompany || "")} · ${o.ImpactedCustomers ?? "?"} customers${o.Cause ? " · " + esc(o.Cause) : ""}${o.EstimatedRestoreDate ? " · est. " + new Date(o.EstimatedRestoreDate).toLocaleString([], { weekday: "short", hour: "numeric" }) : ""}`).join("<br>");

  const peak = fwi.reduce((a, b) => (b.v > a.v ? b : a), fwi[0] || { v: 0 });
  $("fire").innerHTML = `
    ${fireAlerts.map((a) => `<div class="tip-item warn"><span>🚩</span><div><div class="t">${esc(a.properties.event)}</div><div class="b">${esc(a.properties.headline || "")}</div></div></div>`).join("")}
    <div class="stats">${stat("Fire weather now (FFWI)", `<b>${fNow != null ? Math.round(fNow) : "—"}</b> <span class="muted small">${ffwiLevel(fNow)}</span>`)}
      ${stat("Days since 0.1″ rain", since != null ? `${since}` : "—")}
      ${stat("Season", month >= 11 || month <= 4 ? "wet season" : month >= 9 ? "<span class='warnc'>peak fire season</span>" : "fire season")}</div>
    <div class="sub">Peak fire weather index by day <span class="muted">(Fosberg: &lt;30 low · 30–50 elevated · 50+ high)</span></div>${chart}
    <div class="sub">Air quality</div>
    <div class="stats">${stat("AQI now", `<b style="color:${cat.color}">${aqiNow ?? "—"}</b> <span class="muted small">${cat.label}</span>`)}
      ${stat("Source", air?.pa ? `PurpleAir (${air.pa.n} sensors)` : "model (CAMS)")}
      ${stat("PM2.5", air?.pa ? `${air.pa.pm.toFixed(1)} µg/m³` : om?.current?.pm2_5 != null ? `${om.current.pm2_5.toFixed(1)} µg/m³` : "—")}</div>
    ${aqChart}
    <div class="sub">Power outages / PSPS nearby</div><div class="small">${outTxt}</div>
    <div class="small muted" style="margin-top:4px">PG&amp;E's 7-day PSPS outlook: pge.com/pspsweather</div>`;
  $("sumFire").textContent = `${fireAlerts.length ? "🚩 " + fireAlerts[0].properties.event + " · " : ""}FFWI ${Math.round(peak.v || 0)} · AQI ${aqiNow ?? "—"}${psps.length ? " · ⚡ PSPS" : ""}`;
  return { aqi: aqiNow, fireAlerts, outages: outages || [], psps };
}

/* ======================= SATELLITE ======================= */
const SAT = {
  geocolor: ["https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/psw/GEOCOLOR/GOES19-PSW-GEOCOLOR-600x600.gif", "https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/psw/GEOCOLOR/latest.jpg"],
  fog: ["https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/psw/DayNightCloudMicroCombo/GOES19-PSW-DayNightCloudMicroCombo-600x600.gif", "https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/psw/DayNightCloudMicroCombo/latest.jpg"],
};
export function setupSatellite() {
  const box = $("sat"), det = $("satDetails");
  if (!box || box.dataset.ready) return;
  box.dataset.ready = "1";
  box.innerHTML = `<div class="row" style="margin-bottom:4px"><button data-m="geocolor" class="satbtn">GeoColor</button><button data-m="fog" class="satbtn">Night fog / cloud</button><span class="muted small" style="margin-left:auto">click to zoom · drag to pan</span></div>
    <div class="satwrap"><img id="satImg" alt="GOES satellite loop" /></div><div class="small muted">NOAA GOES-East, Pacific Southwest sector. Updates every ~5 min.</div>`;
  const img = $("satImg");
  let mode = store.get("gw.satMode", "geocolor"), tryIdx = 0;
  const pan = store.get("gw.satPan", { z: 1, x: 0, y: 0 });
  const apply = () => { img.style.transform = `translate(${pan.x}px,${pan.y}px) scale(${pan.z})`; };
  const load = () => {
    tryIdx = 0;
    box.querySelectorAll(".satbtn").forEach((b) => b.classList.toggle("primary", b.dataset.m === mode));
    img.src = `${SAT[mode][0]}?t=${Math.floor(Date.now() / 600000)}`;
  };
  img.onerror = () => {
    tryIdx++;
    if (tryIdx < SAT[mode].length) img.src = `${SAT[mode][tryIdx]}?t=${Math.floor(Date.now() / 600000)}`;
    else if (mode !== "geocolor") { mode = "geocolor"; load(); }
    else { img.classList.add("hidden"); img.parentElement.insertAdjacentHTML("beforeend", `<div class="sat-msg small muted">Satellite imagery is unavailable right now (NOAA STAR CDN).</div>`); }
  };
  img.onload = () => { img.classList.remove("hidden"); img.parentElement.querySelector(".sat-msg")?.remove(); };
  box.querySelectorAll(".satbtn").forEach((b) => (b.onclick = () => { mode = b.dataset.m; store.set("gw.satMode", mode); load(); }));
  let drag = null, moved = false;
  img.addEventListener("pointerdown", (e) => { drag = { x: e.clientX - pan.x, y: e.clientY - pan.y }; moved = false; img.setPointerCapture(e.pointerId); });
  img.addEventListener("pointermove", (e) => { if (!drag || pan.z === 1) return; pan.x = e.clientX - drag.x; pan.y = e.clientY - drag.y; moved = true; apply(); });
  img.addEventListener("pointerup", (e) => {
    if (!moved) {
      if (pan.z === 1) { const r = img.getBoundingClientRect(); pan.z = 3; pan.x = -(e.clientX - r.left) * 2; pan.y = -(e.clientY - r.top) * 2; }
      else { pan.z = 1; pan.x = 0; pan.y = 0; }
      apply();
    }
    drag = null; store.set("gw.satPan", pan);
  });
  apply();
  const maybe = () => { if (det.open) load(); };
  det.addEventListener("toggle", maybe);
  setInterval(maybe, 15 * 60e3);
  maybe();
}

/* ======================= NOTIFICATIONS ======================= */
export function runNotifications(ctx, invoke) {
  const n = { ...NOTIFY_DEFAULTS, ...(ctx.s.notify || {}) };
  if (!n.enabled || !invoke) return [];
  const fired = store.get("gw.notified", {});
  for (const [k, ts] of Object.entries(fired)) if (Date.now() - ts > 10 * 864e5) delete fired[k];
  const hour = new Date().getHours(), quiet = n.quiet && (hour >= 22 || hour < 7);
  const out = [];
  const send = (key, title, body, urgent = false) => {
    if (fired[key]) return;
    if (quiet && !urgent) return;
    fired[key] = Date.now(); out.push(title);
    invoke("notify", { title, body }).catch((e) => console.warn("notify", e));
  };
  const { fc, hi, imperial, todayStr } = ctx;
  const h = fc.hourly, d = fc.daily;
  const toF = (v) => imperial ? v : v * 9 / 5 + 32, toIn = (v) => imperial ? v : v / 25.4, mph = (v) => imperial ? v : v / 1.609;
  const fmtT = (f) => imperial ? `${Math.round(f)}°F` : `${Math.round((f - 32) * 5 / 9)}°C`;
  const next36 = [...Array(36).keys()].map((k) => hi + k).filter((i) => i < h.time.length);
  const minF = Math.min(...next36.map((i) => toF(h.temperature_2m[i]))) - (+ctx.s.frostOffset || 0);

  if (n.frost && minF <= n.frostF) send(`frost:${todayStr}`, "🥶 Frost tonight", `Low near ${fmtT(minF)} in the yard. Cover tender plants and water dry soil this afternoon.`, true);
  if (n.trees && ctx.orchard?.protectNow?.length) {
    const names = ctx.orchard.protectNow.map((t) => t.name.split(" (")[0]);
    send(`trees:${todayStr}`, "🍋 Protect frost-tender trees", `${names.join(", ")}: forecast ${fmtT(minF)} in the next 36 h.`, true);
  }
  for (const a of ctx.nws?.alerts || []) {
    const p = a.properties;
    if (n.redflag && /red flag|fire weather watch/i.test(p.event)) send(`alert:${p.id || p.event + p.onset}`, `🚩 ${p.event}`, p.headline || "", true);
    else if (n.nwsSevere && /severe|extreme/i.test(p.severity)) send(`alert:${p.id || p.event + p.onset}`, `⚠️ ${p.event}`, p.headline || "", true);
  }
  if (n.rain) {
    let best = 0;
    for (let k = 0; k < 48; k++) { const s = [...Array(24).keys()].reduce((a, j) => a + toIn(h.precipitation[hi + k + j] ?? 0), 0); best = Math.max(best, s); }
    if (best >= n.rainIn) send(`rain:${todayStr}`, "🌧 Heavy rain ahead", `Up to ${best.toFixed(1)}″ in 24 h within the next two days. Check culverts, wattles and downspouts.`);
  }
  if (n.wind) {
    const g = Math.max(...[0, 1].map((k) => mph(d.wind_gusts_10m_max[ctx.t + k] ?? 0)));
    if (g >= n.windMph) send(`wind:${todayStr}`, "🌬 Strong wind", `Gusts to ${Math.round(g)} mph in the next two days. Secure shade cloth and stake young trees.`);
  }
  if (n.tide) for (const m of ctx.minusTides || []) if (m.v <= n.tideFt && m.t - Date.now() < 30 * 3600e3) send(`tide:${m.label}`, "🐚 Minus tide", `${m.v.toFixed(1)} ft at ${m.label}. Good for tidepooling and clamming.`);
  if (n.mushroom && ctx.forageTips?.some((x) => /flush/i.test(x.title))) send(`mush:${todayStr.slice(0, 8)}${Math.floor(+todayStr.slice(8) / 7)}`, "🍄 Mushroom flush likely", "Soaking rain over the last 2 weeks. Chanterelles and hedgehogs should appear within 1–2 weeks.");
  if (n.aqi && ctx.fire?.aqi != null && ctx.fire.aqi >= n.aqiMax) send(`aqi:${todayStr}`, "😷 Poor air quality", `AQI ${ctx.fire.aqi} (${aqiCategory(ctx.fire.aqi).label}).`, true);
  if (n.creek && ctx.creekRes?.pulse) send(`creek:${todayStr}`, "🐟 Creek flow pulse", `Lagunitas at ${Math.round(ctx.creekRes.flow)} cfs. Coho are likely moving upstream; spawning shows best 1–3 days after the peak.`);
  if (n.outage) for (const o of ctx.fire?.psps || []) send(`psps:${o.StartDate}`, "⚡ PSPS power shutoff nearby", `${o.ImpactedCustomers ?? "?"} customers affected${o.EstimatedRestoreDate ? ", est. restore " + new Date(o.EstimatedRestoreDate).toLocaleString() : ""}.`, true);
  store.set("gw.notified", fired);
  return out;
}

/* ======================= SETTINGS (extra fields) ======================= */
export function settingsHTML() {
  const roles = Object.entries(HA_ROLES).map(([k, label]) => `<label>${esc(label)}<input data-ha="${k}" list="haEntities" placeholder="sensor.…" /></label>`).join("");
  const nrow = (k, label, thr, unit) => `<div class="nrow"><label class="chk"><input type="checkbox" data-n="${k}" /> ${label}</label>${thr ? `<input type="number" step="any" data-nt="${thr}" class="nthr" /><span class="muted small">${unit}</span>` : ""}</div>`;
  return `
  <details class="inner" data-key="setStation"><summary>Personal weather station</summary>
    <p class="small muted">Home Assistant is used when you're on your home network. Away from home, the widget falls back to the Ambient Weather API, then to model data.</p>
    <label>Home Assistant URL <input id="setHaUrl" placeholder="http://homeassistant.local:8123" /></label>
    <label>Long-lived access token <input id="setHaToken" type="password" placeholder="HA profile → Security → Long-lived tokens" /></label>
    <div class="row"><button id="haDetect">Detect sensors</button><span id="haStatus" class="small muted"></span></div>
    <datalist id="haEntities"></datalist>
    <details class="inner"><summary>Sensor mapping</summary><div class="grid2">${roles}</div></details>
    <label>Ambient Weather API key <input id="setAwApi" type="password" /></label>
    <label>Ambient Weather application key <input id="setAwApp" type="password" placeholder="ambientweather.net → Account → API Keys" /></label>
    <label>Device MAC (optional) <input id="setAwMac" placeholder="first device if blank" /></label>
    <div class="row"><button id="awTest">Test station</button><span id="awStatus" class="small muted"></span></div>
  </details>
  <details class="inner" data-key="setYard"><summary>Yard, air &amp; creek</summary>
    <div class="grid2"><label>Frost offset °F <input id="setFrostOff" type="number" step="0.5" placeholder="3" /></label>
    <label>PurpleAir API key (optional) <input id="setPaKey" type="password" /></label></div>
    <label>Creek gauges (USGS id + name, one per line) <textarea id="setGauges" rows="2"></textarea></label>
  </details>
  <details class="inner" data-key="setZones"><summary>Irrigation zones</summary>
    <div id="zoneEdit"></div><div class="row"><button id="zoneAdd">+ zone</button><button id="zoneReset">Reset to defaults</button></div>
    <p class="small muted">Rate = applied inches/hour (drip ≈ 0.2–0.3, spray ≈ 1.5). Seasonal crop factors come from the zone type.</p>
  </details>
  <details class="inner" data-key="setNotify"><summary>Notifications</summary>
    ${nrow("enabled", "<b>Enable notifications</b>")}${nrow("quiet", "Quiet 10 pm–7 am (except frost/fire/PSPS)")}
    ${nrow("frost", "Frost tonight at or below", "frostF", "°F")}${nrow("trees", "Frost-tender trees need protecting")}
    ${nrow("redflag", "Red Flag / Fire Weather Watch")}${nrow("nwsSevere", "Other severe NWS alerts")}
    ${nrow("rain", "Heavy rain, 24 h total ≥", "rainIn", "in")}${nrow("wind", "Gusts ≥", "windMph", "mph")}
    ${nrow("tide", "Daylight minus tide ≤", "tideFt", "ft")}${nrow("mushroom", "Mushroom flush likely")}
    ${nrow("aqi", "AQI ≥", "aqiMax", "")}${nrow("creek", "Creek flow pulse (coho season)")}${nrow("outage", "PSPS / outage nearby")}
    <div class="row"><button id="notifyTest">Send test notification</button></div>
  </details>`;
}

export function fillSettings(s) {
  const v = (id, val) => { const e = $(id); if (e) e.value = val ?? ""; };
  v("setHaUrl", s.haUrl); v("setHaToken", s.haToken); v("setAwApi", s.awApiKey); v("setAwApp", s.awAppKey); v("setAwMac", s.awMac);
  v("setFrostOff", s.frostOffset ?? 3); v("setPaKey", s.paKey); v("setGauges", s.gauges ?? DEFAULT_GAUGES);
  document.querySelectorAll("[data-ha]").forEach((e) => (e.value = s.haMap?.[e.dataset.ha] || ""));
  const n = { ...NOTIFY_DEFAULTS, ...(s.notify || {}) };
  document.querySelectorAll("[data-n]").forEach((e) => (e.checked = !!n[e.dataset.n]));
  document.querySelectorAll("[data-nt]").forEach((e) => (e.value = n[e.dataset.nt]));
  renderZoneEdit(s.zones && s.zones.length ? s.zones : DEFAULT_ZONES);
}

function renderZoneEdit(zones) {
  $("zoneEdit").innerHTML = zones.map((z, i) => `<div class="zedit" data-i="${i}">
    <input class="zname" value="${esc(z.name)}" /><input class="zrate" type="number" step="0.05" value="${z.rate}" title="in/hr" />
    <select class="ztype">${DEFAULT_ZONES.map((dz, j) => `<option value="${j}" ${JSON.stringify(dz.kc) === JSON.stringify(z.kc) ? "selected" : ""}>${esc(dz.name)}</option>`).join("")}</select>
    <button class="zdel" title="remove">✕</button></div>`).join("");
  $("zoneEdit").querySelectorAll(".zdel").forEach((b) => (b.onclick = () => { b.parentElement.remove(); }));
}

export function readSettings(prev) {
  const g = (id) => $(id)?.value?.trim() ?? "";
  const haMap = {}; document.querySelectorAll("[data-ha]").forEach((e) => { if (e.value.trim()) haMap[e.dataset.ha] = e.value.trim(); });
  const notify = {}; document.querySelectorAll("[data-n]").forEach((e) => (notify[e.dataset.n] = e.checked));
  document.querySelectorAll("[data-nt]").forEach((e) => (notify[e.dataset.nt] = +e.value));
  const zones = [...document.querySelectorAll(".zedit")].map((r) => {
    const base = DEFAULT_ZONES[+r.querySelector(".ztype").value];
    return { ...base, name: r.querySelector(".zname").value || base.name, rate: +r.querySelector(".zrate").value || base.rate };
  });
  return { ...prev, haUrl: g("setHaUrl"), haToken: g("setHaToken"), haMap, awApiKey: g("setAwApi"), awAppKey: g("setAwApp"), awMac: g("setAwMac"),
    frostOffset: +g("setFrostOff") || 0, paKey: g("setPaKey"), gauges: $("setGauges")?.value || DEFAULT_GAUGES, zones, notify };
}

export function bindSettingsButtons({ invoke, getText }) {
  $("haDetect").onclick = async () => {
    $("haStatus").textContent = "Connecting…";
    try {
      const states = JSON.parse(await invoke("fetch_local", { url: $("setHaUrl").value.replace(/\/$/, "") + "/api/states", token: $("setHaToken").value }));
      $("haEntities").innerHTML = states.filter((s) => s.entity_id.startsWith("sensor.")).map((s) => `<option value="${esc(s.entity_id)}">${esc(s.attributes?.friendly_name || "")} (${esc(s.state)} ${esc(s.attributes?.unit_of_measurement || "")})</option>`).join("");
      const guess = autodetectHA(states);
      document.querySelectorAll("[data-ha]").forEach((e) => { if (!e.value && guess[e.dataset.ha]) e.value = guess[e.dataset.ha]; });
      $("haStatus").textContent = `Connected: ${states.length} entities. Check the mapping below.`;
    } catch (e) { $("haStatus").textContent = `Couldn't reach HA: ${e.message || e}`; }
  };
  $("awTest").onclick = async () => {
    $("awStatus").textContent = "Testing…";
    try {
      const st = await fetchStation(readSettings({}), { getText, invoke });
      $("awStatus").textContent = st ? `OK: ${st.source}, ${st.temp != null ? Math.round(st.temp) + "°F" : ""} ${st.rainToday != null ? "rain " + st.rainToday + "″" : ""}` : "No station data (check keys)";
    } catch (e) { $("awStatus").textContent = `Error: ${e.message || e}`; }
  };
  $("zoneAdd").onclick = () => { const cur = readSettings({}).zones; cur.push({ ...DEFAULT_ZONES[0], name: "New zone" }); renderZoneEdit(cur); };
  $("zoneReset").onclick = () => renderZoneEdit(DEFAULT_ZONES);
  $("notifyTest").onclick = () => invoke?.("notify", { title: "Garden Weather", body: "Notifications are working 🌿" });
}
