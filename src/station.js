// Personal weather station: Home Assistant on the LAN first, then the Ambient Weather cloud API.
// Everything is normalized to °F / inches / mph / % so the rest of the app can convert for display.

export const HA_ROLES = {
  temp: "Outdoor temperature",
  humidity: "Outdoor humidity",
  rainToday: "Rain today",
  rainEvent: "Rain event / storm total",
  rainRate: "Rain rate",
  rainWeek: "Rain this week",
  rainMonth: "Rain this month",
  rainYear: "Rain this year",
  wind: "Wind speed",
  gust: "Wind gust",
  windDir: "Wind direction",
  soilMoisture: "Soil moisture",
  soilTemp: "Soil temperature",
  pressure: "Pressure",
};

const lc = (s) => String(s || "").toLowerCase();

/** Best-guess entity for each role from /api/states. */
export function autodetectHA(states) {
  const sensors = states.filter((s) => s.entity_id.startsWith("sensor."));
  const name = (s) => lc(s.entity_id + " " + (s.attributes?.friendly_name || ""));
  const unit = (s) => lc(s.attributes?.unit_of_measurement);
  const dc = (s) => lc(s.attributes?.device_class);
  const notIndoor = (s) => !/indoor|inside|inner|room|bed|kitchen|living|office|cpu|battery|esp/.test(name(s));
  const pick = (pred, prefer) => {
    const c = sensors.filter(pred);
    if (!c.length) return "";
    const p = prefer ? c.find((s) => prefer.test(name(s))) : null;
    return (p || c[0]).entity_id;
  };
  const isRainUnit = (s) => /^(in|mm|inch|inches)$/.test(unit(s)) || dc(s) === "precipitation";
  return {
    temp: pick((s) => (dc(s) === "temperature" || /°[fc]/.test(unit(s))) && notIndoor(s) && !/soil|dew|feels|chill|heat/.test(name(s)), /outdoor|outside|temp(erature)?$/),
    humidity: pick((s) => (dc(s) === "humidity" || unit(s) === "%") && /humid/.test(name(s)) && notIndoor(s) && !/soil/.test(name(s)), /outdoor|outside/),
    rainToday: pick((s) => isRainUnit(s) && /daily|today|day/.test(name(s))),
    rainEvent: pick((s) => isRainUnit(s) && /event|storm/.test(name(s))),
    rainRate: pick((s) => /(in|mm)\/h/.test(unit(s)) || (/rate/.test(name(s)) && /rain/.test(name(s)))),
    rainWeek: pick((s) => isRainUnit(s) && /week/.test(name(s))),
    rainMonth: pick((s) => isRainUnit(s) && /month/.test(name(s))),
    rainYear: pick((s) => isRainUnit(s) && /year/.test(name(s))),
    wind: pick((s) => (dc(s) === "wind_speed" || /mph|km\/h|m\/s/.test(unit(s))) && !/gust|max/.test(name(s)), /wind/),
    gust: pick((s) => (dc(s) === "wind_speed" || /mph|km\/h|m\/s/.test(unit(s))) && /gust/.test(name(s))),
    windDir: pick((s) => /wind/.test(name(s)) && /dir|bearing/.test(name(s)) && !/card/.test(name(s))),
    soilMoisture: pick((s) => /soil/.test(name(s)) && (dc(s) === "moisture" || unit(s) === "%")),
    soilTemp: pick((s) => /soil/.test(name(s)) && (dc(s) === "temperature" || /°[fc]/.test(unit(s)))),
    pressure: pick((s) => dc(s) === "pressure" || dc(s) === "atmospheric_pressure" || /inhg|hpa|mbar/.test(unit(s)), /rel|baro/),
  };
}

function toStd(value, unitRaw) {
  const v = parseFloat(value);
  if (!isFinite(v)) return null;
  const u = lc(unitRaw);
  if (u === "°c") return v * 9 / 5 + 32;
  if (u === "mm") return v / 25.4;
  if (u === "mm/h") return v / 25.4;
  if (u === "km/h") return v / 1.609;
  if (u === "m/s") return v * 2.237;
  if (u === "hpa" || u === "mbar") return v; // pressure kept in hPa
  if (u === "inhg") return v * 33.8639;
  return v;
}

export function normalizeHA(states, map) {
  const byId = Object.fromEntries(states.map((s) => [s.entity_id, s]));
  const out = { source: "Home Assistant", time: null };
  for (const role of Object.keys(HA_ROLES)) {
    const id = map?.[role];
    const s = id && byId[id];
    if (!s || s.state === "unavailable" || s.state === "unknown") continue;
    out[role] = role === "windDir" ? parseFloat(s.state) : toStd(s.state, s.attributes?.unit_of_measurement);
    const t = new Date(s.last_updated || s.last_changed);
    if (!out.time || t > out.time) out.time = t;
  }
  return out.temp != null || out.rainToday != null ? out : null;
}

export function normalizeAmbient(dev) {
  const d = dev?.lastData || {};
  const n = (k) => (typeof d[k] === "number" ? d[k] : null);
  const soilTemp = n("soiltemp1f") ?? n("soiltemp1");
  return {
    source: `Ambient Weather${dev?.info?.name ? " · " + dev.info.name : ""}`,
    time: d.dateutc ? new Date(d.dateutc) : null,
    temp: n("tempf"), humidity: n("humidity"),
    rainToday: n("dailyrainin"), rainEvent: n("eventrainin"), rainRate: n("hourlyrainin"),
    rainWeek: n("weeklyrainin"), rainMonth: n("monthlyrainin"), rainYear: n("yearlyrainin"),
    wind: n("windspeedmph"), gust: n("windgustmph"), windDir: n("winddir"),
    soilMoisture: n("soilhum1"), soilTemp,
    pressure: n("baromrelin") != null ? n("baromrelin") * 33.8639 : null,
  };
}
