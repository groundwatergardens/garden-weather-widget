// Annual harvest catalogue for Marin / the North Bay coast, plus Peter's own orchard and hives.
// Months are inclusive [start, end] and may wrap the new year (e.g. [11, 3]).
// Fields: note = where / how / use; look = lookalikes & safety (shown with a ⚠); warn = a hazard entry;
// closed = fishery/season closed; tide = best on minus tides.
// Seasons and regulations change yearly: always confirm with CDFW, CDPH and the land manager.

export const CATS = {
  mushroom: ["🍄", "Mushrooms"],
  greens: ["🌿", "Greens, herbs & flowers"],
  fruit: ["🫐", "Wild fruit, nuts & seeds"],
  sea: ["🦀", "Shore & sea"],
  fish: ["🎣", "Fishing"],
  hunt: ["🦌", "Hunting"],
  home: ["🏡", "Home orchard & hives"],
};

export const FORAGE = [
  /* ---------------- Mushrooms ---------------- */
  { cat: "mushroom", name: "Death cap (Amanita phalloides): WARNING", months: [11, 2], peak: [12, 1], warn: true,
    note: "Abundant under coast live oak in winter. It causes most of California's mushroom-poisoning deaths.",
    look: "Mistaken for paddy straws, young puffballs, Caesar's and Agaricus. Never eat a white-gilled mushroom with a sac at the base." },
  { cat: "mushroom", name: "Western destroying angel (Amanita ocreata): WARNING", months: [1, 4], peak: [2, 3], warn: true,
    note: "Pure white and deadly. Fruits under coast live oak in late winter and spring.",
    look: "A white button can look like a puffball or a meadow mushroom. Slice every 'puffball' top to bottom." },
  { cat: "mushroom", name: "Deadly galerina: WARNING", months: [10, 3], warn: true,
    note: "Small brown mushroom on rotting conifer wood. It has the same toxins as the death cap.",
    look: "Grows in clusters on wood like honey mushrooms. Rusty-brown spore print." },
  { cat: "mushroom", name: "Golden chanterelle", months: [11, 3], peak: [1, 2],
    note: "Under coast live oak, and huge in Marin. Fruits 1–2 weeks after a soaking rain and keeps growing for weeks.",
    look: "Jack-o'-lantern (on wood, true gills, orange flesh) and false chanterelle. Chanterelles have blunt false ridges." },
  { cat: "mushroom", name: "Matsutake", months: [11, 1], peak: [11, 12],
    note: "Under tanoak (Mt. Tam, Inverness Ridge) and Bishop pine. Spicy 'red hots' smell, white bruising cinnamon, with a cottony ring. Don't rake the duff.",
    look: "Amanita smithiana (toxic to the kidneys) and other white Amanitas. Check for the smell, a solid tapering stem and no volva." },
  { cat: "mushroom", name: "King bolete (porcini)", months: [11, 1], peak: [11, 12],
    note: "Under Bishop and Monterey pine on the coast. Usually the first big flush after the early rains. Check for worms right away.",
    look: "Bitter bolete (pink pores, bitter), and red-pored boletes. Avoid any blue-bruising bolete with red pores." },
  { cat: "mushroom", name: "Spring king bolete (Sierra)", months: [5, 6],
    note: "Boletus rex-veris under fir and pine in the Sierra as the snow melts." },
  { cat: "mushroom", name: "Hedgehog", months: [12, 3], peak: [1, 2],
    note: "Mixed hardwood and conifer, often near chanterelles. Has teeth instead of gills, and an easy, safe ID." },
  { cat: "mushroom", name: "Black trumpet", months: [12, 3], peak: [1, 2],
    note: "Mossy duff under tanoak and live oak. Hard to see, so once you find one, scan the same spot slowly. Dries beautifully." },
  { cat: "mushroom", name: "Candy cap", months: [12, 2], peak: [1, 1],
    note: "Under oaks and tanoak. Smells of maple syrup when dried. Use in desserts.",
    look: "Other small orange Lactarius species. Candy caps have watery (not white) latex and the maple smell when dry." },
  { cat: "mushroom", name: "Yellowfoot (winter chanterelle)", months: [12, 2], note: "On mossy, rotting conifer wood. Grows in big troops." },
  { cat: "mushroom", name: "Blewit", months: [11, 1], note: "Leaf litter, compost and wood-chip mulch, including your own piles.",
    look: "Purple Cortinarius species have a rusty spore print. Blewits print pinkish." },
  { cat: "mushroom", name: "Oyster mushroom", months: [11, 4], note: "On dead hardwood logs after rain. Also easy to grow on straw or logs at home." },
  { cat: "mushroom", name: "Honey mushroom", months: [11, 1], note: "Clusters at the base of oaks and stumps. Cook thoroughly. Some people react to it.",
    look: "Deadly galerina grows on wood too. Check for a white spore print and a ring." },
  { cat: "mushroom", name: "Shaggy mane", months: [10, 12], note: "Lawns, roadsides and disturbed ground after the first rains. Cook the same day, before it inks.",
    look: "The alcohol inky (Coprinopsis atramentaria) is a problem only with alcohol." },
  { cat: "mushroom", name: "Meadow mushroom & the prince", months: [10, 1], note: "Meadow mushrooms grow in pastures. The prince (almond smell) grows under cypress and eucalyptus.",
    look: "The yellow-staining Agaricus (A. californicus, xanthodermus) smells of phenol. Amanitas have white gills and a volva." },
  { cat: "mushroom", name: "Fried chicken mushroom", months: [11, 3], note: "Lyophyllum decastes in dense clusters on disturbed soil, paths and gardens." },
  { cat: "mushroom", name: "Shrimp russula", months: [11, 1], note: "Under pines. It's the only Russula with a seafood smell as it ages, and its stem stains brown.",
    look: "Many red Russulas are acrid. Taste-test and spit (only for Russula)." },
  { cat: "mushroom", name: "Saffron milk cap", months: [11, 2], note: "Under Monterey and Bishop pine. Orange latex that stains green. Grill or pickle." },
  { cat: "mushroom", name: "Cauliflower mushroom", months: [10, 1], note: "Sparassis at the base of Douglas fir and pine. One find can weigh several pounds. Clean the grit out carefully." },
  { cat: "mushroom", name: "Lion's mane & bear's head", months: [11, 2], note: "Hericium on oak wounds (lion's mane) and on downed conifers (bear's head). Has a crab-like texture." },
  { cat: "mushroom", name: "Chicken of the woods", months: [9, 1], note: "On oak and eucalyptus. Fruits from eucalyptus upset many people's stomachs." },
  { cat: "mushroom", name: "Puffballs (pasture)", months: [10, 2], note: "Only eat ones that are pure white and uniform inside.",
    look: "Amanita buttons show a mushroom outline when sliced. Earthballs are dark and firm inside." },
  { cat: "mushroom", name: "Wood ear & witch's butter", months: [11, 3], note: "Jelly fungi on elder, oak and dead hardwood after rain. Mostly for texture: soups and stir-fries." },
  { cat: "mushroom", name: "Turkey tail", months: [1, 12], note: "Year-round on dead hardwood. Simmer for tea or broth. Not a culinary mushroom." },
  { cat: "mushroom", name: "Lobster mushroom (north coast)", months: [8, 11], note: "Mostly Mendocino north, under conifers. Rare in Marin." },
  { cat: "mushroom", name: "Morels (Sierra burns)", months: [4, 6], note: "Sierra burn scars the spring after a fire. Rare in Marin.",
    look: "False morels (Gyromitra) are toxic. A true morel is hollow from top to bottom when sliced." },

  /* ---------------- Greens, herbs & flowers ---------------- */
  { cat: "greens", name: "Poison hemlock: WARNING", months: [1, 6], peak: [3, 5], warn: true,
    note: "Common along creeks, ditches and disturbed ground in the valley. Purple-blotched hollow stems, mousy smell.",
    look: "Easily confused with wild fennel, wild carrot and cow parsnip. Skip carrot-family plants unless you're 100% sure." },
  { cat: "greens", name: "Miner's lettuce", months: [1, 4], peak: [2, 3], note: "Shady, moist oak and bay woodland. Use raw in salads." },
  { cat: "greens", name: "Stinging nettle", months: [1, 4], peak: [2, 3], note: "Young tops along creeks and in damp clearings. Blanch for soup, pesto and tea." },
  { cat: "greens", name: "Chickweed", months: [12, 3], note: "Moist garden and disturbed soil. Use raw." },
  { cat: "greens", name: "Wild radish & mustard", months: [1, 4], note: "Greens, flower buds (rapini-style) and young pods from fields and roadsides." },
  { cat: "greens", name: "Watercress", months: [2, 5], note: "Clean, flowing water only. Avoid pasture runoff (liver fluke). Cook it if you're unsure of the water." },
  { cat: "greens", name: "Curly dock", months: [2, 4], note: "Young leaves before stalking. High in oxalic acid, so cook it and change the water." },
  { cat: "greens", name: "Dandelion & cat's ear", months: [1, 4], note: "Young leaves before flowering. Use the roots for tea." },
  { cat: "greens", name: "Cleavers", months: [2, 4], note: "Young tips are good cooked or as a spring tonic tea." },
  { cat: "greens", name: "Sour grass (Bermuda buttercup)", months: [12, 4], note: "An invasive oxalis with a lemony taste. Eat small amounts (oxalic acid)." },
  { cat: "greens", name: "Redwood sorrel", months: [2, 6], note: "Under redwoods. A garnish. Eat sparingly." },
  { cat: "greens", name: "Nasturtium", months: [2, 6], note: "An invasive in creekside thickets. Leaves, flowers and pickled seed pods ('capers')." },
  { cat: "greens", name: "Wild onion", months: [3, 5], note: "Grassy hillsides.",
    look: "Death camas looks similar and has no onion smell. No smell, no eat." },
  { cat: "greens", name: "Lamb's quarters", months: [4, 6], note: "Garden and disturbed soil. Cook like spinach." },
  { cat: "greens", name: "Purslane", months: [6, 9], note: "Garden paths and pavement cracks. Succulent and lemony, rich in omega-3s.",
    look: "Spurge (milky sap) grows in the same spots." },
  { cat: "greens", name: "New Zealand spinach", months: [1, 12], note: "Coastal bluffs and dunes, year-round. Blanch it (oxalates)." },
  { cat: "greens", name: "Sea rocket", months: [3, 7], note: "Beach and dune edges. Peppery leaves and young pods." },
  { cat: "greens", name: "Wild fennel", months: [3, 10], note: "Shoots in spring, pollen in summer, seed in fall.",
    look: "Poison hemlock. Fennel smells strongly of anise and has solid, unspotted stems." },
  { cat: "greens", name: "Elderflower", months: [4, 6], note: "Blue elderberry. Use for cordial and fritters. Leave plenty of flowers for the berries." },
  { cat: "greens", name: "Wild rose petals", months: [4, 6], note: "California and Nootka rose. Use for syrup, vinegar and jam." },
  { cat: "greens", name: "Pineapple weed", months: [4, 6], note: "Compacted paths and driveways. A chamomile-like tea." },
  { cat: "greens", name: "Mugwort", months: [3, 9], note: "Artemisia douglasiana along creeks. Use for tea, smudge and dream pillows. Not for pregnancy." },
  { cat: "greens", name: "Yerba santa", months: [5, 9], note: "Chaparral and road cuts. A resinous leaf tea for colds." },
  { cat: "greens", name: "Yerba buena", months: [1, 12], note: "Mint-family groundcover under oaks and bays. For tea, sweetest in spring." },
  { cat: "greens", name: "California bay leaves", months: [1, 12], note: "Much stronger than Mediterranean bay, so use half as much." },

  /* ---------------- Wild fruit, nuts & seeds ---------------- */
  { cat: "fruit", name: "Salmonberry", months: [4, 6], note: "Moist coastal canyons, e.g. Inverness and Bolinas Ridge." },
  { cat: "fruit", name: "Wild strawberry", months: [4, 7], note: "Beach strawberry on coastal bluffs, woodland strawberry in shade. Tiny but intense." },
  { cat: "fruit", name: "Thimbleberry", months: [6, 7], note: "Moist canyon edges. Too soft to carry, so eat it on the spot or make jam." },
  { cat: "fruit", name: "Blackberries", months: [7, 9], peak: [8, 8], note: "The native trailing blackberry tastes better. Himalayan is the invasive one." },
  { cat: "fruit", name: "Oregon grape", months: [6, 8], note: "Tart blue berries for jelly. Use the root for a yellow dye." },
  { cat: "fruit", name: "Manzanita berries", months: [6, 8], note: "For cider: crush and steep, don't boil." },
  { cat: "fruit", name: "Elderberries", months: [7, 9], note: "Cook them. Raw berries, stems and seeds are toxic. Use for syrup, wine and jam." },
  { cat: "fruit", name: "Salal", months: [7, 9], note: "Coastal forest understory. Dark berries for jam and fruit leather." },
  { cat: "fruit", name: "Hazelnut (beaked)", months: [8, 9], note: "Moist north slopes and creeks. Beat the jays and squirrels to them." },
  { cat: "fruit", name: "California wild grape", months: [8, 10], note: "Vitis californica along creeks. Small and tart. Use for juice and jelly, or the leaves for dolmas in spring." },
  { cat: "fruit", name: "Evergreen huckleberry", months: [8, 11], peak: [9, 10], note: "Inverness Ridge and the north slopes of Mt. Tam. A long season." },
  { cat: "fruit", name: "Feral plums & apples", months: [6, 10], note: "Old homestead trees along Sir Francis Drake and the ranch roads." },
  { cat: "fruit", name: "Black walnut", months: [9, 10], note: "Hybrid and black walnuts in the valley. Hull them fast (they stain)." },
  { cat: "fruit", name: "Acorns", months: [9, 11], note: "Leach out the tannins. Valley, black and tanoak acorns are best. Use for flour or acorn mush." },
  { cat: "fruit", name: "Bay nuts", months: [10, 12], note: "Roast them. They taste like bitter chocolate or coffee." },
  { cat: "fruit", name: "Madrone berries", months: [10, 12], note: "Mealy. Cook or dry them, or use for cider." },
  { cat: "fruit", name: "Rose hips", months: [10, 1], note: "Remove the seed hairs. Use for tea and syrup, which are high in vitamin C." },
  { cat: "fruit", name: "Toyon berries", months: [11, 1], note: "Cook or dry them first (raw they contain cyanogens). Mostly leave them for the birds." },
  { cat: "fruit", name: "Mustard seed", months: [6, 8], note: "Strip dry pods of black mustard for homemade mustard." },
  { cat: "fruit", name: "Chia (Salvia columbariae)", months: [5, 7], note: "Inland grassland and chaparral. A traditional seed staple. Shake the heads into a bag." },

  /* ---------------- Shore & sea ---------------- */
  { cat: "sea", name: "Dungeness crab (sport)", months: [11, 6], peak: [11, 1],
    note: "Usually opens in early November, but trap restrictions or delays for whale entanglement are common. Hoop nets and snares work. Check CDFW." },
  { cat: "sea", name: "Rock crab", months: [1, 12], note: "Year-round. Hoop nets or snares from jetties and rocks." },
  { cat: "sea", name: "California mussels", months: [11, 4], tide: true,
    note: "The annual sport quarantine runs May 1–Oct 31. Check CDPH biotoxin alerts even in season.",
    look: "Paralytic shellfish poisoning: cooking doesn't destroy the toxin." },
  { cat: "sea", name: "Clams (Tomales Bay)", months: [1, 12], tide: true, note: "Gaper and Washington clams. Best on minus tides (see Ocean section). Check daily limits." },
  { cat: "sea", name: "Pacific herring run", months: [12, 3], peak: [1, 2], note: "Spawns in SF Bay (Sausalito, Tiburon) and Tomales Bay. Dip-netting or jigging. The roe-on-kelp is a delicacy." },
  { cat: "sea", name: "Purple sea urchin", months: [1, 12], peak: [11, 3], tide: true, note: "Overgrazing the kelp, so taking them helps. Roe is best in winter. Check limits and MPAs." },
  { cat: "sea", name: "Gooseneck barnacles", months: [1, 12], tide: true, note: "Surf-swept rocks at minus tides. Steam them briefly. Check the limit." },
  { cat: "sea", name: "Turban snails", months: [1, 12], tide: true, note: "Black turban snails on intertidal rocks. Cook like escargot." },
  { cat: "sea", name: "Nori & sea lettuce", months: [3, 6], peak: [4, 5], tide: true, note: "Thin sheets on upper rocks on spring minus tides. Needs a fishing license and has a limit. Not in MPAs." },
  { cat: "sea", name: "Kombu, wakame & bull kelp", months: [4, 8], peak: [5, 7], tide: true, note: "Cut above the holdfast so it regrows. Sea palm is off-limits." },
  { cat: "sea", name: "Sea beans (pickleweed)", months: [4, 7], note: "Salicornia tips. Avoid protected marshes and lagoons. Pickle or blanch." },
  { cat: "sea", name: "Surf smelt & night smelt", months: [5, 9], note: "A-frame or jump nets in the surf at outer-coast beaches on summer nights." },
  { cat: "sea", name: "Market squid", months: [6, 10], note: "Jigging under lights in the Bay on summer and fall nights. Sporadic." },
  { cat: "sea", name: "Red abalone", months: [1, 1], closed: true, note: "Recreational fishery closed until April 1, 2036." },

  /* ---------------- Fishing ---------------- */
  { cat: "fish", name: "Surfperch (beach)", months: [12, 5], peak: [2, 4], note: "Barred surfperch off Stinson, Limantour and the Point Reyes beaches. Use sand crabs or grubs." },
  { cat: "fish", name: "Jacksmelt", months: [11, 4], note: "Piers and jetties in the Bay. Use a bobber and squid." },
  { cat: "fish", name: "Sanddabs", months: [1, 12], peak: [10, 2], note: "Boat drifts over sand off Bolinas and the Gate. One of the best-eating fish around." },
  { cat: "fish", name: "Rockfish & lingcod (boat)", months: [4, 12], note: "Depth limits and season dates change yearly." },
  { cat: "fish", name: "California halibut", months: [5, 9], peak: [6, 8], note: "SF Bay and the Bolinas Lagoon flats in summer." },
  { cat: "fish", name: "Striped bass", months: [3, 11], peak: [5, 7], note: "From the surf (Ocean Beach, Stinson) and in the Bay." },
  { cat: "fish", name: "Leopard shark", months: [5, 9], note: "Mudflats in the Bay. Check the size limit." },
  { cat: "fish", name: "Ocean salmon", months: [5, 10], note: "Closed in recent years. Check CDFW for this year's decision." },
  { cat: "fish", name: "Albacore", months: [8, 10], note: "Offshore on warm-water breaks. A long boat run, usually by charter." },
  { cat: "fish", name: "White sturgeon (catch & release)", months: [10, 6], note: "Catch and release only, with a report card. SF Bay and Delta, Oct 1–Jun 30." },
  { cat: "fish", name: "Lagunitas Creek (coho & steelhead)", months: [1, 1], closed: true, note: "Closed to fishing to protect endangered coho. Watch the run instead (see Creek section)." },

  /* ---------------- Hunting (Zone A for Marin; dates set annually) ---------------- */
  { cat: "hunt", name: "Black-tailed deer (Zone A)", months: [7, 9], note: "Archery mid-July to early Aug, general season Aug–Sept. No hunting on Point Reyes NS or MMWD land." },
  { cat: "hunt", name: "Wild turkey (spring)", months: [3, 5], note: "General spring season late March to early May." },
  { cat: "hunt", name: "Wild turkey (fall)", months: [11, 12], note: "Fall either-sex season." },
  { cat: "hunt", name: "Waterfowl", months: [10, 1], note: "Ducks and geese. Balancing Zone dates. Includes Suisun and Delta clubs." },
  { cat: "hunt", name: "Black brant", months: [11, 1], note: "A short coastal season on Tomales Bay and Humboldt Bay." },
  { cat: "hunt", name: "Wilson's snipe", months: [10, 1], note: "Wet pastures and marsh edges." },
  { cat: "hunt", name: "California quail", months: [10, 1], note: "General upland season." },
  { cat: "hunt", name: "Mourning dove", months: [9, 12], note: "Sept 1–15, then a second season Nov–Dec." },
  { cat: "hunt", name: "Eurasian collared-dove", months: [1, 12], note: "Non-native, with no closed season. A license is required." },
  { cat: "hunt", name: "Band-tailed pigeon", months: [12, 1], note: "Short winter season." },
  { cat: "hunt", name: "Western gray squirrel", months: [9, 1], note: "Tree squirrel season, in oak woodland." },
  { cat: "hunt", name: "Brush rabbit", months: [7, 1], note: "Cottontail and brush rabbit season." },
  { cat: "hunt", name: "Wild pig", months: [1, 12], note: "Year-round with a license." },

  /* ---------------- Home orchard & hives (Peter's trees; edit as you confirm varieties) ---------------- */
  { cat: "home", name: "Blueberries", months: [5, 7], note: "Net against birds once the berries color." },
  { cat: "home", name: "Cherry", months: [5, 6], note: "Pick when fully colored and sweet. Birds will beat you, so net early." },
  { cat: "home", name: "Gold Dust peach", months: [6, 7], note: "An early peach. Thin in April for size. Pick when the background color turns from green to gold." },
  { cat: "home", name: "Plums (old Santa Rosa?, feral)", months: [6, 7], note: "The Santa Rosa-type ripens late June. The big feral tree may be earlier." },
  { cat: "home", name: "Raspberries", months: [6, 10], note: "A summer flush, then fall berries if everbearing. Black raspberries: Jun–Jul." },
  { cat: "home", name: "Flavor King pluot", months: [8, 9], note: "Late August. Let them soften on the tree for full flavor." },
  { cat: "home", name: "Apple (Gala?)", months: [8, 9], note: "Late August to September. Seeds turn brown when it's ripe." },
  { cat: "home", name: "Pear", months: [8, 9], note: "Pick firm and ripen off the tree. Tree-ripened pears go mealy." },
  { cat: "home", name: "Table grapes (Flame?)", months: [8, 9], note: "Taste-test, since color isn't a reliable sign of ripeness. Bag clusters against yellowjackets." },
  { cat: "home", name: "Mexicola Grande avocado", months: [8, 10], note: "Thin-skinned and anise-scented. It holds on the tree for weeks." },
  { cat: "home", name: "Fuyu persimmon", months: [10, 12], note: "Non-astringent, so eat it crisp. Clip with a bit of stem." },
  { cat: "home", name: "Satsuma mandarin", months: [11, 1], note: "Holds on the tree a few weeks. Pick before hard freezes." },
  { cat: "home", name: "Meyer lemon", months: [11, 3], note: "The main crop is in winter, with scattered fruit year-round." },
  { cat: "home", name: "Lime (Bearss?)", months: [10, 2], note: "Juiciest when it turns yellow-green. Fully yellow is ripe, not spoiled." },
  { cat: "home", name: "White sapote (Suebelle)", months: [11, 4], note: "Pick mature-green with a bit of stem and ripen indoors. Fallen fruit bruises." },
  { cat: "home", name: "Honey", months: [6, 8], peak: [6, 7], note: "Pull capped supers after the spring flow. Leave enough for fall and winter, then treat for mites." },
];

export const inRange = (m, [s, e]) => (s <= e ? m >= s && m <= e : m >= s || m <= e);
const nextM = (m, k = 1) => ((m - 1 + k) % 12) + 1;

export function status(item, m) {
  if (item.closed) return { closed: true };
  const now = inRange(m, item.months);
  const peak = !!item.peak && inRange(m, item.peak);
  const yearRound = item.months[0] === 1 && item.months[1] === 12;
  const ending = now && !yearRound && !inRange(nextM(m), item.months);
  let startsIn = null;
  if (!now) { if (inRange(nextM(m), item.months)) startsIn = 1; else if (inRange(nextM(m, 2), item.months)) startsIn = 2; }
  return { now, peak, ending, startsIn, yearRound };
}

/** Condition-driven foraging notes. All units in °F / inches. */
export function forageTips({ month, rain14In, rainNext7In, soilF, minusTides }) {
  const tips = [];
  const mushroomSeason = month >= 10 || month <= 3;
  if (mushroomSeason && rain14In != null) {
    if (rain14In >= 1.5 && (soilF == null || (soilF >= 42 && soilF <= 62))) {
      const who = month >= 11 || month <= 1 ? "Matsutake, porcini and chanterelles" : "Chanterelles, hedgehogs and black trumpets";
      tips.push({ level: "good", icon: "🍄", title: "Mushroom flush likely",
        body: `${rain14In.toFixed(1)}″ of rain in the last 2 weeks${soilF != null ? ` and soil at ${Math.round(soilF)}°F` : ""}. ${who} usually appear 1–2 weeks after a soaking rain.` });
    } else if (rain14In < 0.25 && month >= 11) {
      tips.push({ level: "watch", icon: "🍂", title: "Dry spell: mushrooms stalling",
        body: `Only ${rain14In.toFixed(2)}″ in 2 weeks.${rainNext7In >= 1 ? ` ${rainNext7In.toFixed(1)}″ is forecast this week, so expect a flush about 10 days after it.` : " Look on north slopes and in creek drainages."}` });
    }
  }
  if (minusTides?.length) {
    const best = minusTides.reduce((a, b) => (a.v < b.v ? a : b));
    tips.push({ level: "good", icon: "🐚", title: `Minus tide ${best.v.toFixed(1)} ft, ${best.label}`,
      body: `${minusTides.length} daylight minus tide${minusTides.length > 1 ? "s" : ""} in the next 7 days. Good for urchins, gooseneck barnacles and clams${month >= 3 && month <= 7 ? ", and for nori and kelp" : ""}${month >= 11 || month <= 4 ? ", and for mussels (in season)" : ""}.` });
  }
  if (month >= 5 && month <= 10) {
    tips.push({ level: "warn", icon: "🦪", title: "Mussel quarantine (May 1–Oct 31)",
      body: "Don't eat sport-harvested mussels; PSP and domoic acid levels peak in the warm months." });
  }
  return tips;
}

export const FORAGE_RULES =
  "Collecting is generally prohibited on MMWD (Mt. Tam watershed) lands, Marin County Parks, most State Parks and in marine protected areas. Point Reyes NS allows limited personal-use mushroom collecting. Check the current rules for wherever you go.";
