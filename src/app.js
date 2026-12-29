import { GARDEN_CALENDAR, dynamicTips } from "./garden.js";
import { CATS, FORAGE, status as forageStatus, forageTips, FORAGE_RULES, inRange } from "./seasons.js";
import { fetchExtras, renderStation, renderOrchard, renderIrrigation, renderNormals, renderCreek, renderFire, setupSatellite, runNotifications, settingsHTML, fillSettings, readSettings, bindSettingsButtons } from "./extras.js";
import { chillWindow, chillPortions, mergeHourly, chillHoursCum, gddCum, CHILL_BANDS } from "./stats.js";
import { PRESSURE_LEVELS, parseNDBC, parseTides, tideAt, inversionAt, fogSpans, compass } from "./ocean.js";

const DEFAULTS = {
  name: "Woodacre, CA", lat: 38.0127, lon: -122.6458, units: "imperial",
  tide: "9415020",          // Point Reyes
  buoy: "46026",            // San Francisco, 18 nm W of the Gate
  clat: 37.909, clon: -122.686, // Bolinas — coast point for marine layer / fog
};
const REFRESH_MIN = 15;
const MINI = { w: 340, h: 64 };
const TAURI = window.__TAURI__;
if (!TAURI) document.body.classList.add("browser");

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let settings = { ...DEFAULTS, ...store.get("gw.settings", {}) };
let lastLoad = 0;

/* ---------------- weather codes ---------------- */
const WMO = {
  0: ["Clear", "☀️", "🌙"], 1: ["Mostly clear", "🌤️", "🌙"], 2: ["Partly cloudy", "⛅", "☁️"], 3: ["Overcast", "☁️", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Freezing fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"], 56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"], 66: ["Freezing rain", "🌧️"], 67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "🌨️"],
  80: ["Showers", "🌦️"], 81: ["Showers", "🌧️"], 82: ["Violent showers", "⛈️"], 85: ["Snow showers", "🌨️"], 86: ["Snow showers", "🌨️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm, hail", "⛈️"], 99: ["Thunderstorm, hail", "⛈️"],
};
const wx = (code, isDay = 1) => { const w = WMO[code] || ["—", "·"]; return { text: w[0], icon: !isDay && w[2] ? w[2] : w[1] }; };

/* ---------------- fetching (via Rust in the app, so no CORS limits) ---------------- */
const invoke = TAURI?.core ? (cmd, args) => TAURI.core.invoke(cmd, args) : null;
async function getText(url, headers) {
  if (TAURI?.core) {
    try { return await TAURI.core.invoke("fetch_text", { url, headers: headers || null }); }
    catch (e) { throw new Error(typeof e === "string" ? e : e?.message || String(e)); }
  }
  const r = await fetch(url, { headers: headers || {} });
  if (!r.ok) throw new Error(`${new URL(url).host} → HTTP ${r.status}`);
  return r.text();
}
const getJSON = async (url, headers) => JSON.parse(await getText(url, headers));
const unitParams = (imperial) => imperial ? "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch" : "";

function fetchForecast({ lat, lon, units }) {
  return getJSON("https://api.open-meteo.com/v1/forecast" +
    `?latitude=${lat}&longitude=${lon}&timezone=auto&past_days=7&forecast_days=7` +
    "&current=temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,precipitation,weather_code,is_day,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl" +
    "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,pressure_msl,soil_temperature_6cm,soil_moisture_3_to_9cm,is_day,cloud_cover_low,visibility,relative_humidity_2m,wind_speed_10m,wind_gusts_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max,wind_direction_10m_dominant,et0_fao_evapotranspiration,sunrise,sunset,daylight_duration,uv_index_max" +
    unitParams(units === "imperial"));
}

function waterYearStart(dateStr) { const [y, m] = dateStr.split("-").map(Number); return `${m >= 10 ? y : y - 1}-10-01`; }
function addDays(dateStr, n) { const d = new Date(dateStr + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

async function fetchArchive({ lat, lon, units }, todayStr) {
  const yesterday = addDays(todayStr, -1);
  const jan1 = `${todayStr.slice(0, 4)}-01-01`;
  const starts = [waterYearStart(todayStr), jan1, addDays(todayStr, -14)].sort();
  const u = unitParams(units === "imperial");
  const base = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&timezone=auto`;
  const cw = chillWindow(todayStr);
  const hEnd = cw.end < yesterday ? cw.end : yesterday;
  const [daily, hourly] = await Promise.all([
    getJSON(`${base}&start_date=${starts[0]}&end_date=${yesterday}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min${u}`).then((j) => j.daily),
    cw.start <= hEnd
      ? getJSON(`${base}&start_date=${cw.start}&end_date=${hEnd}&hourly=temperature_2m${u}`).then((j) => j.hourly).catch((e) => { console.warn("chill", e); return null; })
      : Promise.resolve(null),
  ]);
  return { daily, hourly };
}

async function fetchNWS({ lat, lon }) {
  const pt = `${(+lat).toFixed(4)},${(+lon).toFixed(4)}`;
  const [points, alerts] = await Promise.all([
    getJSON(`https://api.weather.gov/points/${pt}`),
    getJSON(`https://api.weather.gov/alerts/active?point=${pt}`).catch(() => ({ features: [] })),
  ]);
  const office = points.properties.gridId;
  let afd = null;
  try {
    const list = await getJSON(`https://api.weather.gov/products/types/AFD/locations/${office}`);
    const first = (list["@graph"] || [])[0];
    if (first) afd = await getJSON(`https://api.weather.gov/products/${first.id}`);
  } catch (e) { console.warn("AFD", e); }
  return { office, alerts: alerts.features || [], afd };
}

async function fetchOcean(s, todayStr) {
  const imperial = s.units === "imperial";
  const begin = addDays(todayStr, -1).replaceAll("-", "");
  const levels = PRESSURE_LEVELS.flatMap((p) => [`temperature_${p}hPa`, `geopotential_height_${p}hPa`]).join(",");
  const mlat = (+s.clat - 0.05).toFixed(3), mlon = (+s.clon - 0.15).toFixed(3); // a few miles offshore
  const jobs = {
    tides: getJSON("https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=garden_weather_widget" +
      `&datum=MLLW&station=${encodeURIComponent(s.tide)}&time_zone=lst_ldt&units=${imperial ? "english" : "metric"}&interval=hilo&format=json&begin_date=${begin}&range=216`)
      .then((j) => { if (j.error) throw new Error(j.error.message); return parseTides(j); }),
    buoy: getText(`https://www.ndbc.noaa.gov/data/realtime2/${encodeURIComponent(s.buoy)}.txt`).then(parseNDBC),
    spec: getText(`https://www.ndbc.noaa.gov/data/realtime2/${encodeURIComponent(s.buoy)}.spec`).then(parseNDBC),
    marine: getJSON(`https://marine-api.open-meteo.com/v1/marine?latitude=${mlat}&longitude=${mlon}&timezone=auto&forecast_days=6` +
      "&current=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature" +
      "&daily=wave_height_max,swell_wave_height_max,swell_wave_direction_dominant,swell_wave_period_max" +
      (imperial ? "&length_unit=imperial&temperature_unit=fahrenheit" : "")),
    coast: getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${s.clat}&longitude=${s.clon}&timezone=auto&forecast_days=2` +
      `&hourly=temperature_2m,cloud_cover_low,visibility,${levels}`),
  };
  const out = { errs: [] };
  await Promise.all(Object.entries(jobs).map(([k, p]) => p.then((v) => (out[k] = v)).catch((e) => out.errs.push(`${k}: ${e.message || e}`))));
  return out;
}

/* ---------------- helpers ---------------- */
const fmtTime = (d) => new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const shortTime = (d) => new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/:00/, "").replace(/\s?(AM|PM)/, (m) => m.trim()[0].toLowerCase());
const hourLabel = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric" }).replace(/\s?(AM|PM)/, (m) => m.trim()[0].toLowerCase());
const dayShort = (d) => new Date(d).toLocaleDateString([], { weekday: "short" });
const dur = (sec) => `${Math.floor(sec / 3600)}h ${Math.round((sec % 3600) / 60)}m`;
const stat = (k, v) => `<div class="stat"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;
const tipHTML = (x) => `<div class="tip-item ${x.level}"><span>${x.icon}</span><div><div class="t">${esc(x.title)}</div><div class="b">${esc(x.body)}</div></div></div>`;

function moon(date = new Date()) {
  const syn = 29.530588853;
  const age = (((date - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn + syn) % syn;
  const illum = Math.round((1 - Math.cos((2 * Math.PI * age) / syn)) / 2 * 100);
  const names = [["New moon", "🌑"], ["Waxing crescent", "🌒"], ["First quarter", "🌓"], ["Waxing gibbous", "🌔"], ["Full moon", "🌕"], ["Waning gibbous", "🌖"], ["Last quarter", "🌗"], ["Waning crescent", "🌘"]];
  const [name, icon] = names[Math.floor((age / syn) * 8 + 0.5) % 8];
  return { name, icon, illum };
}

/* ---------------- render ---------------- */
function render({ fc, season, chill, nws, ocean, ex }, live = false) {
  const imperial = settings.units === "imperial";
  const uT = imperial ? "°F" : "°C", uW = imperial ? "mph" : "km/h";
  const P = (v) => v == null ? "—" : imperial ? `${v.toFixed(2)}″` : `${v.toFixed(1)} mm`;
  const toIn = (v) => imperial ? v : v / 25.4;
  const toF = (v) => imperial ? v : v * 9 / 5 + 32;
  const c = fc.current, d = fc.daily, h = fc.hourly;
  const todayStr = c.time.slice(0, 10);
  const t = Math.max(0, d.time.indexOf(todayStr));
  let hi = h.time.indexOf(c.time.slice(0, 13) + ":00"); if (hi < 0) hi = 0;
  const month = +todayStr.slice(5, 7);
  const mini = {};

  if (imperial && fc.daily_units?.et0_fao_evapotranspiration === "mm") {
    d.et0_fao_evapotranspiration = d.et0_fao_evapotranspiration.map((v) => v == null ? v : v / 25.4);
  }

  $("placeName").textContent = settings.name;
  $("updated").textContent = `Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;

  /* Now */
  const w = wx(c.weather_code, c.is_day);
  $("nowIcon").textContent = w.icon;
  $("nowTemp").textContent = `${Math.round(c.temperature_2m)}°`;
  $("nowDesc").textContent = `${w.text} · feels ${Math.round(c.apparent_temperature)}°`;
  $("nowHiLo").innerHTML = `H ${Math.round(d.temperature_2m_max[t])}°<br>L ${Math.round(d.temperature_2m_min[t])}°`;
  const pNow = c.pressure_msl, pPrev = h.pressure_msl[hi - 3];
  const dp = pPrev != null ? pNow - pPrev : 0;
  const trend = Math.abs(dp) < 0.5 ? "steady" : dp > 0 ? `rising ↑${dp.toFixed(1)}` : `falling ↓${Math.abs(dp).toFixed(1)}`;
  const soilT = h.soil_temperature_6cm?.[hi], soilM = h.soil_moisture_3_to_9cm?.[hi];
  $("nowStats").innerHTML = [
    stat("Humidity", `${c.relative_humidity_2m}%`),
    stat("Dew point", `${Math.round(c.dew_point_2m)}${uT}`),
    stat("Wind", `${compass(c.wind_direction_10m)} ${Math.round(c.wind_speed_10m)}<span class="muted small"> g${Math.round(c.wind_gusts_10m)} ${uW}</span>`),
    stat("Pressure", `${Math.round(pNow)} hPa <span class="muted small">${trend}</span>`),
    stat("Soil 6 cm", soilT != null ? `${Math.round(soilT)}${uT}` : "—"),
    stat("Soil moisture", soilM != null ? `${Math.round(soilM * 100)}% vol` : "—"),
    stat("Cloud", `${c.cloud_cover}%`),
    stat("UV max", d.uv_index_max[t] != null ? d.uv_index_max[t].toFixed(0) : "—"),
    stat("Rain today", P(d.precipitation_sum[t])),
  ].join("");
  mini.icon = w.icon; mini.temp = Math.round(c.temperature_2m);
  mini.hilo = `${Math.round(d.temperature_2m_max[t])}/${Math.round(d.temperature_2m_min[t])}°`;
  mini.pop = Math.max(...h.precipitation_probability.slice(hi, hi + 24).map((x) => x ?? 0));

  renderHourly(h, hi, imperial, uT);

  /* Daily */
  const days = d.time.slice(t, t + 7).map((_, k) => t + k);
  const lo = Math.min(...days.map((i) => d.temperature_2m_min[i]));
  const hiT = Math.max(...days.map((i) => d.temperature_2m_max[i]));
  const span = Math.max(1, hiT - lo);
  $("daily").innerHTML = days.map((i) => {
    const dw = wx(d.weather_code[i]);
    const name = i === t ? "Today" : dayShort(d.time[i] + "T12:00");
    const l = ((d.temperature_2m_min[i] - lo) / span) * 100, r = ((d.temperature_2m_max[i] - lo) / span) * 100;
    const rain = d.precipitation_sum[i];
    return `<div class="day" title="${esc(dw.text)} · gusts ${Math.round(d.wind_gusts_10m_max[i])} ${uW} · ET₀ ${P(d.et0_fao_evapotranspiration[i])}">
      <span class="dn">${name}</span><span class="ic">${dw.icon}</span>
      <div class="range"><span class="lo">${Math.round(d.temperature_2m_min[i])}°</span>
        <div class="bar"><i style="left:${l}%;right:${100 - r}%"></i></div>
        <span>${Math.round(d.temperature_2m_max[i])}°</span></div>
      <div class="rain">${rain >= (imperial ? 0.01 : 0.2) ? P(rain) : ""}<div class="pop">${d.precipitation_probability_max[i] ?? 0}%</div></div>
    </div>`;
  }).join("");
  const wetDay = days.find((i) => (d.precipitation_probability_max[i] ?? 0) >= 50 && d.precipitation_sum[i] >= (imperial ? 0.1 : 2.5));
  $("sumForecast").textContent = `${w.text}, ${Math.round(c.temperature_2m)}° · ` +
    (wetDay != null ? `rain ${wetDay === t ? "today" : dayShort(d.time[wetDay] + "T12:00")} ${P(d.precipitation_sum[wetDay])}` : "dry week");

  /* Rain bookkeeping: archive + recent forecast-model days */
  const past7 = [...Array(7).keys()].map((k) => t - 1 - k).filter((i) => i >= 0);
  const byDate = {};
  if (season) season.time.forEach((x, i) => (byDate[x] = season.precipitation_sum[i]));
  past7.forEach((i) => { if (d.precipitation_sum[i] != null) byDate[d.time[i]] = d.precipitation_sum[i]; });
  const wyStart = waterYearStart(todayStr), from14 = addDays(todayStr, -14);
  const seasonTot = season ? Object.entries(byDate).filter(([k]) => k >= wyStart && k < todayStr).reduce((s, [, v]) => s + (v ?? 0), 0) : null;
  const rain14 = Object.entries(byDate).filter(([k]) => k >= from14 && k < todayStr).reduce((s, [, v]) => s + (v ?? 0), 0);

  /* Garden */
  const cal = GARDEN_CALENDAR[month];
  $("gardenMonth").textContent = new Date(todayStr + "T12:00").toLocaleDateString([], { month: "long" });
  $("gardenTheme").textContent = cal.theme;
  $("gardenTasks").innerHTML = cal.tasks.map((x) => `<li>${esc(x)}</li>`).join("");
  $("gardenBees").textContent = cal.bees;
  $("gardenBloom").textContent = cal.bloom.join(" · ");
  const tips = dynamicTips({ daily: d, t, hourly: h, hourIdx: hi, current: c, imperial, month });
  $("gardenTips").innerHTML = tips.map(tipHTML).join("");
  $("sumGarden").textContent = (tips.find((x) => x.level === "warn") || tips[0] || { title: cal.theme }).title;
  const sumIdx = (idx, key) => idx.reduce((s, i) => s + (d[key][i] ?? 0), 0);
  const rainPast = sumIdx(past7, "precipitation_sum"), rainNext = sumIdx(days, "precipitation_sum"), etNext = sumIdx(days, "et0_fao_evapotranspiration");
  $("water").innerHTML = [
    stat("Season rain (since Oct 1)", `${seasonTot != null ? P(seasonTot) : "—"} <span class="muted small">model est.</span>${season ? seasonSpark(byDate, wyStart, todayStr) : ""}`),
    stat("Rain last 7 d", P(rainPast)),
    stat("Rain next 7 d", P(rainNext)),
    stat("ET₀ next 7 d", `${P(etNext)} <span class="muted small">${rainNext >= etNext ? "surplus" : "deficit " + P(etNext - rainNext)}</span>`),
  ].join("");

  waterChart(d, t, imperial);
  let chillRes = { chNow: 0, cpNow: 0 };
  try { chillRes = renderSeasonStats({ fc, season, chill, todayStr, imperial, hi, d, t, toF, normals: ex?.normals }) || chillRes; } catch (e) { console.warn("season stats", e); }

  /* Alerts */
  const alertNames = [];
  if (nws) {
    renderNWS(nws);
    nws.alerts.forEach((a) => alertNames.push(a.properties.event));
  }
  tips.filter((x) => x.level === "warn").forEach((x) => alertNames.push(x.title));

  /* Ocean */
  const minusTides = ocean ? renderOcean(ocean, { imperial, d, nws, mini }) : [];

  /* v0.3 sections */
  const ctx = { s: settings, fc, d, h, t, hi, todayStr, month, imperial, byDate, wyStart, past7, nws, minusTides,
    station: ex?.station || null, normals: ex?.normals || null, creek: ex?.creek || null, air: ex?.air || null, outages: ex?.outages ?? null,
    chillNow: chillRes.chNow, cpNow: chillRes.cpNow };
  const safe = (name, fn) => { try { return fn(); } catch (e) { console.warn(name, e); return null; } };
  safe("station", () => renderStation(ctx.station, ctx, !!(settings.haUrl || settings.awApiKey)));
  safe("irrigation", () => renderIrrigation(ctx));
  const nr = safe("normals", () => renderNormals(ctx));
  if (nr) $("seasonStats").insertAdjacentHTML("afterbegin", nr.stats.join(""));
  ctx.orchard = safe("orchard", () => renderOrchard(ctx));
  ctx.creekRes = safe("creek", () => renderCreek(ctx));
  ctx.fire = safe("fire", () => renderFire(ctx));
  if (ctx.station?.temp != null) mini.temp = Math.round(imperial ? ctx.station.temp : (ctx.station.temp - 32) * 5 / 9);
  if (ctx.orchard?.protectNow?.length) alertNames.push(`Protect ${ctx.orchard.protectNow.map((x) => x.name.split(" (")[0]).join(", ")}`);
  if (ctx.fire?.psps?.length) alertNames.push("PSPS outage nearby");

  /* Foraging */
  ctx.forageTips = renderForage({ month, rain14In: toIn(rain14), rainNext7In: toIn(rainNext), soilF: soilT != null ? toF(soilT) : null, minusTides });

  if (live) safe("notify", () => runNotifications(ctx, invoke));

  /* Sky */
  const m = moon();
  const dl = d.daylight_duration[t], dlY = d.daylight_duration[t - 1];
  const dlDelta = dlY != null ? Math.round(((dl - dlY) / 60) * 10) / 10 : null;
  $("sky").innerHTML = [
    stat("Sunrise / set", `${fmtTime(d.sunrise[t])} · ${fmtTime(d.sunset[t])}`),
    stat("Day length", `${dur(dl)}${dlDelta != null ? ` <span class="muted small">${dlDelta >= 0 ? "+" : ""}${dlDelta}m</span>` : ""}`),
    stat("Moon", `${m.icon} ${m.name} <span class="muted small">${m.illum}%</span>`),
  ].join("");

  /* Compact bar */
  $("miniIcon").textContent = mini.icon;
  $("miniTemp").textContent = `${mini.temp}°`;
  $("miniHiLo").textContent = mini.hilo;
  $("miniRain").textContent = mini.pop >= 10 ? `💧${mini.pop}%` : "";
  $("miniAlert").classList.toggle("hidden", !alertNames.length);
  $("miniAlert").title = alertNames.join("\n");
  const l2 = [];
  if (alertNames.length) l2.push(`⚠ ${alertNames[0].replace(/ risk.*/, "")}`);
  if (mini.swell) l2.push(`🌊 ${mini.swell}`);
  if (mini.tide) l2.push(mini.tide);
  if (mini.fog) l2.push(mini.fog);
  $("miniL2").textContent = l2.join(" · ") || w.text;
}

function renderHourly(h, hi, imperial, uT) {
  const idx = [...Array(25).keys()].map((k) => hi + k).filter((i) => i < h.time.length);
  const W = 340, TOP = 64, GAP = 18, BAR = 30, PAD = 16;
  const temps = idx.map((i) => h.temperature_2m[i]);
  const tmin = Math.min(...temps), tmax = Math.max(...temps), tr = Math.max(1, tmax - tmin);
  const x = (k) => PAD + (k / (idx.length - 1)) * (W - PAD * 2);
  const y = (v) => 14 + (1 - (v - tmin) / tr) * (TOP - 24);
  const path = temps.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const area = `${path}L${x(idx.length - 1)},${TOP}L${x(0)},${TOP}Z`;
  const bw = (W - PAD * 2) / idx.length - 2, by = TOP + GAP;
  const bars = idx.map((i, k) => {
    const p = h.precipitation_probability[i] ?? 0, bh = Math.max(p ? 2 : 0, (p / 100) * BAR);
    return `<rect x="${(x(k) - bw / 2).toFixed(1)}" y="${(by + BAR - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="var(--rain)" opacity="${0.35 + p / 160}"/>`;
  }).join("");
  const maxK = temps.indexOf(tmax), minK = temps.indexOf(tmin);
  const labels = idx.map((i, k) => k % 6 === 0 ? `<text class="axis" x="${x(k)}" y="${by + BAR + 12}" text-anchor="middle">${k === 0 ? "now" : hourLabel(h.time[i])}</text>` : "").join("");
  $("hourly").innerHTML = `<svg viewBox="0 0 ${W} ${by + BAR + 16}">
    <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent-2)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent-2)" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#tg)"/><path d="${path}" fill="none" stroke="var(--accent-2)" stroke-width="2" stroke-linejoin="round"/>
    <text class="axis" x="${x(maxK)}" y="${y(tmax) - 5}" text-anchor="middle" style="fill:var(--text)">${Math.round(tmax)}°</text>
    <text class="axis" x="${x(minK)}" y="${y(tmin) + 13}" text-anchor="middle">${Math.round(tmin)}°</text>
    <text class="axis" x="${PAD}" y="${by - 4}">Rain chance</text>
    <line x1="${PAD}" x2="${W - PAD}" y1="${by + BAR}" y2="${by + BAR}" stroke="var(--line)"/>
    ${bars}${labels}
    <line class="hx" y1="6" y2="${by + BAR}" stroke="var(--muted)" stroke-dasharray="2 2" opacity="0"/>
    <circle class="hd" r="3.5" fill="var(--accent-2)" stroke="#161b17" stroke-width="2" opacity="0"/>
  </svg><div class="tip hidden"></div>`;
  hover($("hourly"), W, idx.length, PAD, (k) => y(temps[k]), (k) => {
    const i = idx[k], pr = h.precipitation[i];
    return `<b>${k === 0 ? "Now" : hourLabel(h.time[i])}</b> · ${Math.round(temps[k])}${uT} · ${h.precipitation_probability[i] ?? 0}%${pr ? ` · ${imperial ? pr.toFixed(2) + "″" : pr.toFixed(1) + " mm"}` : ""}`;
  });
}

/** Shared crosshair + tooltip for the small SVG charts. */
function hover(el, W, n, PAD, yAt, label) {
  const s = el.querySelector("svg"), tip = el.querySelector(".tip"), hx = s.querySelector(".hx"), hd = s.querySelector(".hd");
  const xAt = (k) => PAD + (k / (n - 1)) * (W - PAD * 2);
  s.addEventListener("pointermove", (ev) => {
    const r = s.getBoundingClientRect(), sx = ((ev.clientX - r.left) / r.width) * W;
    const k = Math.max(0, Math.min(n - 1, Math.round(((sx - PAD) / (W - PAD * 2)) * (n - 1))));
    hx.setAttribute("x1", xAt(k)); hx.setAttribute("x2", xAt(k)); hx.setAttribute("opacity", 1);
    hd.setAttribute("cx", xAt(k)); hd.setAttribute("cy", yAt(k)); hd.setAttribute("opacity", 1);
    tip.innerHTML = label(k); tip.classList.remove("hidden");
    tip.style.left = `${Math.min(r.width - 70, Math.max(70, (xAt(k) / W) * r.width))}px`; tip.style.top = "-6px";
  });
  s.addEventListener("pointerleave", () => { tip.classList.add("hidden"); hx.setAttribute("opacity", 0); hd.setAttribute("opacity", 0); });
}

/* ---------------- Ocean ---------------- */
function renderOcean(o, { imperial, d, nws, mini }) {
  const uL = imperial ? "ft" : "m", uT = imperial ? "°F" : "°C";
  const M2L = (m) => imperial ? m * 3.281 : m;           // buoy meters → display length
  const C2T = (cv) => imperial ? cv * 9 / 5 + 32 : cv;    // buoy °C → display temp
  const MS2W = (v) => imperial ? v * 2.237 : v * 3.6;     // buoy m/s → mph or km/h
  const now = new Date();
  const summary = [];
  $("oceanErr").classList.toggle("hidden", !o.errs.length);
  $("oceanErr").textContent = o.errs.length ? `Some coastal data unavailable (${o.errs.join("; ")})` : "";

  /* Tides */
  let minus = [];
  if (o.tides?.length) {
    const preds = o.tides;
    $("tideStation").textContent = `· NOAA ${settings.tide}`;
    const W = 340, H = 64, PAD = 16, start = new Date(now - 3 * 3600e3), hours = 27, n = hours * 4 + 1;
    const pts = [...Array(n).keys()].map((k) => { const at = new Date(+start + k * 900e3); return { at, v: tideAt(preds, at) }; }).filter((p) => p.v != null);
    if (pts.length > 2) {
      const vs = pts.map((p) => p.v), vmin = Math.min(...vs, 0), vmax = Math.max(...vs), vr = Math.max(0.5, vmax - vmin);
      const x = (k) => PAD + (k / (pts.length - 1)) * (W - PAD * 2);
      const y = (v) => 10 + (1 - (v - vmin) / vr) * (H - 20);
      const path = pts.map((p, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
      const nowK = Math.round((now - start) / 900e3);
      const ext = preds.filter((p) => p.t >= pts[0].at && p.t <= pts[pts.length - 1].at).map((p) => {
        const k = (p.t - pts[0].at) / 900e3;
        return `<circle cx="${x(k)}" cy="${y(p.v)}" r="2.5" fill="var(--rain)"/><text class="axis" x="${x(k)}" y="${p.type === "H" ? y(p.v) - 5 : y(p.v) + 12}" text-anchor="middle">${p.v.toFixed(1)}</text>`;
      }).join("");
      const zero = vmin < 0 ? `<line x1="${PAD}" x2="${W - PAD}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)" stroke-dasharray="3 3"/>` : "";
      const labels = pts.map((p, k) => k > 0 && k % 24 === 0 ? `<text class="axis" x="${x(k)}" y="${H + 10}" text-anchor="middle">${hourLabel(p.at)}</text>` : "").join("");
      $("tideChart").innerHTML = `<svg viewBox="0 0 ${W} ${H + 14}">
        <path d="${path}L${x(pts.length - 1)},${H}L${x(0)},${H}Z" fill="var(--rain)" opacity=".12"/>
        <path d="${path}" fill="none" stroke="var(--rain)" stroke-width="2"/>${zero}${ext}${labels}
        <line x1="${x(nowK)}" x2="${x(nowK)}" y1="4" y2="${H}" stroke="var(--text)" opacity=".35"/>
        <text class="axis" x="${x(nowK)}" y="${H + 10}" text-anchor="middle" style="fill:var(--text)">now</text>
        <line class="hx" y1="4" y2="${H}" stroke="var(--muted)" stroke-dasharray="2 2" opacity="0"/>
        <circle class="hd" r="3.5" fill="var(--rain)" stroke="#161b17" stroke-width="2" opacity="0"/>
      </svg><div class="tip hidden"></div>`;
      hover($("tideChart"), W, pts.length, PAD, (k) => y(pts[k].v), (k) => `<b>${shortTime(pts[k].at)}</b> · ${pts[k].v.toFixed(1)} ${uL}`);
    }
    const next = preds.filter((p) => p.t > now).slice(0, 4);
    $("tideList").innerHTML = next.map((p) => stat(`${p.type === "H" ? "High" : "Low"} · ${dayShort(p.t) === dayShort(now) ? "" : dayShort(p.t) + " "}${shortTime(p.t)}`,
      `<span class="${p.v < 0 ? "neg" : ""}">${p.v.toFixed(1)} ${uL}</span>`)).join("");
    const cur = tideAt(preds, now), nx = next[0];
    if (nx) {
      const rising = nx.type === "H";
      summary.push(`${rising ? "⇡" : "⇣"} ${nx.type} ${nx.v.toFixed(1)}′ ${shortTime(nx.t)}`);
      mini.tide = `${rising ? "⇡" : "⇣"}${nx.type} ${nx.v.toFixed(1)}′ ${shortTime(nx.t)}`;
      if (cur != null) $("tideStation").textContent += ` · now ${cur.toFixed(1)} ${uL}, ${rising ? "rising" : "falling"}`;
    }
    // daylight minus tides in the next 7 days
    const sun = Object.fromEntries(d.time.map((dt, i) => [dt, [new Date(d.sunrise[i]), new Date(d.sunset[i])]]));
    minus = preds.filter((p) => p.type === "L" && p.v < 0 && p.t > now && p.t - now < 7 * 864e5).filter((p) => {
      const key = `${p.t.getFullYear()}-${String(p.t.getMonth() + 1).padStart(2, "0")}-${String(p.t.getDate()).padStart(2, "0")}`;
      const s = sun[key]; return s ? p.t >= s[0] && p.t <= s[1] : p.t.getHours() >= 7 && p.t.getHours() <= 17;
    }).map((p) => ({ v: imperial ? p.v : p.v * 3.281, t: p.t, label: `${dayShort(p.t)} ${shortTime(p.t)}` }));
  } else {
    $("tideChart").innerHTML = ""; $("tideList").innerHTML = `<span class="muted small">Tides unavailable.</span>`;
  }

  /* Buoy + marine model */
  const b = o.buoy, sp = o.spec, mc = o.marine?.current;
  const bs = [];
  const wv = b?.get("WVHT"), dpd = b?.get("DPD"), mwd = b?.get("MWD");
  if (wv) bs.push(stat("Waves (buoy)", `${M2L(wv.v).toFixed(1)} ${uL} @ ${dpd ? dpd.v.toFixed(0) + "s" : "—"} <span class="muted small">${mwd ? compass(mwd.v) : ""}</span>`));
  else if (mc?.wave_height != null) bs.push(stat("Waves (model)", `${mc.wave_height.toFixed(1)} ${uL} @ ${mc.wave_period?.toFixed(0)}s ${compass(mc.wave_direction)}`));
  const swh = sp?.get("SwH"), swp = sp?.get("SwP"), swd = sp?.get("SwD");
  if (swh) bs.push(stat("Swell", `${M2L(swh.v).toFixed(1)} ${uL} @ ${swp ? swp.v.toFixed(0) + "s" : "—"} <span class="muted small">${swd ? swd.v : ""}</span>`));
  else if (mc?.swell_wave_height != null) bs.push(stat("Swell (model)", `${mc.swell_wave_height.toFixed(1)} ${uL} @ ${mc.swell_wave_period?.toFixed(0)}s ${compass(mc.swell_wave_direction)}`));
  const wwh = sp?.get("WWH"), wwp = sp?.get("WWP"), wwd = sp?.get("WWD");
  if (wwh) bs.push(stat("Wind waves", `${M2L(wwh.v).toFixed(1)} ${uL} @ ${wwp ? wwp.v.toFixed(0) + "s" : "—"} <span class="muted small">${wwd ? wwd.v : ""}</span>`));
  const wt = b?.get("WTMP");
  if (wt) bs.push(stat("Water temp", `${C2T(wt.v).toFixed(0)}${uT}`));
  else if (mc?.sea_surface_temperature != null) bs.push(stat("Water temp (model)", `${mc.sea_surface_temperature.toFixed(0)}${uT}`));
  const ws = b?.get("WSPD"), wd = b?.get("WDIR"), gs = b?.get("GST");
  if (ws) bs.push(stat("Buoy wind", `${wd ? compass(wd.v) : ""} ${Math.round(MS2W(ws.v))}${gs ? ` <span class="muted small">g${Math.round(MS2W(gs.v))}</span>` : ""} ${imperial ? "mph" : "km/h"}`));
  if (b?.time) bs.push(stat("Buoy obs", `${settings.buoy} <span class="muted small">${Math.round((now - b.time) / 60000)} min ago</span>`));
  $("buoyStats").innerHTML = bs.join("");
  const swellTxt = swh ? `${M2L(swh.v).toFixed(0)}${uL === "ft" ? "ft" : "m"} ${swp ? swp.v.toFixed(0) + "s" : ""} ${swd?.v ?? ""}` :
    wv ? `${M2L(wv.v).toFixed(0)}${uL} ${dpd ? dpd.v.toFixed(0) + "s" : ""} ${mwd ? compass(mwd.v) : ""}` :
    mc?.swell_wave_height != null ? `${mc.swell_wave_height.toFixed(0)}${uL} ${mc.swell_wave_period?.toFixed(0)}s ${compass(mc.swell_wave_direction)}` : null;
  if (swellTxt) { mini.swell = swellTxt.trim(); summary.unshift(`🌊 ${swellTxt.trim()}`); }

  const md = o.marine?.daily;
  $("swellDays").innerHTML = md ? swellChart(md, uL) : "";

  /* Marine layer / inversion */
  const ls = [];
  const fogLines = [];
  const co = o.coast;
  if (co?.hourly) {
    const ch = co.hourly;
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}T${String(now.getHours()).padStart(2, "0")}:00`;
    let ci = ch.time.indexOf(key); if (ci < 0) ci = 0;
    const ft = (m) => imperial ? `${Math.round(m * 3.281 / 50) * 50} ft` : `${Math.round(m / 25) * 25} m`;
    const dT = (v) => imperial ? `${(v * 1.8).toFixed(0)}°F` : `${v.toFixed(1)}°C`;
    const inv = inversionAt(ch, ci, co.elevation || 0);
    const inv12 = inversionAt(ch, Math.min(ch.time.length - 1, ci + 12), co.elevation || 0);
    if (inv) {
      ls.push(stat("Inversion base", ft(inv.base)));
      ls.push(stat("Inversion top", ft(inv.top)));
      ls.push(stat("Strength", `+${dT(inv.dT)} <span class="muted small">${inv.dT * 1.8 >= 10 ? "strong" : inv.dT * 1.8 >= 5 ? "moderate" : "weak"}</span>`));
      if (inv12) {
        const diff = inv12.base - inv.base;
        ls.push(stat("Next 12 h", Math.abs(diff) < 100 ? "steady" : diff > 0 ? `deepening ↑${ft(Math.abs(diff))}` : `compressing ↓${ft(Math.abs(diff))}`));
      } else ls.push(stat("Next 12 h", "mixing out"));
    } else {
      ls.push(stat("Inversion", "none (well mixed)"));
      ls.push(stat("Next 12 h", inv12 ? `forms near ${ft(inv12.base)}` : "none"));
    }
    ls.push(stat("Coast low cloud", `${ch.cloud_cover_low[ci] ?? "—"}%`));
    const vis = ch.visibility?.[ci];
    if (vis != null) ls.push(stat("Coast visibility", imperial ? `${(vis / 1609).toFixed(vis < 1609 ? 1 : 0)} mi` : `${(vis / 1000).toFixed(1)} km`));
    const coastFog = fogSpans(ch, ci, 24);
    if (coastFog.length) mini.fog = `🌫 coast ${hourLabel(coastFog[0].start)}`;
    fogLines.push({ label: "Coast", h: ch, from: ci });
    $("profile").innerHTML = profileChart(ch, ci, co.elevation || 0, imperial);
    if (inv) summary.push(`inv ${ft(inv.base)}`);
  }
  // valley (main forecast) low cloud
  const fcH = window.__lastFc?.hourly;
  if (fcH) {
    let vi = fcH.time.indexOf(window.__lastFc.current.time.slice(0, 13) + ":00"); if (vi < 0) vi = 0;
    fogLines.push({ label: settings.name.split(",")[0].slice(0, 9), h: fcH, from: vi });
  }
  $("layerStats").innerHTML = ls.join("");
  $("fogStrip").innerHTML = fogLines.length ? fogStrip(fogLines) : "";

  // forecaster's marine-layer sentences
  const txt = nws?.afd?.productText || "";
  const body = txt.replace(/\r/g, "").split(/\n\s*\n/).filter((p) => !/^\s*(\.?AVIATION|&&|\$\$)/.test(p)).join(" ").replace(/\s+/g, " ");
  const sents = [...new Set(body.split(/(?<=[.!?])\s+/).filter((s) => /marine layer|inversion|stratus|\bfog\b|onshore|offshore flow/i.test(s) && s.length < 320))].slice(0, 3);
  $("afdMarine").innerHTML = sents.length ? sents.map((s) => `<p class="small">${esc(s)}</p>`).join("") : `<p class="small">No marine-layer mention in the latest discussion.</p>`;

  $("sumOcean").textContent = summary.join(" · ");
  return minus;
}

/* ---------------- Foraging ---------------- */
function forageItemHTML(f, s, month) {
  const badges = `${s.closed ? '<span class="badge closed">closed</span>' : ""}${s.peak && !f.warn ? '<span class="badge peak">peak</span>' : ""}${s.ending ? '<span class="badge ending">last month</span>' : ""}${s.startsIn ? `<span class="badge soon">${s.startsIn === 1 ? "next month" : "in 2 mo"}</span>` : ""}${f.tide ? '<span class="badge soon" title="best on minus tides">tide</span>' : ""}`;
  return `<details class="fitem ${f.warn ? "warn" : ""}"><summary><span class="n">${esc(f.name)}${badges}</span>${f.closed ? "" : ribbon(f, month)}</summary>
    <div class="d">${esc(f.note)}</div>${f.look ? `<div class="d look">⚠ ${esc(f.look)}</div>` : ""}</details>`;
}

function renderForage({ month, rain14In, rainNext7In, soilF, minusTides }) {
  const tips = forageTips({ month, rain14In, rainNext7In, soilF, minusTides });
  $("forageTips").innerHTML = tips.map(tipHTML).join("");
  const openState = store.get("gw.open", {});
  let nowCount = 0, topPeak = null;
  $("forageNow").innerHTML = monthHeader(month) + Object.entries(CATS).map(([cat, [icon, label]]) => {
    const items = FORAGE.filter((f) => f.cat === cat).map((f) => ({ f, s: forageStatus(f, month) })).filter(({ s }) => s.now || s.closed);
    const live = items.filter(({ s }) => s.now);
    if (!items.length) return "";
    nowCount += live.filter(({ f }) => !f.warn).length;
    const peaks = live.filter(({ s, f }) => s.peak && !f.warn);
    if (!topPeak && peaks.length) topPeak = `${icon} ${peaks[0].f.name}`;
    const key = `f_${cat}`;
    const open = key in openState ? openState[key] : cat === "mushroom";
    // warnings first, then peaking, then the rest
    items.sort((a, b) => (b.f.warn ? 2 : 0) + (b.s.peak ? 1 : 0) - ((a.f.warn ? 2 : 0) + (a.s.peak ? 1 : 0)));
    return `<details class="fcat" data-key="${key}" ${open ? "open" : ""}><summary>${icon} ${label} <span class="muted">· ${live.filter(({ f }) => !f.warn).length} in season${peaks.length ? `, ${peaks.length} peaking` : ""}</span></summary>
      ${items.map(({ f, s }) => forageItemHTML(f, s, month)).join("")}
    </details>`;
  }).join("");
  const soon = FORAGE.map((f) => ({ f, s: forageStatus(f, month) })).filter(({ s, f }) => s.startsIn && !f.warn);
  $("forageSoon").innerHTML = soon.length ? `<div class="soon-list">${soon.sort((a, b) => a.s.startsIn - b.s.startsIn).map(({ f, s }) =>
    `<span class="chip" title="${esc(f.note)}">${CATS[f.cat][0]} ${esc(f.name)} <span class="muted">${s.startsIn === 1 ? "next month" : "in 2 mo"}</span></span>`).join("")}</div>` : `<span class="muted small">Nothing new in the next two months.</span>`;
  renderCatalog(month);
  $("forageRules").textContent = FORAGE_RULES + " Dates are approximate and regulations change. Check CDFW and CDPH.";
  $("sumForage").textContent = `${nowCount} in season${topPeak ? ` · ${topPeak} peak` : ""}`;
  bindDetails($("forageNow"));
  return tips;
}

/** Full-year catalogue: filter by category / timing / text, sorted by season start. */
function renderCatalog(month) {
  const el = $("forageCatalog");
  const st = store.get("gw.catFilter", { cat: "all", when: "all", q: "" });
  const counts = Object.fromEntries(Object.keys(CATS).map((c) => [c, FORAGE.filter((f) => f.cat === c && !f.warn).length]));
  const total = FORAGE.filter((f) => !f.warn).length;
  const draw = () => {
    const q = st.q.trim().toLowerCase();
    const rows = FORAGE.map((f) => ({ f, s: forageStatus(f, month) }))
      .filter(({ f }) => st.cat === "all" || f.cat === st.cat)
      .filter(({ s }) => st.when === "all" || (st.when === "now" ? s.now : st.when === "soon" ? s.startsIn : true))
      .filter(({ f }) => !q || `${f.name} ${f.note} ${f.look || ""}`.toLowerCase().includes(q));
    // sort by months until the season starts (in-season first), then by name
    const until = ({ f, s }) => s.closed ? 99 : s.now ? -1 : ((f.months[0] - month + 12) % 12);
    rows.sort((a, b) => until(a) - until(b) || a.f.name.localeCompare(b.f.name));
    const groups = st.cat === "all" ? Object.keys(CATS) : [st.cat];
    $("catList").innerHTML = rows.length ? groups.map((c) => {
      const g = rows.filter(({ f }) => f.cat === c);
      if (!g.length) return "";
      return `<div class="catgroup"><div class="sub">${CATS[c][0]} ${CATS[c][1]} <span class="muted">${g.length}</span></div>${g.map(({ f, s }) => forageItemHTML(f, s, month)).join("")}</div>`;
    }).join("") : `<p class="muted small">Nothing matches.</p>`;
  };
  el.innerHTML = `
    <div class="catbar">
      <button data-c="all">All <span class="muted">${total}</span></button>
      ${Object.entries(CATS).map(([c, [ic, label]]) => `<button data-c="${c}" title="${esc(label)}">${ic} <span class="muted">${counts[c]}</span></button>`).join("")}
    </div>
    <div class="row" style="margin:6px 0">
      <input id="catQ" placeholder="Search: oak, minus tide, jam…" value="${esc(st.q)}" />
      <select id="catWhen"><option value="all">All year</option><option value="now">In season now</option><option value="soon">Next 2 months</option></select>
    </div>
    ${monthHeader(month)}
    <div id="catList"></div>`;
  const sync = () => {
    el.querySelectorAll(".catbar button").forEach((b) => b.classList.toggle("primary", b.dataset.c === st.cat));
    store.set("gw.catFilter", st); draw();
  };
  el.querySelectorAll(".catbar button").forEach((b) => (b.onclick = () => { st.cat = b.dataset.c; sync(); }));
  $("catWhen").value = st.when;
  $("catWhen").onchange = (e) => { st.when = e.target.value; sync(); };
  $("catQ").oninput = (e) => { st.q = e.target.value; store.set("gw.catFilter", st); draw(); };
  sync();
}

/* ---------------- small charts ---------------- */
const MONTHS = "JFMAMJJASOND";
function ribbon(f, month) {
  return `<svg class="ribbon" viewBox="0 0 96 10" aria-label="season months">${[...Array(12).keys()].map((j) => {
    const m = j + 1, on = inRange(m, f.months), pk = f.peak && inRange(m, f.peak);
    const fill = f.warn ? (on ? "var(--warn)" : "rgba(255,255,255,.07)") : on ? (pk ? "var(--good)" : "var(--accent)") : "rgba(255,255,255,.07)";
    return `<rect x="${j * 8}" y="1" width="7" height="8" rx="1.5" fill="${fill}" opacity="${on && !pk ? 0.5 : 1}"${m === month ? ' stroke="var(--text)" stroke-width="1.2"' : ""}><title>${new Date(2000, j, 1).toLocaleDateString([], { month: "short" })}${on ? (pk ? " · peak" : " · in season") : ""}</title></rect>`;
  }).join("")}</svg>`;
}
function monthHeader(month) {
  return `<div class="month-head"><span class="muted small">bright = peak · outlined = now</span><svg class="ribbon" viewBox="0 0 96 10">${[...MONTHS].map((ch, j) =>
    `<text x="${j * 8 + 3.5}" y="8" text-anchor="middle" style="font-size:7px;fill:${j + 1 === month ? "var(--text)" : "var(--muted)"};font-weight:${j + 1 === month ? 700 : 400}">${ch}</text>`).join("")}</svg></div>`;
}

function seasonSpark(byDate, wyStart, todayStr) {
  const keys = Object.keys(byDate).filter((k) => k >= wyStart && k < todayStr).sort();
  if (keys.length < 2) return "";
  let acc = 0; const vals = keys.map((k) => (acc += byDate[k] ?? 0));
  const W = 150, H = 26, max = Math.max(0.01, acc);
  const x = (i) => (i / (vals.length - 1)) * W, y = (v) => H - 2 - (v / max) * (H - 4);
  const path = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}"><path d="${path}L${W},${H}L0,${H}Z" fill="var(--rain)" opacity=".15"/><path d="${path}" fill="none" stroke="var(--rain)" stroke-width="1.6"/><title>Cumulative rain since Oct 1</title></svg>`;
}

function waterChart(d, t, imperial) {
  const idx = [...Array(14).keys()].map((k) => t - 7 + k).filter((i) => i >= 0 && i < d.time.length);
  const W = 340, H = 70, PAD = 16, TOPP = 12;
  const rain = idx.map((i) => d.precipitation_sum[i] ?? 0), et = idx.map((i) => d.et0_fao_evapotranspiration[i] ?? 0);
  const max = Math.max(...rain, ...et, imperial ? 0.1 : 2.5);
  const step = (W - PAD * 2) / idx.length, bw = Math.max(4, step - 6);
  const cx = (k) => PAD + step * k + step / 2, y = (v) => TOPP + (1 - v / max) * (H - TOPP);
  const fmt = (v) => imperial ? `${v.toFixed(2)}″` : `${v.toFixed(1)} mm`;
  const todayK = idx.indexOf(t);
  const bars = rain.map((v, k) => `<rect x="${(cx(k) - bw / 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - y(v)).toFixed(1)}" rx="2" fill="var(--rain)" opacity="${k >= todayK ? 0.55 : 0.9}"><title>${dayShort(d.time[idx[k]] + "T12:00")} · rain ${fmt(v)} · ET₀ ${fmt(et[k])}</title></rect>`).join("");
  const etPath = et.map((v, k) => `${k ? "L" : "M"}${cx(k).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const big = rain.map((v, k) => v >= max * 0.35 ? `<text class="axis" x="${cx(k)}" y="${y(v) - 3}" text-anchor="middle">${imperial ? v.toFixed(1) : v.toFixed(0)}</text>` : "").join("");
  const labels = idx.map((i, k) => k % 2 === 1 ? `<text class="axis" x="${cx(k)}" y="${H + 11}" text-anchor="middle">${k === todayK ? "today" : dayShort(d.time[i] + "T12:00").slice(0, 2)}</text>` : "").join("");
  $("waterChart").innerHTML = `<svg viewBox="0 0 ${W} ${H + 26}">
    ${todayK >= 0 ? `<rect x="${cx(todayK) - step / 2}" y="0" width="${W - PAD - (cx(todayK) - step / 2)}" height="${H}" fill="rgba(255,255,255,.03)"/><text class="axis" x="${cx(todayK) - step / 2 + 3}" y="9">forecast</text>` : ""}
    <line x1="${PAD}" x2="${W - PAD}" y1="${H}" y2="${H}" stroke="var(--line)"/>
    ${bars}${big}<path d="${etPath}" fill="none" stroke="var(--accent-2)" stroke-width="2" stroke-linejoin="round"/>
    ${et.map((v, k) => `<circle cx="${cx(k)}" cy="${y(v)}" r="2" fill="var(--accent-2)"/>`).join("")}
    ${labels}
    <g transform="translate(${PAD},${H + 23})"><rect width="9" height="7" y="-6" rx="1.5" fill="var(--rain)"/><text class="axis" x="13" y="0">Rain</text>
      <line x1="48" x2="60" y1="-2.5" y2="-2.5" stroke="var(--accent-2)" stroke-width="2"/><text class="axis" x="64" y="0">ET₀ (evaporative demand)</text></g>
  </svg>`;
}

function swellChart(md, uL) {
  const n = md.time.length, W = 340, H = 64, PAD = 16, TOPP = 14;
  const sw = md.swell_wave_height_max.map((v) => v ?? 0), tot = md.wave_height_max.map((v) => v ?? 0);
  const max = Math.max(...sw, ...tot, 1);
  const step = (W - PAD * 2) / n, bw = Math.min(34, step - 14);
  const cx = (k) => PAD + step * k + step / 2, y = (v) => TOPP + (1 - v / max) * (H - TOPP);
  const cols = md.time.map((dt, k) => {
    const dir = md.swell_wave_direction_dominant[k], per = md.swell_wave_period_max[k];
    return `<rect x="${cx(k) - bw / 2}" y="${y(tot[k])}" width="${bw}" height="${H - y(tot[k])}" rx="3" fill="none" stroke="var(--rain)" stroke-opacity=".35" stroke-dasharray="2 2"/>
      <rect x="${cx(k) - bw / 2}" y="${y(sw[k])}" width="${bw}" height="${H - y(sw[k])}" rx="3" fill="var(--rain)" opacity="${0.4 + Math.min(1, (per ?? 8) / 18) * 0.5}"><title>${dayShort(dt + "T12:00")} · swell ${sw[k].toFixed(1)} ${uL} @ ${per?.toFixed(0) ?? "—"}s from ${compass(dir)} · total seas ${tot[k].toFixed(1)} ${uL}</title></rect>
      <text class="axis" x="${cx(k)}" y="${y(Math.max(sw[k], tot[k])) - 3}" text-anchor="middle" style="fill:var(--text)">${sw[k].toFixed(0)}</text>
      <text class="axis" x="${cx(k)}" y="${H + 11}" text-anchor="middle">${k === 0 ? "Today" : dayShort(dt + "T12:00")}</text>
      <text class="axis" x="${cx(k)}" y="${H + 22}" text-anchor="middle">${per != null ? per.toFixed(0) + "s" : ""}</text>
      <g transform="translate(${cx(k)},${H + 32}) rotate(${(dir ?? 0) + 180})"><path d="M0,-6 L3.5,3 L0,1 L-3.5,3 Z" fill="var(--rain)"/></g>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H + 50}">
    <line x1="${PAD}" x2="${W - PAD}" y1="${H}" y2="${H}" stroke="var(--line)"/>${cols}
    <g transform="translate(${PAD},${H + 48})"><rect width="9" height="7" y="-6" rx="1.5" fill="var(--rain)"/><text class="axis" x="13" y="0">Swell ${uL} · darker = longer period</text>
      <rect x="178" width="9" height="7" y="-6" rx="1.5" fill="none" stroke="var(--rain)" stroke-dasharray="2 2"/><text class="axis" x="191" y="0">Total seas</text>
      <path transform="translate(256,-3)" d="M0,-4 L2.5,2 L0,1 L-2.5,2 Z" fill="var(--rain)"/><text class="axis" x="262" y="0">heading</text></g>
  </svg>`;
}

function fogStrip(rows) {
  const W = 340, LBL = 58, PADR = 8, rowH = 15, gap = 5;
  const cw = (W - LBL - PADR) / 24;
  const body = rows.map((r, ri) => {
    const yy = ri * (rowH + gap);
    const cells = [...Array(24).keys()].map((k) => {
      const i = r.from + k; if (i >= r.h.time.length) return "";
      const low = r.h.cloud_cover_low?.[i] ?? 0, vis = r.h.visibility?.[i];
      const f = Math.max(low / 100, vis != null && vis < 1600 ? 1 : vis != null && vis < 5000 ? 0.6 : 0);
      const visTxt = vis != null ? ` · vis ${settings.units === "imperial" ? (vis / 1609).toFixed(1) + " mi" : (vis / 1000).toFixed(1) + " km"}` : "";
      return `<rect x="${LBL + k * cw}" y="${yy}" width="${cw - 1}" height="${rowH}" rx="2" fill="${f >= 0.95 && vis != null && vis < 1000 ? "#cfd8dc" : "#9fb0b8"}" opacity="${(0.06 + f * 0.85).toFixed(2)}"><title>${r.label} ${hourLabel(r.h.time[i])} · low cloud ${low}%${visTxt}</title></rect>`;
    }).join("");
    return `<text class="axis" x="0" y="${yy + 11}" style="fill:var(--text)">${esc(r.label)}</text>${cells}`;
  }).join("");
  const h0 = rows[0].h, from = rows[0].from, bottom = rows.length * (rowH + gap);
  const labels = [0, 6, 12, 18].map((k) => h0.time[from + k] ? `<text class="axis" x="${LBL + k * cw}" y="${bottom + 8}">${k === 0 ? "now" : hourLabel(h0.time[from + k])}</text>` : "").join("");
  return `<svg viewBox="0 0 ${W} ${bottom + 22}">${body}${labels}
    <g transform="translate(${LBL},${bottom + 20})"><text class="axis" x="0" y="0">Low cloud / fog, next 24 h:</text>
      ${[0.1, 0.4, 0.7, 1].map((f, j) => `<rect x="${118 + j * 14}" y="-7" width="12" height="8" rx="2" fill="#9fb0b8" opacity="${0.06 + f * 0.85}"/>`).join("")}
      <text class="axis" x="178" y="0">clear → socked in</text></g></svg>`;
}

function profileChart(ch, ci, elev, imperial) {
  const build = (i) => {
    const pts = [{ z: elev + 2, t: ch.temperature_2m?.[i] }];
    for (const p of PRESSURE_LEVELS) {
      const z = ch[`geopotential_height_${p}hPa`]?.[i], tt = ch[`temperature_${p}hPa`]?.[i];
      if (z != null && tt != null && z > elev + 22) pts.push({ z, t: tt });
    }
    return pts.filter((p) => p.t != null && p.z <= 2300).sort((a, b) => a.z - b.z);
  };
  const now = build(ci), later = build(Math.min(ch.time.length - 1, ci + 12));
  if (now.length < 3) return "";
  const inv = inversionAt(ch, ci, elev), inv12 = inversionAt(ch, Math.min(ch.time.length - 1, ci + 12), elev);
  const T = (c) => imperial ? c * 9 / 5 + 32 : c;
  const Z = (m) => imperial ? m * 3.281 : m;
  const all = [...now, ...later];
  const tmin = Math.min(...all.map((p) => T(p.t))) - 2, tmax = Math.max(...all.map((p) => T(p.t))) + 2;
  const zmax = Z(Math.max(...all.map((p) => p.z)));
  const W = 340, H = 130, L = 44, R = 10, TOPP = 6;
  const x = (tv) => L + ((tv - tmin) / (tmax - tmin)) * (W - L - R);
  const y = (zv) => TOPP + (1 - zv / zmax) * (H - TOPP);
  const line = (pts, dash, op) => `<path d="${pts.map((p, k) => `${k ? "L" : "M"}${x(T(p.t)).toFixed(1)},${y(Z(p.z)).toFixed(1)}`).join("")}" fill="none" stroke="var(--accent-2)" stroke-width="2" ${dash ? 'stroke-dasharray="4 3"' : ""} opacity="${op}"/>` +
    (dash ? "" : pts.map((p) => `<circle cx="${x(T(p.t))}" cy="${y(Z(p.z))}" r="2.5" fill="var(--accent-2)"><title>${Math.round(Z(p.z))} ${imperial ? "ft" : "m"} · ${T(p.t).toFixed(0)}°</title></circle>`).join(""));
  const stepZ = imperial ? (zmax > 6000 ? 2000 : 1000) : (zmax > 2000 ? 500 : 250);
  const ticks = []; for (let z = 0; z <= zmax; z += stepZ) ticks.push(z);
  const band = (iv, op, txt) => iv ? `<rect x="${L}" y="${y(Z(iv.top))}" width="${W - L - R}" height="${y(Z(iv.base)) - y(Z(iv.top))}" fill="var(--accent-2)" opacity="${op}"/>${txt ? `<text class="axis" x="${W - R - 3}" y="${y(Z(iv.top)) + 10}" text-anchor="end" style="fill:var(--accent-2)">inversion +${(imperial ? iv.dT * 1.8 : iv.dT).toFixed(0)}°</text>` : ""}` : "";
  const mlayer = inv ? `<rect x="${L}" y="${y(Z(inv.base))}" width="${W - L - R}" height="${H - y(Z(inv.base))}" fill="#9fb0b8" opacity=".12"/><text class="axis" x="${L + 4}" y="${H - 4}">marine layer</text>` : "";
  return `<svg viewBox="0 0 ${W} ${H + 30}">
    ${mlayer}${band(inv12, 0.07, false)}${band(inv, 0.16, true)}
    ${ticks.map((z) => `<line x1="${L}" x2="${W - R}" y1="${y(z)}" y2="${y(z)}" stroke="var(--line)"/><text class="axis" x="${L - 4}" y="${y(z) + 3}" text-anchor="end">${z >= 1000 && imperial ? z / 1000 + "k" : z}</text>`).join("")}
    ${line(later, true, 0.55)}${line(now, false, 1)}
    <text class="axis" x="${L}" y="${H + 11}">${Math.round(tmin)}°</text><text class="axis" x="${W - R}" y="${H + 11}" text-anchor="end">${Math.round(tmax)}°</text>
    <text class="axis" x="${(L + W - R) / 2}" y="${H + 11}" text-anchor="middle">temperature (coast column, ${imperial ? "ft" : "m"})</text>
    <g transform="translate(${L},${H + 26})"><line x1="0" x2="14" y1="-3" y2="-3" stroke="var(--accent-2)" stroke-width="2"/><text class="axis" x="18" y="0">now</text>
      <line x1="48" x2="62" y1="-3" y2="-3" stroke="var(--accent-2)" stroke-width="2" stroke-dasharray="4 3" opacity=".6"/><text class="axis" x="66" y="0">+12 h</text>
      <text class="axis" x="110" y="0">${inv && inv12 ? (inv12.base - inv.base > 30 ? "layer deepening" : inv12.base - inv.base < -30 ? "layer compressing" : "layer steady") : inv ? "inversion mixing out" : inv12 ? "inversion forming" : "no inversion"}</text></g>
  </svg>`;
}


/* ---------------- Season stats (chill, frost, GDD) ---------------- */
function renderSeasonStats({ fc, season, chill, todayStr, imperial, hi, d, t, toF, normals }) {
  const fromF = (f) => imperial ? f : (f - 32) * 5 / 9;
  const uT = imperial ? "°F" : "°C";
  const cw = chillWindow(todayStr);
  const nowKey = fc.hourly.time[hi];
  const ser = mergeHourly(chill, fc.hourly, cw, nowKey, toF);
  const chCum = chillHoursCum(ser.tempsF);
  const cpCum = chillPortions(ser.tempsF.map((f) => (f - 32) * 5 / 9));
  const ni = Math.max(0, ser.nowIdx);
  const chNow = chCum[ni] ?? 0, cpNow = cpCum[ni] ?? 0;
  const chProj = chCum[chCum.length - 1] ?? chNow, cpProj = cpCum[cpCum.length - 1] ?? cpNow;
  const label = cw.active ? "since Nov 1" : `last winter (Nov–Feb ${cw.end.slice(0, 4)})`;
  $("seasonSub").textContent = cw.active ? "Season stats · chill season" : "Season stats";

  // Daily merge for frost + GDD
  const daily = {};
  if (season) season.time.forEach((k, i) => (daily[k] = { mx: season.temperature_2m_max?.[i], mn: season.temperature_2m_min?.[i] }));
  d.time.forEach((k, i) => { if (k >= todayStr || daily[k]?.mn == null) daily[k] = { mx: d.temperature_2m_max[i], mn: d.temperature_2m_min[i], fc: k >= todayStr }; });
  const keys = Object.keys(daily).sort();
  const wy = waterYearStart(todayStr), jan1 = `${todayStr.slice(0, 4)}-01-01`;
  const frostKeys = keys.filter((k) => k >= wy);
  const lowsF = frostKeys.map((k) => daily[k].mn != null ? toF(daily[k].mn) : null);
  const obsFrost = frostKeys.filter((k, i) => k < todayStr && lowsF[i] != null && lowsF[i] <= 32);
  const coldest = frostKeys.reduce((m, k, i) => (k < todayStr && lowsF[i] != null && (m == null || lowsF[i] < m.v) ? { k, v: lowsF[i] } : m), null);
  const gKeys = keys.filter((k) => k >= jan1 && k < todayStr);
  const gdd = gddCum(gKeys.map((k) => daily[k].mx != null ? toF(daily[k].mx) : null), gKeys.map((k) => daily[k].mn != null ? toF(daily[k].mn) : null));
  const gddNow = gdd[gdd.length - 1] ?? 0;
  const fmtD = (k) => new Date(k + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" });

  const nextBand = CHILL_BANDS.find((b) => chNow < b.ch);
  $("seasonStats").innerHTML = [
    stat(`Chill hours, 32–45°F (${label})`, `<b>${Math.round(chNow)}</b>${cw.active && chProj > chNow ? ` <span class="muted small">→ ${Math.round(chProj)} by next week</span>` : ""}${nextBand ? ` <span class="muted small">· ${nextBand.label.toLowerCase()}-chill (${nextBand.ch}) ${Math.round((chNow / nextBand.ch) * 100)}%</span>` : ' <span class="muted small">· high-chill met</span>'}`),
    stat("Chill portions (dynamic)", `${cpNow.toFixed(1)}${cw.active && cpProj > cpNow ? ` <span class="muted small">→ ${cpProj.toFixed(1)}</span>` : ""}`),
    stat(`Frost nights since Oct 1`, `${obsFrost.length}${obsFrost.length ? ` <span class="muted small">first ${fmtD(obsFrost[0])}</span>` : ""}`),
    stat("Coldest night", coldest ? `${Math.round(fromF(coldest.v))}${uT} <span class="muted small">${fmtD(coldest.k)}</span>` : "—"),
    stat(`Growing degree days (base 50°F, since Jan 1)`, `${Math.round(gddNow)} <span class="muted small">°F·days</span>${gdd.length > 2 ? sparkSVG(gdd, "var(--accent-2)", "Cumulative GDD") : ""}`),
  ].join("");
  $("seasonStats").lastElementChild.style.gridColumn = "1 / -1";

  $("chillChart").innerHTML = chillChart(ser, chCum, cw, normals?.chill);
  $("lowsChart").innerHTML = lowsChart(frostKeys, lowsF, todayStr, fromF, uT);
  if (normals?.chill?.median && cw.active) {
    const k = Math.max(0, Math.min(119, Math.round((new Date(todayStr + "T12:00") - new Date(cw.start + "T12:00")) / 864e5)));
    const med = normals.chill.median[k], last = normals.chill.last?.[k];
    $("seasonStats").insertAdjacentHTML("beforeend", stat("Chill vs normal to date", `${med ? Math.round((chNow / med) * 100) + "%" : "—"} <span class="muted small">typical ${Math.round(med ?? 0)} h${last != null ? ` · last winter ${Math.round(last)} h` : ""} · season typ. ${Math.round(normals.chill.medianTotal ?? 0)} h</span>`));
  }
  if (normals?.gddNormal) {
    const k = Math.max(0, gKeys.length - 1), gn = normals.gddNormal[k], gl = normals.lastYearGdd?.[k];
    $("seasonStats").insertAdjacentHTML("beforeend", stat("GDD vs normal", `${gn ? Math.round((gddNow / gn) * 100) + "%" : "—"} <span class="muted small">typical ${Math.round(gn ?? 0)}${gl != null ? ` · last yr ${Math.round(gl)}` : ""}</span>`));
  }
  return { chNow, cpNow };
}

function sparkSVG(vals, color, title) {
  const W = 150, H = 24, max = Math.max(1e-6, ...vals);
  const x = (i) => (i / (vals.length - 1)) * W, y = (v) => H - 2 - (v / max) * (H - 4);
  const path = vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}"><path d="${path}L${W},${H}L0,${H}Z" fill="${color}" opacity=".15"/><path d="${path}" fill="none" stroke="${color}" stroke-width="1.6"/><title>${title}</title></svg>`;
}

function chillChart(ser, cum, cw, cn) {
  const W = 340, H = 78, L = 30, R = 10, TOPP = 8;
  const start = new Date(cw.start + "T00:00"), end = new Date(cw.end + "T23:59");
  const span = end - start;
  // one point per day (end-of-day cumulative)
  const pts = [];
  ser.times.forEach((t, i) => { if (t.endsWith("T23:00") || i === ser.nowIdx || i === ser.times.length - 1) pts.push({ t: new Date(t), v: cum[i], fc: i > ser.nowIdx }); });
  const nowV = cum[Math.max(0, ser.nowIdx)] ?? 0, last = cum[cum.length - 1] ?? 0;
  const ymax = Math.max(350, (CHILL_BANDS.find((b) => b.ch > last * 1.05) || { ch: last * 1.15 }).ch * 1.05);
  const x = (d) => L + ((d - start) / span) * (W - L - R), y = (v) => TOPP + (1 - v / ymax) * (H - TOPP);
  const obs = pts.filter((p) => !p.fc), fc = pts.filter((p, i) => p.fc || (i === obs.length - 1));
  const path = (arr) => arr.map((p, k) => `${k ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const bands = CHILL_BANDS.filter((b) => b.ch <= ymax).map((b) => `<line x1="${L}" x2="${W - R}" y1="${y(b.ch)}" y2="${y(b.ch)}" stroke="var(--muted)" stroke-dasharray="3 3" opacity=".45"/>
    <text class="axis" x="${L + 3}" y="${y(b.ch) - 2}">${b.label} ${b.ch}<title>${b.eg}</title></text>`).join("");
  const months = [];
  for (let m = new Date(start); m <= end; m.setMonth(m.getMonth() + 1)) months.push(new Date(m));
  const mlabels = months.map((m) => `<text class="axis" x="${x(m) + 2}" y="${H + 11}">${m.toLocaleDateString([], { month: "short" })}</text><line x1="${x(m)}" x2="${x(m)}" y1="${H}" y2="${H + 3}" stroke="var(--line)"/>`).join("");
  const lastObs = obs[obs.length - 1];
  const ovl = (arr, dash, color) => arr ? `<path d="${arr.map((v, k) => `${k ? "L" : "M"}${x(new Date(+start + k * 864e5 + 864e5 - 1)).toFixed(1)},${y(Math.min(v, ymax)).toFixed(1)}`).join("")}" fill="none" stroke="${color}" stroke-width="1.3" stroke-dasharray="${dash}" opacity=".8"/>` : "";
  return `<svg viewBox="0 0 ${W} ${H + 26}">
    ${cn ? ovl(cn.median, "4 3", "var(--muted)") + ovl(cn.last, "1.5 2.5", "var(--accent-2)") : ""}
    <line x1="${L}" x2="${W - R}" y1="${H}" y2="${H}" stroke="var(--line)"/>
    ${[0, Math.round(ymax / 2 / 100) * 100].map((v) => `<text class="axis" x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join("")}
    ${bands}
    ${obs.length ? `<path d="${path(obs)}L${x(lastObs.t)},${H}L${x(obs[0].t)},${H}Z" fill="#8db4d6" opacity=".14"/><path d="${path(obs)}" fill="none" stroke="#8db4d6" stroke-width="2"/>` : ""}
    ${fc.length > 1 ? `<path d="${path(fc)}" fill="none" stroke="#8db4d6" stroke-width="2" stroke-dasharray="3 3" opacity=".7"/>` : ""}
    ${lastObs ? `<circle cx="${x(lastObs.t)}" cy="${y(nowV)}" r="3.5" fill="#8db4d6" stroke="#161b17" stroke-width="2"/><text class="axis" x="${x(lastObs.t) + 6}" y="${y(nowV) - 4}" style="fill:var(--text)">${Math.round(nowV)} h</text>` : ""}
    ${mlabels}
    <g transform="translate(${L},${H + 24})"><line x1="0" x2="14" y1="-3" y2="-3" stroke="#8db4d6" stroke-width="2"/><text class="axis" x="18" y="0">chill hours</text>
      <line x1="76" x2="90" y1="-3" y2="-3" stroke="#8db4d6" stroke-width="2" stroke-dasharray="3 3"/><text class="axis" x="94" y="0">forecast</text>
      ${cn ? `<line x1="140" x2="152" y1="-3" y2="-3" stroke="var(--muted)" stroke-dasharray="4 3"/><text class="axis" x="155" y="0">typical</text><line x1="190" x2="202" y1="-3" y2="-3" stroke="var(--accent-2)" stroke-dasharray="1.5 2.5"/><text class="axis" x="205" y="0">last winter</text>` : `<text class="axis" x="150" y="0">dashed lines = fruit chill needs (hover)</text>`}</g>
  </svg>`;
}

function lowsChart(keys, lowsF, todayStr, fromF, uT) {
  if (!keys.length) return "";
  const W = 340, H = 60, L = 30, R = 10, TOPP = 6;
  const vals = lowsF.filter((v) => v != null);
  const lo = Math.min(26, ...vals), hiV = Math.max(56, ...vals);
  const n = keys.length, step = (W - L - R) / n;
  const x = (i) => L + step * i + step / 2, y = (v) => TOPP + (1 - (v - lo) / (hiV - lo)) * (H - TOPP);
  const marks = keys.map((k, i) => {
    const v = lowsF[i]; if (v == null) return "";
    const frost = v <= 32, fcst = k >= todayStr;
    return `<line x1="${x(i)}" x2="${x(i)}" y1="${H}" y2="${y(v)}" stroke="${frost ? "#cfe3f7" : "var(--muted)"}" stroke-width="${Math.max(1, Math.min(3, step - 1))}" opacity="${fcst ? 0.45 : frost ? 0.95 : 0.35}"><title>${new Date(k + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}${fcst ? " (forecast)" : ""} · low ${Math.round(fromF(v))}${uT}</title></line>`;
  }).join("");
  const ti = keys.indexOf(todayStr);
  const months = keys.map((k, i) => k.endsWith("-01") ? `<text class="axis" x="${x(i)}" y="${H + 11}">${new Date(k + "T12:00").toLocaleDateString([], { month: "short" })}</text>` : "").join("");
  return `<svg viewBox="0 0 ${W} ${H + 24}">
    <line x1="${L}" x2="${W - R}" y1="${y(32)}" y2="${y(32)}" stroke="#cfe3f7" stroke-dasharray="3 3" opacity=".6"/>
    <text class="axis" x="${L - 4}" y="${y(32) + 3}" text-anchor="end">${Math.round(fromF(32))}°</text>
    ${marks}
    ${ti >= 0 ? `<line x1="${x(ti) - step / 2}" x2="${x(ti) - step / 2}" y1="0" y2="${H}" stroke="var(--text)" opacity=".3"/>` : ""}
    ${months}
    <g transform="translate(${L},${H + 22})"><text class="axis" x="0" y="0">Nightly lows since Oct 1 · <tspan style="fill:#cfe3f7">frost</tspan> · faded = forecast</text></g>
  </svg>`;
}

/* ---------------- NWS ---------------- */
function parseAFD(text) {
  const lines = text.replace(/\r/g, "").split("\n");
  const sections = []; let cur = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const m = line.match(/^\.([A-Z][A-Z0-9 /&()'-]+?)\.\.\.\s*(.*)$/) || line.match(/^#{1,4}\s+(.+?)\s*$/);
    if (m) { cur = { title: m[1].trim(), body: m[2] ? [m[2]] : [] }; sections.push(cur); continue; }
    if (/^(&&|\$\$)\s*$/.test(line)) { cur = null; continue; }
    if (cur) cur.body.push(line);
  }
  return sections.map((s) => ({
    title: s.title.replace(/\s+/g, " "),
    paras: s.body.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean),
  })).filter((s) => s.paras.length);
}

function renderNWS({ office, alerts, afd }) {
  $("alerts").innerHTML = alerts.map((a) => {
    const p = a.properties;
    return `<details class="card alert ${esc(p.severity)}"><summary>⚠️ ${esc(p.event)}</summary>
      <div class="small muted">${esc(p.headline || "")}</div><pre>${esc(p.description || "")}${p.instruction ? "\n\n" + esc(p.instruction) : ""}</pre></details>`;
  }).join("");
  if (!afd) { $("afdSummary").innerHTML = `<p class="muted">Discussion unavailable.</p>`; return; }
  const secs = parseAFD(afd.productText || "");
  $("afdMeta").textContent = `NWS ${office} · ${new Date(afd.issuanceTime).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}`;
  const pick = secs.find((s) => /KEY MESSAGES/i.test(s.title)) || secs.find((s) => /SYNOPSIS/i.test(s.title)) || secs[0];
  const html = (s) => `<h3>${esc(s.title)}</h3>${s.paras.map((p) => `<p>${esc(p)}</p>`).join("")}`;
  $("afdSummary").innerHTML = pick ? html(pick) : `<p class="muted">No summary section found.</p>`;
  $("afdFull").innerHTML = secs.filter((s) => s !== pick).map(html).join("");
}

/* ---------------- load cycle ---------------- */
const cacheKey = () => `${settings.lat},${settings.lon},${settings.units},${settings.tide},${settings.buoy},${settings.clat},${settings.clon}`;

async function load() {
  $("btnRefresh").classList.add("spin");
  $("error").classList.add("hidden");
  try {
    const fc = await fetchForecast(settings);
    window.__lastFc = fc;
    const today = fc.current.time.slice(0, 10);
    const [arch, nws, ocean, ex] = await Promise.all([
      fetchArchive(settings, today).catch((e) => { console.warn("archive", e); return null; }),
      fetchNWS(settings).catch((e) => { console.warn("nws", e); return null; }),
      fetchOcean(settings, today).catch((e) => { console.warn("ocean", e); return null; }),
      fetchExtras(settings, { getText, getJSON, invoke, todayStr: today }).catch((e) => { console.warn("extras", e); return null; }),
    ]);
    const data = { fc, season: arch?.daily || null, chill: arch?.hourly || null, nws, ocean, ex };
    render(data, true);
    lastLoad = Date.now();
    store.set("gw.cache", { data: serialize(data), at: lastLoad, key: cacheKey() });
  } catch (e) {
    console.error(e);
    $("error").textContent = `Couldn't load weather: ${e.message || e}`;
    $("error").classList.remove("hidden");
    $("miniL2").textContent = "⚠ offline — showing last data";
  } finally {
    $("btnRefresh").classList.remove("spin");
  }
}

// NDBC parse results hold functions; cache the raw-ish form and rebuild.
function serialize({ fc, season, chill, nws, ocean, ex }) {
  return { fc, season, chill, nws, ex: ex && { ...ex, station: null, creek: ex.creek?.map((g) => ({ ...g, pts: g.pts.map((p) => ({ t: +p.t, v: p.v })) })) }, ocean: ocean && { ...ocean, buoy: undefined, spec: undefined, tides: ocean.tides?.map((p) => ({ ...p, t: +p.t })) } };
}
function loadCached() {
  try {
    const c = store.get("gw.cache", null);
    if (!c || c.key !== cacheKey()) return;
    const data = c.data;
    if (data.ocean?.tides) data.ocean.tides = data.ocean.tides.map((p) => ({ ...p, t: new Date(p.t) }));
    if (data.ocean) data.ocean.errs = [];
    if (data.ex?.creek) data.ex.creek = data.ex.creek.map((g) => ({ ...g, pts: g.pts.map((p) => ({ t: new Date(p.t), v: p.v })) }));
    window.__lastFc = data.fc;
    render(data);
  } catch (e) { console.warn("cache", e); }
}

/* ---------------- compact mode ---------------- */
async function setCompact(on) {
  $("shell").classList.toggle("compact", on);
  store.set("gw.compact", on);
  const win = TAURI?.window?.getCurrentWindow?.();
  const L = TAURI?.dpi?.LogicalSize;
  if (!win || !L) return;
  try {
    if (on) {
      const sz = await win.innerSize(), sf = await win.scaleFactor();
      const logical = { w: Math.round(sz.width / sf), h: Math.round(sz.height / sf) };
      if (logical.h > 200) store.set("gw.size", logical);
      await win.setSize(new L(MINI.w, MINI.h));
    } else {
      let s = store.get("gw.size", { w: 390, h: 820 });
      if (!s || s.h < 300) s = { w: 390, h: 820 };
      await win.setSize(new L(s.w, s.h));
    }
  } catch (e) { console.warn("resize", e); }
}

/* ---------------- settings UI ---------------- */
function openSettings() {
  $("setName").value = settings.name; $("setLat").value = settings.lat; $("setLon").value = settings.lon; $("setUnits").value = settings.units;
  fillSettings(settings);
  $("setTide").value = settings.tide; $("setBuoy").value = settings.buoy; $("setCLat").value = settings.clat; $("setCLon").value = settings.clon;
  $("settings").classList.toggle("hidden");
}
async function search() {
  const q = $("setSearch").value.trim(); if (!q) return;
  $("searchResults").textContent = "Searching…";
  try {
    const r = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=5&name=${encodeURIComponent(q)}`);
    $("searchResults").innerHTML = (r.results || []).map((p, i) =>
      `<button data-i="${i}">${esc(p.name)}, ${esc(p.admin1 || "")} ${esc(p.country_code || "")} <span class="muted">${p.latitude.toFixed(3)}, ${p.longitude.toFixed(3)}</span></button>`).join("") || "No matches.";
    $("searchResults").querySelectorAll("button").forEach((b) => (b.onclick = () => {
      const p = r.results[+b.dataset.i];
      $("setName").value = `${p.name}${p.admin1 ? ", " + p.admin1 : ""}`; $("setLat").value = p.latitude; $("setLon").value = p.longitude;
      $("searchResults").innerHTML = "";
    }));
  } catch (e) { $("searchResults").textContent = e.message; }
}

function bindDetails(root = document) {
  const openState = store.get("gw.open", {});
  root.querySelectorAll("details[data-key]").forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = "1";
    const k = el.dataset.key;
    if (k in openState) el.open = openState[k];
    el.addEventListener("toggle", () => { const s = store.get("gw.open", {}); s[k] = el.open; store.set("gw.open", s); });
  });
}

$("btnSettings").onclick = openSettings;
$("setSearchBtn").onclick = search;
$("setSearch").onkeydown = (e) => { if (e.key === "Enter") search(); };
$("setSave").onclick = () => {
  const s = {
    ...readSettings(settings),
    name: $("setName").value || "Here", lat: +$("setLat").value, lon: +$("setLon").value, units: $("setUnits").value,
    tide: $("setTide").value.trim() || DEFAULTS.tide, buoy: $("setBuoy").value.trim() || DEFAULTS.buoy,
    clat: +$("setCLat").value || DEFAULTS.clat, clon: +$("setCLon").value || DEFAULTS.clon,
  };
  settings = s; store.set("gw.settings", s);
  $("settings").classList.add("hidden");
  load();
};
$("btnRefresh").onclick = load;
$("btnCompact").onclick = () => setCompact(true);
$("btnExpand").onclick = () => setCompact(false);
$("mini").addEventListener("dblclick", (e) => { if (e.target.id !== "btnExpand") setCompact(false); });
$("btnHide").onclick = () => TAURI?.window?.getCurrentWindow().hide();
if (!TAURI) $("btnHide").classList.add("hidden");

TAURI?.event?.listen("refresh", load);
TAURI?.event?.listen("toggle-compact", () => setCompact(!$("shell").classList.contains("compact")));
window.addEventListener("focus", () => { if (Date.now() - lastLoad > 10 * 60e3) load(); });
setInterval(load, REFRESH_MIN * 60e3);

$("settingsExtra").innerHTML = settingsHTML();
bindSettingsButtons({ invoke, getText });
setupSatellite();

/* updates */
TAURI?.event?.listen("update-available", (e) => {
  const b = $("updateBanner");
  b.innerHTML = `<b>Update ready: v${esc(e.payload)}</b><span class="muted small"> · installs in a few seconds and restarts</span><button id="btnUpdate" class="primary" style="margin-left:auto">Install</button>`;
  b.classList.remove("hidden");
  $("btnUpdate").onclick = async () => { b.innerHTML = "Downloading update…"; try { await invoke("install_update"); } catch (err) { b.textContent = `Update failed: ${err}`; } };
});
TAURI?.event?.listen("checking-update", () => { const b = $("updateBanner"); b.textContent = "Checking for updates…"; b.classList.remove("hidden"); });
TAURI?.event?.listen("update-none", () => { const b = $("updateBanner"); if (!/Update ready/.test(b.textContent)) { b.textContent = "You're on the latest version."; setTimeout(() => b.classList.add("hidden"), 4000); } });

bindDetails();
if (store.get("gw.compact", false)) setCompact(true);
loadCached();
load();
