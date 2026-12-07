// Peter's orchard. Edit freely: chill is in chill hours (32–45°F), [low, high];
// protect = °F at which to cover / protect evergreen fruit trees.
// "?" in a name = variety not confirmed; the range is widened to cover likely candidates.

export const TREES = [
  { name: "Pear (old, maybe Warren?)", kind: "deciduous", chill: [600, 800], bloom: [3, 4], diseases: ["fireblight"],
    note: "Warren is normally fireblight-resistant, so heavy blight hints at another variety (Bartlett-type, ~800 h). Prune out strikes 8–12″ below the canker in dry summer weather and sterilize your tools." },
  { name: "Flavor King pluot", kind: "deciduous", chill: [400, 400], bloom: [2, 3], diseases: ["brownrot"],
    note: "Needs a Japanese plum or pluot pollinizer. A Santa Rosa (if that's what the old plum is) works." },
  { name: "Fuyu persimmon", kind: "deciduous", chill: [100, 200], bloom: [4, 5], diseases: [],
    note: "Low chill and few pests. It ripens now, so pick before the birds get them." },
  { name: "Cherry (variety ?)", kind: "deciduous", chill: [400, 800], bloom: [3, 4], diseases: ["brownrot"],
    note: "Low-chill types (Minnie Royal, Royal Lee) need 200–400 h; Bing-types need 700+. Bloom timing will tell you which it is." },
  { name: "Gold Dust peach", kind: "deciduous", chill: [500, 600], bloom: [2, 3], diseases: ["leafcurl", "brownrot"],
    note: "Dormant copper sprays for leaf curl: after leaf drop, and again before bud swell." },
  { name: "Apple (Gala?)", kind: "deciduous", chill: [500, 600], bloom: [3, 4], diseases: ["fireblight"],
    note: "Gala needs a pollinizer (Fuji, Granny Smith, crabapples)." },
  { name: "Feral plum (large)", kind: "deciduous", chill: [300, 500], bloom: [1, 3], diseases: ["brownrot"],
    note: "Probably a cherry plum (Prunus cerasifera) or a seedling. It blooms very early." },
  { name: "Old plum (Santa Rosa?)", kind: "deciduous", chill: [250, 300], bloom: [2, 3], diseases: ["brownrot"],
    note: "Santa Rosa is self-fruitful and pollinizes the pluot." },
  { name: "Blueberries", kind: "deciduous", chill: [150, 800], bloom: [3, 4], diseases: [],
    note: "Southern highbush types need 150–500 h, northern 800+. Keep soil acidic (pH 4.5–5.5)." },
  { name: "Raspberry (variety ?)", kind: "cane", chill: [400, 800], bloom: [4, 6], diseases: [],
    note: "Everbearing types are lower-chill than summer-bearers." },
  { name: "Black raspberry", kind: "cane", chill: [800, 1000], bloom: [4, 5], diseases: [],
    note: "A high-chill northern species that may sulk in mild winters." },
  { name: "Table grapes (Flame?)", kind: "vine", chill: [100, 150], bloom: [4, 5], diseases: ["powdery"],
    note: "Prune spurs in late winter. Powdery mildew risk climbs on warm spring days (70–85°F)." },
  // Evergreen / frost-tender — protect thresholds are for fruit + young growth
  { name: "Mexicola Grande avocado", kind: "evergreen", protect: 25, note: "Mexican-race avocado, survives about 20°F. Fruit and new flushes burn below about 25°F." },
  { name: "Meyer lemon", kind: "evergreen", protect: 28, note: "Ripe fruit and blossoms are damaged at about 26–28°F." },
  { name: "Lime (Bearss?)", kind: "evergreen", protect: 30, note: "The most tender citrus here. Bearss limes turn yellow when fully ripe, which matches what you're seeing." },
  { name: "Satsuma mandarin", kind: "evergreen", protect: 27, note: "The hardiest citrus here (wood to about 22°F), but the fruit on the tree now freezes around 27°F." },
  { name: "White sapote (Suebelle)", kind: "evergreen", protect: 26, note: "Mature trees take about 24°F, young ones about 26–28°F." },
];

/** Degree-hours above 60°F for hours in [start, end). */
function degreeHours(temps) { return temps.reduce((s, t) => s + (t != null && t > 60 ? t - 60 : 0), 0); }

/**
 * Disease / risk models from hourly data (°F, inches, RH%).
 * h: { time[], tempF[], precip[], rh[] }, nowIdx: index of the current hour.
 * Returns an object keyed by disease with {level: 'low'|'moderate'|'high'|'extreme', text}.
 */
export function diseaseRisk(h, nowIdx, month) {
  const out = {};
  const wet = (i) => (h.precip[i] ?? 0) > 0.005 || (h.rh[i] ?? 0) >= 90;
  const win = (a, b) => [...Array(Math.max(0, b - a)).keys()].map((k) => a + k).filter((i) => i >= 0 && i < h.time.length);

  // Fireblight (simplified Cougarblight): 4-day degree-hours >60°F plus wetting, during bloom.
  {
    const past = win(nowIdx - 72, nowIdx + 24); // 3 days back + next 24 h
    const dh = degreeHours(past.map((i) => h.tempF[i]));
    const anyWet = past.some(wet) || win(nowIdx, nowIdx + 48).some(wet);
    const level = dh < 150 ? "low" : dh < 300 ? "moderate" : dh < 500 ? "high" : "extreme";
    out.fireblight = { level: anyWet ? level : level === "low" ? "low" : "moderate", dh: Math.round(dh), wet: anyWet,
      text: `${Math.round(dh)} degree-hours >60°F over 4 days${anyWet ? " with wetting" : ", dry"}` };
  }
  // Brown rot blossom blight: hours wet at 50–77°F in the next 48 h.
  {
    const hrs = win(nowIdx, nowIdx + 48).filter((i) => wet(i) && h.tempF[i] >= 50 && h.tempF[i] <= 77).length;
    out.brownrot = { level: hrs >= 12 ? "high" : hrs >= 6 ? "moderate" : "low", text: `${hrs} wet hours at 50–77°F in the next 48 h` };
  }
  // Powdery mildew (Gubler-Thomas style): consecutive days with ≥6 h at 70–85°F.
  {
    let streak = 0, best = 0;
    for (let d = -3; d < 4; d++) {
      const hrs = win(nowIdx + d * 24, nowIdx + (d + 1) * 24).filter((i) => h.tempF[i] >= 70 && h.tempF[i] <= 85).length;
      streak = hrs >= 6 ? streak + 1 : 0; best = Math.max(best, streak);
    }
    out.powdery = { level: best >= 3 ? "high" : best >= 1 ? "moderate" : "low", text: `${best} consecutive day(s) with 6+ h at 70–85°F` };
  }
  // Peach leaf curl: dormant-spray windows Nov–Feb, need ~48 h dry and > 40°F
  {
    const dormant = month >= 11 || month <= 2;
    const next48 = win(nowIdx, nowIdx + 48);
    const dry = next48.reduce((a, i) => a + (h.precip[i] ?? 0), 0) < 0.03;
    const warmEnough = next48.some((i) => h.tempF[i] > 40);
    out.leafcurl = dormant
      ? { level: dry && warmEnough ? "window" : "wait", text: dry && warmEnough ? "dry 48 h ahead: good spray window" : "rain or cold within 48 h: wait" }
      : { level: "off", text: "outside dormant season" };
  }
  return out;
}

export const DISEASE_LABEL = { fireblight: "Fireblight", brownrot: "Brown rot", powdery: "Powdery mildew", leafcurl: "Leaf curl spray" };
