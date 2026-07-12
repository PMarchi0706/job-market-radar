# Job Market Radar

**[Live demo →](https://pmarchi0706.github.io/job-market-radar/)**

![Dashboard screenshot](assets/screenshot.png)

## What this is

What skills are actually in demand for entry-level CS/IT roles right now? Job postings say "3+ years required" for entry-level titles, buzzwords rotate constantly, and it's hard to know what to actually spend study time on. This dashboard answers that with real numbers instead of vibes: it's built from 1,600+ live job postings — pulled from Adzuna, USAJobs, RemoteOK, and ~19 company Greenhouse boards by a personal ingestion pipeline — and breaks down which skills actually show up, how many postings are genuinely junior-friendly vs. senior-gated, and the remote/local split for LA-area job seekers.

## How it works

```
jobs.db (private, local)
   │  scripts/export_data.py — read-only, strips all private fields
   ▼
docs/data/data.json (public, no PII)
   │  vanilla JS fetch()
   ▼
docs/index.html — 5 charts via Chart.js
```

No backend, no build step, no paid API — a Python script reads the local SQLite database read-only, strips every private field, extracts skill/seniority/location signals via keyword matching, and writes a single JSON file. The static site fetches and charts it client-side. Hosted free on GitHub Pages.

## Key engineering decisions

- **Privacy by construction, not by convention.** `scripts/export_data.py` is the *only* file that ever touches the source database, and it explicitly `SELECT`s a fixed allowlist of public-safe columns — not "everything except a blocklist." A schema change can't silently leak a new private field. The raw job description text is never written to the public output either, only derived tags, so full scraped posting bodies are never republished. See [the export script](scripts/export_data.py) for the exact fields read.
- **Structured signal extraction, not guesswork.** Skills, seniority, and location are all classified by regex against posting text — deterministic, auditable, and free, versus an LLM call per posting.
- **$0 to run, indefinitely.** No paid API, no paid hosting, no server to keep alive. A static export + GitHub Pages is the whole stack.

## Tech stack

Python (stdlib only — `sqlite3`, `re`, `json`) for the ETL, vanilla JavaScript + [Chart.js](https://www.chartjs.org/) for the dashboard, GitHub Pages for hosting.

## Local setup / regenerating the data

The export script has no third-party dependencies, so it reuses whatever Python environment is available (no separate venv needed if you're just reading the code — you'll need your own SQLite database with a matching `jobs` schema to actually run it against real data):

```powershell
python scripts\export_data.py --db path\to\jobs.db --out docs\data\data.json
python -m http.server 8000  # from the docs/ folder, to preview locally
```

`regenerate.ps1` wraps the full refresh-and-publish sequence for this repo's specific setup.

## Limitations / roadmap

- Skill taxonomy is a curated keyword list — it will miss synonyms and emerging terms not yet added to `scripts/skills.py`.
- Refresh is manual, not scheduled — the source database only exists on the maintainer's own machine, so there's no server-side cron job to automate this.
- Possible future additions: a filterable "browse open junior-friendly roles" table (the data for it is already in `data.json`), trend history once more months of data accumulate.

## License

MIT — see [LICENSE](LICENSE).
