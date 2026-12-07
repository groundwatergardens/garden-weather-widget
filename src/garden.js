// Seasonal gardening calendar tuned for an inland Marin valley (Woodacre / San Geronimo Valley):
// Mediterranean climate, wet winters, summer-dry, cold-air pooling on the valley floor,
// oak woodland + riparian edges. Edit freely — it's plain data.

export const GARDEN_CALENDAR = {
  1: {
    theme: "Deep winter — dormant season, bare-root time",
    tasks: [
      "Plant bare-root fruit trees, cane berries and roses while dormant.",
      "Prune deciduous fruit (apples, pears, plums). Leave apricots and cherries for dry summer weather (Eutypa).",
      "Keep planting natives when soil is moist but not saturated.",
      "Install willow and dogwood live stakes along the creek while they're dormant.",
      "Pull French broom and cape ivy while the soil is soft and roots come out whole.",
      "Start tomatoes and peppers indoors late in the month.",
    ],
    bees: "Colonies are clustered. Heft hives to check stores and don't open them.",
    bloom: ["Manzanita (Arctostaphylos)", "Chaparral currant (Ribes malvaceum)", "Indian plum (Oemleria)", "Silk tassel (Garrya)"],
  },
  2: {
    theme: "Late winter — buds swelling, last bare-root window",
    tasks: [
      "Apply the second dormant copper spray on peaches and nectarines before bud swell, ideally ahead of a dry 24–48 h.",
      "This is the last call for bare-root planting.",
      "Weed early: cut Harding grass and pull broom seedlings before they set seed.",
      "Sudden Oak Death: don't move soil, mulch or wood out of infested areas during the wet season.",
      "Sow peas, fava beans, lettuce and brassica transplants.",
      "Mulch bare soil ahead of spring growth.",
    ],
    bees: "Do a first quick inspection on a warm (60°F+), still afternoon. Start planning for swarm season.",
    bloom: ["Pink-flowering currant (Ribes sanguineum)", "Manzanita", "Early Ceanothus", "Hound's tongue (Adelinia)", "Milkmaids (Cardamine)"],
  },
  3: {
    theme: "Early spring — rains tapering, growth surging",
    tasks: [
      "Last good window to plant natives without summer irrigation.",
      "Pull broom while it's flowering, before seed pods form.",
      "Check the irrigation system: flush lines, replace clogged emitters, test the controller.",
      "Plant potatoes. Pot up tomato and pepper starts.",
      "Watch for slugs and snails on new growth.",
      "Valley-floor frost is still possible on clear nights.",
    ],
    bees: "Swarm season is starting. Add space, inspect every 7–10 days and keep a bait hive ready.",
    bloom: ["Ceanothus (peak)", "Douglas iris", "California poppy", "Lupines", "Blue-eyed grass", "Shooting star"],
  },
  4: {
    theme: "Spring — peak wildflowers, transition to dry season",
    tasks: [
      "Transplant tomatoes, peppers and squash once soil is 60°F+ (see soil temperature above).",
      "Refresh mulch to hold winter moisture into summer.",
      "Bird nesting season: survey before you prune hard or clear brush.",
      "Set the summer irrigation schedule as the rains end.",
      "Thin apple and stone-fruit sets to one fruit every 6–8 inches.",
    ],
    bees: "Nectar flow. Add supers ahead of need.",
    bloom: ["Clarkia (starting)", "Ceanothus", "California buttercup", "Douglas iris", "Sticky monkeyflower", "Columbine"],
  },
  5: {
    theme: "Late spring — grasses curing, fire prep",
    tasks: [
      "Defensible space: mow cured grass early in the morning with non-sparking tools, and limb up ladder fuels.",
      "Finish planting summer vegetables. Succession-sow beans and squash.",
      "Plant natives now only where they'll get irrigation.",
      "Deadhead or leave seed heads for birds depending on the plant.",
    ],
    bees: "Strong flow. Harvest early honey if supers are capped.",
    bloom: ["Clarkia", "Sticky monkeyflower (Diplacus)", "Penstemon", "Salvias", "Yarrow", "California rose"],
  },
  6: {
    theme: "Early summer — dry season settles in",
    tasks: [
      "Water deeply and infrequently. Young natives need water through their first summer or two.",
      "Don't give established summer-dry natives (manzanita, fremontodendron, flannel bush) summer water. Never irrigate inside an oak's dripline.",
      "Prune apricots and cherries now, in dry weather.",
      "Mow before about 10 am and keep power tools away from dry grass on hot afternoons.",
    ],
    bees: "Provide a water source. Start monitoring varroa (alcohol wash or sugar roll).",
    bloom: ["Buckwheats (Eriogonum)", "Narrowleaf milkweed", "Yarrow", "California rose", "Hummingbird sage (finishing)"],
  },
  7: {
    theme: "High summer — peak water demand",
    tasks: [
      "Check emitters and look for dry spots. Irrigation demand is at its yearly peak (see the ET₀ line in the water budget).",
      "Summer-prune fruit trees to control their size.",
      "Harvest regularly, and get ripe fruit off the ground to discourage pests.",
      "Start collecting native seed as it ripens.",
    ],
    bees: "Pull the honey harvest and then treat for mites. Watch for robbing.",
    bloom: ["Buckwheats (pollinator magnets)", "California fuchsia (starting)", "Gumplant", "Milkweed", "Coyote mint"],
  },
  8: {
    theme: "Late summer — seed collecting, fall planning",
    tasks: [
      "Collect seed from Eriogonum, Salvia, native grasses and wildflowers.",
      "Plan fall plantings and order from native nurseries before stock sells out.",
      "Start fall brassica and lettuce seeds.",
      "Fire weather: keep the yard clean and check that hoses reach the perimeter.",
    ],
    bees: "Do the varroa treatment now. Late summer is when mites peak and winter bees are raised.",
    bloom: ["California fuchsia (Epilobium canum)", "Gumplant", "Goldenbush", "Coast aster (starting)"],
  },
  9: {
    theme: "Early fall — get ready for the rains",
    tasks: [
      "Before the first storm, check erosion control: wattles, culverts, swales and outflows.",
      "Sheet-mulch and lay out beds for fall planting.",
      "Cut back irrigation for natives.",
      "Collect acorns from local valley and coast live oaks and plant them fresh once the soil is wet.",
      "Diablo wind season runs Sept–Nov. Watch for Red Flag Warnings.",
    ],
    bees: "Combine weak colonies. Make sure there are enough stores for winter.",
    bloom: ["California fuchsia (peak)", "Goldenrod", "Coast aster", "Coyote brush (starting)"],
  },
  10: {
    theme: "Fall — new water year (Oct 1), planting season opens",
    tasks: [
      "Once the first soaking rain wets the soil, start planting natives. This is the best time of year for it.",
      "Sow wildflower seed and cover crops (fava, vetch, oats) ahead of rain.",
      "Plant garlic and shallots.",
      "Clean gutters, first-flush diverters and rain tanks.",
      "Turn irrigation off after a soaking rain.",
    ],
    bees: "Reduce entrances and fit mouse guards.",
    bloom: ["Coyote brush", "California fuchsia", "Coast aster", "Toyon berries coloring"],
  },
  11: {
    theme: "Late fall — plant with the rains",
    tasks: [
      "Peak native planting season: shrubs, perennials and bunchgrasses.",
      "Plant acorns, and cuttings and live stakes along the riparian edge.",
      "Apply the first dormant copper spray on peaches and nectarines after leaf drop.",
      "Plant spring bulbs. Sow cover crops if you haven't yet.",
      "Irrigation should be off. Winterize backflow devices on exposed pipes.",
    ],
    bees: "Winterize. Leave colonies closed except for quick checks on warm days.",
    bloom: ["Coyote brush", "Toyon berries ripe (bird food)", "Early manzanita"],
  },
  12: {
    theme: "Early winter — storms, dormancy, steady planting",
    tasks: [
      "Keep planting natives in workable soil. Stay off saturated beds so you don't compact them.",
      "Plant willow, dogwood and ninebark live stakes along the creek.",
      "After each storm, walk drainage and erosion control: culverts, wattles, downspouts.",
      "Apply the dormant copper spray on peaches and nectarines if it wasn't done after leaf drop.",
      "Protect citrus, succulents and tender plants on clear, still nights, when the valley floor pools cold air.",
      "Late in the month, bare-root season begins.",
    ],
    bees: "Leave hives closed. Heft to check stores and keep entrances clear.",
    bloom: ["Manzanita (early cultivars)", "Chaparral currant (Ribes malvaceum)", "Toyon berries", "Coyote brush (finishing)"],
  },
};

const OFFSHORE = (deg) => deg >= 0 && deg <= 120; // N through ESE — offshore / Diablo direction for Marin

/**
 * Build condition-driven tips from the forecast.
 * d: daily object (index `t` = today), h: hourly, cur: current, imperial: bool
 */
export function dynamicTips({ daily, t, hourly, hourIdx, current, imperial, month }) {
  const tips = [];
  const F = (c) => (imperial ? c : c * 9 / 5 + 32); // normalize to °F for thresholds
  const IN = (v) => (imperial ? v : v / 25.4);        // normalize to inches
  const MPH = (v) => (imperial ? v : v / 1.609);
  const dayName = (i) => i === t ? "today" : i === t + 1 ? "tomorrow" :
    new Date(daily.time[i] + "T12:00").toLocaleDateString(undefined, { weekday: "short" });
  const fmtT = (v) => `${Math.round(v)}°${imperial ? "F" : "C"}`;
  const fmtP = (v) => imperial ? `${v.toFixed(2)}″` : `${v.toFixed(0)} mm`;

  const next = [...Array(7).keys()].map((k) => t + k).filter((i) => i < daily.time.length);
  const past = [...Array(7).keys()].map((k) => t - 1 - k).filter((i) => i >= 0);
  const sum = (arr, key) => arr.reduce((s, i) => s + (daily[key][i] ?? 0), 0);

  // Frost
  const frost = next.filter((i) => F(daily.temperature_2m_min[i]) <= 34);
  if (frost.length) {
    const coldest = frost.reduce((a, b) => daily.temperature_2m_min[a] < daily.temperature_2m_min[b] ? a : b);
    const hard = F(daily.temperature_2m_min[coldest]) <= 28;
    tips.push({
      level: hard ? "warn" : "watch",
      icon: "❄️",
      title: `${hard ? "Hard frost" : "Frost"} risk ${frost.map(dayName).join(", ")}`,
      body: `Low near ${fmtT(daily.temperature_2m_min[coldest])} ${dayName(coldest)}. The valley floor and low spots can run 3–6° colder than the forecast. Cover citrus, succulents and tender transplants, and water dry soil the afternoon before, since moist soil holds heat.`,
    });
  }

  // Heavy rain / AR
  const next3 = next.slice(0, 3);
  const rain3 = sum(next3, "precipitation_sum");
  const rain7 = sum(next, "precipitation_sum");
  const pastRain2 = sum(past.slice(0, 2), "precipitation_sum");
  const pastRain7 = sum(past, "precipitation_sum");
  if (IN(rain3) >= 2) {
    tips.push({
      level: "warn", icon: "🌊",
      title: `Heavy rain: ~${fmtP(rain3)} in 3 days`,
      body: "Before it arrives, clear culverts and downspouts, check wattles and swales, and stake new plantings on slopes. Don't work the soil until it drains.",
    });
  } else {
    const rainDay = next3.find((i) => IN(daily.precipitation_sum[i]) >= 0.25 && (daily.precipitation_probability_max[i] ?? 0) >= 50);
    if (rainDay !== undefined && month >= 9 || rainDay !== undefined && month <= 4) {
      tips.push({
        level: "good", icon: "🌱",
        title: `Planting window ahead of rain ${dayName(rainDay)}`,
        body: `${fmtP(daily.precipitation_sum[rainDay])} expected. Plant natives and sow wildflower or cover-crop seed just before it, so the rain waters them in.`,
      });
    }
  }

  if (IN(pastRain2) >= 1) {
    tips.push({
      level: "watch", icon: "👢",
      title: "Soil is saturated",
      body: `${fmtP(pastRain2)} fell in the last 2 days. Stay off beds and clay for 2–3 dry days to avoid compacting the soil. Walk the drainage and look for erosion.`,
    });
  }

  // Dry spell in wet season
  const wetSeason = month >= 11 || month <= 4;
  if (wetSeason && IN(rain7) < 0.1 && IN(pastRain7) < 0.1) {
    tips.push({
      level: "watch", icon: "💧",
      title: "Dry stretch in the rainy season",
      body: "There's been no meaningful rain in two weeks of data. Give first-year plantings one deep hand-watering this week.",
    });
  }

  // Dormant spray window (Nov–Feb): two dry days
  if ((month >= 11 || month <= 2) && t + 1 < daily.time.length) {
    const dry2 = [t, t + 1].every((i) => IN(daily.precipitation_sum[i]) < 0.02 && (daily.precipitation_probability_max[i] ?? 0) < 30);
    if (dry2 && F(daily.temperature_2m_max[t]) > 40) {
      tips.push({
        level: "good", icon: "🍑",
        title: "Dry spray window today–tomorrow",
        body: "Today and tomorrow look dry, which suits a dormant copper spray for peach leaf curl. It needs about 24 h dry after application.",
      });
    }
  }

  // Heat
  const hot = next.filter((i) => F(daily.temperature_2m_max[i]) >= 95);
  if (hot.length) {
    tips.push({
      level: "warn", icon: "🔥",
      title: `Heat ${hot.map(dayName).join(", ")}`,
      body: `Highs up to ${fmtT(Math.max(...hot.map((i) => daily.temperature_2m_max[i])))}. Water early in the morning, shade new transplants, and don't prune or fertilize.`,
    });
  }

  // Fire weather — offshore wind + low RH (current), or strong gusts
  const rh = current.relative_humidity_2m;
  const gust = MPH(current.wind_gusts_10m ?? 0);
  if ((OFFSHORE(current.wind_direction_10m) && rh <= 25 && gust >= 15) || (rh <= 15 && gust >= 25)) {
    tips.push({
      level: "warn", icon: "🚩",
      title: "Fire weather: offshore wind + dry air",
      body: `RH ${rh}%, gusts ${Math.round(gust)} mph from the ${current.wind_direction_10m}°. Don't run mowers, trimmers or grinders, and check the NWS alerts below.`,
    });
  } else {
    const windy = next.filter((i) => MPH(daily.wind_gusts_10m_max[i]) >= 40);
    if (windy.length) tips.push({
      level: "watch", icon: "🌬️",
      title: `Strong gusts ${windy.map(dayName).join(", ")}`,
      body: "Stake young trees, secure shade cloth and row covers, and check for limbs over structures. Saturated soil plus wind topples oaks and bays.",
    });
  }

  // Water budget (dry season emphasis)
  const et7 = sum(next, "et0_fao_evapotranspiration");
  const deficit = IN(et7) - IN(rain7);
  if (!wetSeason && deficit > 0.3) {
    tips.push({
      level: "info", icon: "🚿",
      title: `Irrigation demand ≈ ${(imperial ? deficit : deficit * 25.4).toFixed(imperial ? 2 : 0)}${imperial ? "″" : " mm"} this week`,
      body: "That's reference ET₀ minus forecast rain. Turf and vegetables need roughly all of it, fruit trees 50–80%, and established summer-dry natives close to none.",
    });
  }

  // Soil temperature → sowing guide
  const soil = hourly?.soil_temperature_6cm?.[hourIdx];
  if (soil != null) {
    const sF = F(soil);
    let body;
    if (sF < 45) body = "Too cold for most seed. Use transplants, and sow only fava beans and garlic.";
    else if (sF < 50) body = "Fava beans, peas and spinach will germinate slowly. Hold off on everything else.";
    else if (sF < 60) body = "Good for peas, lettuce, brassicas, beets and carrots. Too cool for beans and squash.";
    else if (sF < 68) body = "Beans, squash and corn will germinate. Tomatoes can go out.";
    else body = "Warm soil: everything germinates, including peppers, melons and basil.";
    tips.push({ level: "info", icon: "🌡️", title: `Soil (6 cm) ${fmtT(soil)}`, body });
  }

  return tips;
}
