# Skew-T Explorer

[Open Skew-T Explorer](https://awestuk.github.io/skew-t-explorer/) · [Cloud Lab](https://awestuk.github.io/cloud-lab/) · [Updraft](https://awestuk.github.io/updraft/)

Drag the little aircraft up through the sky to see how temperature, dew point and wind change with height. Follow the same pressure level on a Skew-T diagram and see where the profile suggests cloud, an inversion or a freezing level.

![A GFS forecast and a Herstmonceux balloon profile compared at 700 hPa](docs/comparison.jpg)

## Try a lesson

1. Choose **UK balloon vs forecast**. At 700 hPa the balloon measured a 7°C gap between temperature and dew point. The 48-hour forecast gave 2.2°C. Switch between **Balloon** and **GFS +48h** to see what the smaller gap implies for cloud.
2. Choose **Virga aloft**. Look at the separation of the two traces below the cloud. What might happen to falling precipitation in that air?
3. Select **Quiz me** to hide the sky and predict the number of moist layers from the traces.

The eight practice profiles are synthetic. The Herstmonceux comparison is a recorded observation and forecast. Both work offline if you save and open the standalone [index.html](index.html).

## Explore your own weather

**Live data** accepts a place name or decimal latitude and longitude. Load a current GFS model profile for that point, or choose a nearby balloon station and launch time. Compare the observation with an earlier forecast valid at the station for the same nominal UTC hour. The app reports station distance, model grid offset and forecast initialisation time. Observations can take a day or two to appear. Coverage and archive availability vary.

**Import sounding** accepts images, CSV, Wyoming text and SHARPpy data. For a Skew-T screenshot, calibrate three known grid points and check the extracted levels. Automatic tracing expects red temperature and green dew point. You can also mark points manually. Screenshot imports omit wind.

For CSV use pressure in hPa, temperature and dew point in °C, then optional wind direction in degrees true and speed in knots. Include the ground level. For example,

```csv
p,t,td,dir,kt
1010,23,14,190,6
975,20,13,200,8
950,18,13,205,10
900,13,11,220,12
850,9.6,8.9,235,14
800,6,5,245,19
750,7,-8,250,25
```

**For learning only.** The sky is an illustration based on moisture and parcel estimates. One vertical profile cannot establish cloud cover, visibility, icing or flight safety. Never use this simulator for flight planning. See **Method & limits** in the app for details.

## Data and credits

- Balloon profiles and the bundled station catalogue come from [NOAA NCEI IGRA](https://www.ncei.noaa.gov/products/weather-balloon/integrated-global-radiosonde-archive). The catalogue is a snapshot. Some stations may have no recent complete ascent.
- The app uses [Open-Meteo](https://open-meteo.com/) GFS [forecast](https://open-meteo.com/en/docs) and [single run](https://open-meteo.com/en/docs/single-runs-api) data, with location search via Open-Meteo and [GeoNames](https://www.geonames.org/). Data are adapted for display, unit conversion and interpolation under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The public endpoints are intended here for personal, non-commercial learning.
- The landscape and cloud sprites come from [Cloud Lab](https://awestuk.github.io/cloud-lab/) · [Updraft](https://awestuk.github.io/updraft/). Inter is bundled under the [SIL Open Font License](assets/inter/LICENSE).

Imported files are processed in your browser. Live searches send place names or coordinates to Open-Meteo and station requests to NOAA. No sign-in or API keys are required.

## Build and publish

Use Node.js 20 or later. There are no package dependencies.

```sh
npm test
```

This rebuilds the standalone page and runs the offline tests. To build only, run `npm run build`. Edit files in `src/`, `assets/` or `data/`, then commit the rebuilt `index.html` with your changes. GitHub Pages serves the root of the main branch.


## How the sky is drawn

The sky uses Updraft’s pre-rendered volumes and 11 broad cloud decks. The main cloud spans the estimated base and top on the sounding. Smaller turrets evolve beneath that top. The renderer stops short of the anvil stages because a deep moist layer alone cannot confirm a mature storm. The clouds are illustrations of the profile, not observations of the local sky.

The offline page blends neighbouring renders made from three-dimensional density fields with internal shadows. To rebuild those images after changing `scripts/volume.cpp`, install a C++17 compiler and libwebp, then run `node scripts/render-sky.cjs` and `npm test`. You can pass include and library search paths to the render script with `-I` and `-L`.
