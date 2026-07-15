# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static dashboard (GitHub Pages, served from `docs/`) showing skill demand for entry-level CS/IT roles, built from ~1,700 job postings. There is no build step, no test suite, no package manager, and no third-party Python dependencies — the ETL is Python stdlib only (`sqlite3`, `re`, `json`), and the frontend is vanilla JS + Chart.js loaded from a CDN.

## Commands

```bash
# Regenerate the public data snapshot (requires a jobs.db with a matching schema;
# the real DB lives only on the maintainer's machine and is NOT in this repo)
python scripts/export_data.py --db path/to/jobs.db --out docs/data/data.json

# Preview the dashboard locally (must be served over HTTP — app.js fetch()es
# data/data.json, which fails on file:// URLs)
cd docs && python -m http.server 8000
```

`regenerate.ps1` is the maintainer's full refresh-and-publish wrapper (export → commit → push); it hardcodes a Windows path to the private sibling `JobDashboard` project and won't run anywhere else.

## Architecture

One-way data pipeline: private SQLite DB → `scripts/export_data.py` → `docs/data/data.json` → client-side rendering.

- `scripts/export_data.py` — the **only** file allowed to touch the source database. It opens the DB read-only via a `file:...?mode=ro` URI, selects an explicit allowlist of columns (`PUBLIC_COLUMNS`), and writes `data.json` with a `summary` (aggregated counts) plus a `jobs` array of per-posting records with derived tags. Raw description text is read for signal extraction but **never** written to output.
- `scripts/skills.py` — curated skill taxonomy: `SKILL_TAXONOMY` maps category → {display label → regex}. One compiled pattern per skill. To add a skill, add an entry here and re-run the export.
- `scripts/signals.py` — junior/senior classification regexes (title match outranks description match) and the SoCal location pattern. Values were copied from the private JobDashboard project; this repo must never import from it.
- `docs/js/app.js` — fetches `data/data.json`, renders KPI tiles, accessible data tables, and the filterable "browse open roles" table. Note: `SOCAL_RE` here deliberately duplicates `signals.py`'s `SOCAL_PATTERN` (data.json stores raw location strings, not buckets) — keep the two in sync when editing either.
- `docs/js/charts.js` — Chart.js chart construction; colors are read from CSS custom properties in `docs/css/style.css` so light/dark mode stay in sync. Categorical series colors use fixed slots, never cycled.

## Constraints to preserve

- **Privacy boundary**: never widen `PUBLIC_COLUMNS` beyond public-safe fields, never write posting description text into `data.json`, and never add a second script that reads the database. The allowlist-not-blocklist design is intentional and documented in the README.
- **Zero-cost stack**: no backend, no build tooling, no third-party Python packages. Keep the ETL stdlib-only and the frontend framework-free.
- `docs/data/data.json` is a committed generated artifact — regenerate it via the export script rather than hand-editing.
