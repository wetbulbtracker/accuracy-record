# WetBulbTracker accuracy record

This repository keeps the monthly accuracy record of [WetBulbTracker](https://wetbulbtracker.com) and a fingerprint of each month, so anyone can check later that a month's record was never changed after it was published.

## What the record is

For each closed UTC month, WetBulbTracker files one row per reference, population and segment: how close its WBGT estimates were to the reference over that month. Rows are written once and never edited. The live record is public at <https://wetbulbtracker.com/api/bias/monthly> (add `?format=csv` for a CSV).

Today the reference is the National Weather Service's modeled WBGT (reference tier C, a model output). So these figures describe agreement between two models, not error against instruments. Months filed after they closed carry `computed_late = true`. The method is described at <https://wetbulbtracker.com/methodology>, and the live figures at <https://wetbulbtracker.com/validation>.

## What is here

| Path | What it holds |
| --- | --- |
| `months/YYYY-MM.csv` | That month's rows, exactly as the record's CSV served them on the day they were published: the header line, then the month's rows, UTF-8, LF line endings |
| `fingerprints.csv` | Each month's SHA-256 fingerprint, its row count, and the date it was first published here |
| `proofs/YYYY-MM.csv.ots` | An [OpenTimestamps](https://opentimestamps.org) proof that the month's file existed on that date, anchored in the Bitcoin blockchain |

## How to check a month

1. Compute the file's fingerprint and compare it with `fingerprints.csv`:
   `sha256sum months/2026-10.csv`
2. Check its timestamp with an OpenTimestamps client, or at <https://opentimestamps.org>:
   `ots verify proofs/2026-10.csv.ots`
3. Compare it with the live record: download the CSV and keep the rows whose `month_start` is that month.

## What a fingerprint proves

A fingerprint proves that a file existed, unchanged, from the moment it was stamped. The months filed before this repository began (June to October 2026) were stamped on 2026-11-24. From November 2026 on, each month is stamped shortly after it is filed.

Contact: info@wetbulbtracker.com
