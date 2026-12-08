# WetBulbTracker accuracy record

This repository keeps the monthly accuracy record of [WetBulbTracker](https://wetbulbtracker.com) and a fingerprint of each month, so anyone can check later that a month's record was never changed after it was published.

## What the record is

For each closed UTC month, WetBulbTracker files one row per reference, population and segment: how close its WBGT estimates were to the reference over that month. Rows are written once and never edited. The live record is public at <https://wetbulbtracker.com/api/bias/monthly> (add `?format=csv` for a CSV).

Today the reference is the National Weather Service's modeled WBGT (reference tier C, a model output). So these figures describe agreement between two models, not error against instruments. The files here hold only that comparison's rows (`ref_source` nws, `ref_tier` C); the job leaves out any row of another reference. A month whose figures were computed more than seven days after it closed carries `computed_late = true`; here, that is June, July and August 2026. The method is described at <https://wetbulbtracker.com/methodology>, and the live figures at <https://wetbulbtracker.com/validation>.

## What is here

| Path | What it holds |
| --- | --- |
| `months/YYYY-MM.csv` | That month's rows, exactly as the record's CSV served them on the day they were published: the header line, then the month's rows, UTF-8, LF line endings |
| `fingerprints.csv` | Each month's SHA-256 fingerprint, its row count, and the date it was first published here |
| `proofs/YYYY-MM.csv.ots` | An [OpenTimestamps](https://opentimestamps.org) proof that the month's file existed on that date, anchored in the Bitcoin blockchain |
| `.github/workflows/monthly.yml` | The scheduled job that adds each new month (see below) |
| `tools/` | The two small scripts the job runs: `fingerprint.mjs` files and stamps months (the NWS comparison's rows only), `upgrade.mjs` completes proofs once Bitcoin has confirmed them |

## How to check a month

1. Compute the file's fingerprint and compare it with `fingerprints.csv`:
   `sha256sum months/2026-10.csv`
2. Check its timestamp with an OpenTimestamps client, or at <https://opentimestamps.org>:
   `ots verify proofs/2026-10.csv.ots`
3. Compare it with the live record: download the CSV and keep the rows whose `month_start` is that month.

## What a fingerprint proves

A fingerprint proves that a file existed, unchanged, from the moment it was stamped. The months filed before this repository began (June to October 2026) were stamped on 2026-11-24, and November 2026 on 2026-12-08. From December 2026 on, the scheduled job stamps each month within a few days of its close.

## How a month gets here

This repository's own scheduled job runs on the 3rd and the 10th of every month. It downloads the public CSV, keeps the NWS comparison's rows, adds any newly closed month with its fingerprint and timestamp proof, and checks that every month already here still matches its published fingerprint. A published month is never overwritten: if one ever changed at the source, the job stops with an error instead. Its runs and their logs are public under this repository's Actions tab.

## Credits

- Weather data: our WBGT is computed from weather forecast data. Weather data by [Open-Meteo.com](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), modified.
- The comparison reference: the National Weather Service's modeled, gridded WBGT, from its [public forecast API](https://www.weather.gov/documentation/services-web-api).

Neither Open-Meteo nor the National Weather Service computed, reviewed or endorses these figures.

## Reuse

The record is free to reuse, including commercially, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as long as you give credit (see `LICENSE` for the suggested credit). Please keep the note that the reference is the National Weather Service's modeled WBGT, so readers know these figures compare two models, not instruments. With any figure you republish, please keep the weather data credit too: "Weather data by Open-Meteo.com (CC BY 4.0), modified".

Contact: info@wetbulbtracker.com
