// Irrigation hydrozones. kc = monthly crop coefficient (Jan..Dec), rate = applied inches/hour, eff = efficiency.
// Edit in Settings → Irrigation zones (saved per computer) or change these defaults.

export const DEFAULT_ZONES = [
  { name: "Natives (establishing)", rate: 0.25, eff: 0.85, kc: [0.3, 0.3, 0.3, 0.35, 0.4, 0.4, 0.4, 0.4, 0.35, 0.3, 0.3, 0.3] },
  { name: "Orchard (deciduous)", rate: 0.25, eff: 0.85, kc: [0, 0, 0.45, 0.6, 0.75, 0.85, 0.9, 0.9, 0.8, 0.6, 0.2, 0] },
  { name: "Citrus, avocado, sapote", rate: 0.25, eff: 0.85, kc: [0.5, 0.5, 0.55, 0.6, 0.65, 0.7, 0.7, 0.7, 0.65, 0.6, 0.55, 0.5] },
  { name: "Berries & grapes", rate: 0.3, eff: 0.85, kc: [0.2, 0.2, 0.4, 0.6, 0.8, 0.9, 0.9, 0.85, 0.7, 0.5, 0.3, 0.2] },
  { name: "Vegetables", rate: 0.5, eff: 0.8, kc: [0.6, 0.6, 0.7, 0.8, 0.9, 1.0, 1.0, 1.0, 0.9, 0.8, 0.7, 0.6] },
  { name: "Natives (established)", rate: 0.25, eff: 0.85, kc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
];

/**
 * Weekly runtime per zone for the next 7 days.
 * et7, rain7: inches; recentRain7: inches over the past week (soil carry-over).
 */
export function zoneRuntimes(zones, month, et7, rain7, recentRain7) {
  // Effective rain: ~75% of forecast rain plus half of last week's (stored in soil), capped.
  const effRain = 0.75 * rain7 + Math.min(0.5 * recentRain7, 1.0);
  return zones.map((z) => {
    const kc = z.kc[month - 1] ?? 0;
    const need = Math.max(0, et7 * kc - effRain);
    const minutes = need > 0 ? (need / (z.rate * z.eff)) * 60 : 0;
    const sessions = minutes > 90 ? 3 : minutes > 40 ? 2 : minutes > 0 ? 1 : 0;
    return { ...z, kc, demand: et7 * kc, need, minutes: Math.round(minutes), sessions };
  });
}
