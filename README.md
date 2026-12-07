# Garden Weather — desktop widget (Tauri 2)

A frameless desktop widget for Woodacre / the San Geronimo Valley. Every section collapses, and charts are used wherever they read better than text.

## Sections
- **Now:** conditions from the model, plus readings from your own station when one is set up (Home Assistant on your home network, otherwise the Ambient Weather API).
- **NWS alerts.**
- **Forecast:** 24-hour chart and 7 days.
- **Garden:**
  - Tips driven by the forecast, and a 14-day rain vs. ET₀ chart.
  - **Season rain vs. the 1991–2020 normal and last season.**
  - **Irrigation minutes per zone this week.**
  - Season stats: chill hours and chill portions compared with typical and last winter, frost nights with median first and last frost dates, and GDD compared with normal.
- **Orchard:**
  - Chill progress for each tree against its requirement.
  - Frost-protection status for the citrus, avocado and sapote, including a yard offset you set.
  - Disease and spray windows: fireblight (simplified Cougarblight), brown rot, powdery mildew, peach leaf curl.
- **Ocean & coast:**
  - Tides, buoy readings and swell.
  - The marine layer chart and fog strip.
  - **A GOES satellite loop** (GeoColor or night fog), which you can zoom and pan.
- **Creek & coho:** USGS flow at Lagunitas Creek (log-scale chart) with coho run status.
- **Fire & air:**
  - Fosberg fire-weather index by day and days since wetting rain.
  - Red Flag status, AQI (model, or PurpleAir with a key) and nearby power outages / PSPS from the Cal OES outage feed.
- **Foraging & seasons**, the forecaster's discussion, and sun & moon.
- **Windows notifications** for frost, trees needing protection, Red Flag Warnings, heavy rain, wind, minus tides, mushroom flushes, AQI, creek pulses and PSPS. Each has a threshold, and there are quiet hours.
- **Auto-update** from GitHub releases. A banner offers "Install", or use the tray → Check for updates.

## Setup (⚙ Settings)
- **Home Assistant:** paste your HA URL (e.g. `http://homeassistant.local:8123`) and a long-lived access token (HA → your profile → Security). Click **Detect sensors**, then check the mapping. It's only reachable on your home network.
- **Ambient Weather:** create an API key and an application key at ambientweather.net → Account → API Keys. The widget uses these when it's away from home, or when HA isn't set up.
- **Yard frost offset:** how much colder your yard runs than the forecast (default 3°F).
- **Irrigation zones:** set the name, application rate (in/hr) and zone type.
- **Notifications:** turn each alert on or off and set its threshold.

Your trees are listed in `src/trees.js`. Edit the names, chill ranges and protect temperatures as you confirm varieties.

## Auto-updates (GitHub)
1. The code lives in a public GitHub repo. It contains no keys or personal data; those stay in the widget's settings on your PC.
2. Add the repository secret **`TAURI_SIGNING_PRIVATE_KEY`** (Settings → Secrets and variables → Actions) with the contents of the signing key file. Keep that file private.
3. Every push to `main` builds the Windows installer in GitHub Actions and publishes a release. Installed copies check every 6 hours and show an **Install** banner.

## Local build (fallback)
Double-click `build.cmd`. Local builds skip the updater signing step.
