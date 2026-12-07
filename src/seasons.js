// Foraging, fishing & hunting calendar for Marin / the North Bay coast.
// Months are inclusive [start, end] and may wrap the new year (e.g. [11, 3]).
// Seasons and regulations change yearly: always confirm with CDFW, CDPH and the land manager.

export const CATS = {
  mushroom: ["🍄", "Mushrooms"],
  sea: ["🦀", "Shore & sea"],
  fish: ["🎣", "Fishing"],
  plant: ["🌿", "Plants & fruit"],
  hunt: ["🦌", "Hunting"],
};

export const FORAGE = [
  // Mushrooms
  { cat: "mushroom", name: "Death cap (Amanita phalloides): WARNING", months: [11, 2], peak: [12, 1], warn: true,
    note: "Abundant under coast live oaks in winter. It causes most of California's mushroom-poisoning deaths. Never eat a white-gilled mushroom you haven't identified with certainty." },
  { cat: "mushroom", name: "Golden chanterelle", months: [11, 3], peak: [1, 2],
    note: "Under coast live oak. Fruits about 1–2 weeks after a soaking rain and keeps growing for weeks." },
  { cat: "mushroom", name: "King bolete (porcini)", months: [11, 1], peak: [11, 12],
    note: "Under Bishop and Monterey pine on the coast, e.g. Inverness Ridge. Usually the first big flush after the early rains." },
  { cat: "mushroom", name: "Black trumpet", months: [12, 3], peak: [1, 2], note: "Under tanoak and live oak, in mossy duff. Hard to spot." },
  { cat: "mushroom", name: "Hedgehog", months: [12, 3], peak: [1, 2], note: "Mixed hardwood and conifer forest. Look for teeth instead of gills." },
  { cat: "mushroom", name: "Candy cap", months: [12, 2], peak: [1, 1], note: "Under oaks and tanoak. Smells of maple syrup when dried." },
  { cat: "mushroom", name: "Yellowfoot (winter chanterelle)", months: [12, 2], note: "On mossy, rotting conifer wood." },
  { cat: "mushroom", name: "Blewit", months: [11, 1], note: "In leaf litter and compost, including garden mulch piles." },
  { cat: "mushroom", name: "Oyster mushroom", months: [11, 4], note: "On dead hardwood logs after rain." },
  { cat: "mushroom", name: "Chicken of the woods", months: [9, 1], note: "On oak and eucalyptus. Fruits from eucalyptus upset many people's stomachs." },
  { cat: "mushroom", name: "Morels (Sierra burns)", months: [4, 6], note: "Sierra burn scars the spring after a fire. Rare in Marin." },

  // Shore & sea
  { cat: "sea", name: "Dungeness crab (sport)", months: [11, 6], peak: [11, 1],
    note: "Usually opens in early November, but trap restrictions or delays for whale entanglement are common. Check CDFW." },
  { cat: "sea", name: "Rock crab", months: [1, 12], note: "Year-round. Hoop nets or snares from jetties and rocks." },
  { cat: "sea", name: "California mussels", months: [11, 4],
    note: "The annual sport quarantine runs May 1–Oct 31. Check CDPH biotoxin alerts even in season." },
  { cat: "sea", name: "Clams (Tomales Bay)", months: [1, 12], tide: true,
    note: "Gaper and Washington clams. Best on minus tides (see Ocean section)." },
  { cat: "sea", name: "Pacific herring run", months: [12, 3], peak: [1, 2], note: "Spawns in SF Bay (Sausalito, Tiburon). Dip-netting or jigging." },
  { cat: "sea", name: "Seaweeds (nori, kombu, wakame)", months: [4, 7], peak: [5, 6], tide: true,
    note: "Harvest on spring minus tides. Sea palm is off-limits." },
  { cat: "sea", name: "Red abalone", months: [1, 1], closed: true, note: "Fishery closed. Check CDFW." },

  // Fishing
  { cat: "fish", name: "Surfperch (beach)", months: [12, 5], peak: [2, 4], note: "Barred surfperch off Stinson, Limantour and the Point Reyes beaches." },
  { cat: "fish", name: "Rockfish & lingcod (boat)", months: [4, 12], note: "Depth limits and season dates change yearly." },
  { cat: "fish", name: "California halibut", months: [5, 9], peak: [6, 8], note: "SF Bay and Bolinas Lagoon flats in summer." },
  { cat: "fish", name: "Ocean salmon", months: [5, 10], note: "Closed in recent years. Check CDFW for this year's decision." },
  { cat: "fish", name: "Striped bass", months: [3, 11], peak: [5, 7], note: "From the surf and in the Bay." },

  // Plants & fruit
  { cat: "plant", name: "Miner's lettuce", months: [1, 4], peak: [2, 3], note: "Shady, moist oak and bay woodland." },
  { cat: "plant", name: "Stinging nettle", months: [1, 4], peak: [2, 3], note: "Young tops along creeks. Blanch before eating." },
  { cat: "plant", name: "Chickweed", months: [12, 3], note: "In disturbed, moist garden soil." },
  { cat: "plant", name: "Wild radish & mustard", months: [1, 4], note: "Greens, flowers and young pods." },
  { cat: "plant", name: "Redwood sorrel", months: [2, 6], note: "Under redwoods. Eat in small amounts (oxalic acid)." },
  { cat: "plant", name: "Wild fennel", months: [3, 10], note: "Shoots in spring, pollen in summer, seed in fall." },
  { cat: "plant", name: "Elderflower", months: [4, 6], note: "Blue elderberry. Use for cordial and fritters." },
  { cat: "plant", name: "Thimbleberry", months: [6, 7] , note: "Moist canyon edges." },
  { cat: "plant", name: "Blackberries", months: [7, 9], peak: [8, 8], note: "Native trailing blackberry is the tastier one. Himalayan is the invasive." },
  { cat: "plant", name: "Elderberries", months: [7, 9], note: "Cook them. Raw berries, stems and seeds are toxic." },
  { cat: "plant", name: "Manzanita berries", months: [6, 8], note: "For cider. Steep, don't boil." },
  { cat: "plant", name: "Evergreen huckleberry", months: [8, 11], peak: [9, 10], note: "Inverness Ridge and Mt. Tam's north slopes." },
  { cat: "plant", name: "Acorns", months: [9, 11], note: "Leach out the tannins. Valley oak and black oak are best." },
  { cat: "plant", name: "Bay nuts", months: [10, 12], note: "Roast them. They taste like bitter chocolate or coffee." },
  { cat: "plant", name: "Rose hips", months: [10, 1], note: "California and Nootka rose. Use for tea and syrup." },
  { cat: "plant", name: "Yerba buena", months: [1, 12], note: "For tea. Year-round, sweetest in spring." },

  // Hunting (Zone A for Marin) — exact dates set annually
  { cat: "hunt", name: "Black-tailed deer (Zone A)", months: [7, 9], note: "Archery mid-July to early Aug, general season Aug–Sept. Dates are set each year." },
  { cat: "hunt", name: "Wild turkey (spring)", months: [3, 5], note: "General spring season late March to early May." },
  { cat: "hunt", name: "Wild turkey (fall)", months: [11, 12], note: "Fall either-sex season." },
  { cat: "hunt", name: "Waterfowl", months: [10, 1], note: "Ducks and geese. Balancing Zone dates." },
  { cat: "hunt", name: "California quail", months: [10, 1], note: "General upland season." },
  { cat: "hunt", name: "Mourning dove", months: [9, 12], note: "Sept 1–15, then a second season Nov–Dec." },
  { cat: "hunt", name: "Band-tailed pigeon", months: [12, 1], note: "Short winter season." },
  { cat: "hunt", name: "Wild pig", months: [1, 12], note: "Year-round with a license." },
];

export const inRange = (m, [s, e]) => (s <= e ? m >= s && m <= e : m >= s || m <= e);
const nextM = (m, k = 1) => ((m - 1 + k) % 12) + 1;

export function status(item, m) {
  if (item.closed) return { closed: true };
  const now = inRange(m, item.months);
  const peak = !!item.peak && inRange(m, item.peak);
  const ending = now && !(item.months[0] === 1 && item.months[1] === 12) && !inRange(nextM(m), item.months);
  let startsIn = null;
  if (!now) { if (inRange(nextM(m), item.months)) startsIn = 1; else if (inRange(nextM(m, 2), item.months)) startsIn = 2; }
  return { now, peak, ending, startsIn };
}

/** Condition-driven foraging notes. All units in °F / inches. */
export function forageTips({ month, rain14In, rainNext7In, soilF, minusTides }) {
  const tips = [];
  const mushroomSeason = month >= 10 || month <= 3;
  if (mushroomSeason && rain14In != null) {
    if (rain14In >= 1.5 && (soilF == null || (soilF >= 42 && soilF <= 62))) {
      tips.push({ level: "good", icon: "🍄", title: "Mushroom flush likely",
        body: `${rain14In.toFixed(1)}″ of rain in the last 2 weeks${soilF != null ? ` and soil at ${Math.round(soilF)}°F` : ""}. Chanterelles and hedgehogs usually appear 1–2 weeks after a soaking rain.` });
    } else if (rain14In < 0.25 && month >= 11) {
      tips.push({ level: "watch", icon: "🍂", title: "Dry spell: mushrooms stalling",
        body: `Only ${rain14In.toFixed(2)}″ in 2 weeks.${rainNext7In >= 1 ? ` ${rainNext7In.toFixed(1)}″ is forecast this week, so expect a flush about 10 days after it.` : " Look on north slopes and in creek drainages."}` });
    }
  }
  if (minusTides?.length) {
    const best = minusTides.reduce((a, b) => (a.v < b.v ? a : b));
    tips.push({ level: "good", icon: "🐚", title: `Minus tide ${best.v.toFixed(1)} ft, ${best.label}`,
      body: `${minusTides.length} daylight minus tide${minusTides.length > 1 ? "s" : ""} in the next 7 days. Good for tidepooling and clamming${month >= 4 && month <= 7 ? ", and for seaweed" : ""}.` });
  }
  if (month >= 5 && month <= 10) {
    tips.push({ level: "warn", icon: "🦪", title: "Mussel quarantine (May 1–Oct 31)",
      body: "Don't eat sport-harvested mussels; PSP and domoic acid levels peak in the warm months." });
  }
  return tips;
}

export const FORAGE_RULES =
  "Collecting is generally prohibited on MMWD (Mt. Tam watershed) lands, Marin County Parks and most State Parks. Point Reyes NS allows limited personal-use mushroom collecting. Check the current rules for wherever you go.";
