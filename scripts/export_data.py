"""Privacy boundary: the ONLY script that ever touches JobDashboard's jobs.db.

Reads job postings read-only, strips every private/personal field, derives
skill/seniority/location tags from the public posting content, and writes a
single public docs/data/data.json. Never writes description text to output.

Usage:
    python export_data.py --db <path to jobs.db> --out <path to data.json>
"""

import argparse
import json
import sqlite3
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from signals import classify_seniority, is_socal
from skills import extract_skills

# Columns we are allowed to read. Deliberately excludes: id, external_id,
# status, applied_date, notes -- the user's private application-tracking
# state. This list is the actual privacy boundary; keep it explicit rather
# than "SELECT * minus a blocklist" so a future schema change can't silently
# leak a new private column.
PUBLIC_COLUMNS = [
    "source",
    "title",
    "company",
    "location",
    "remote",
    "salary_min",
    "salary_max",
    "url",
    "description",
    "posted_date",
    "first_seen",
]


def read_jobs_readonly(db_path: str, max_retries: int = 3) -> list[dict]:
    """Open jobs.db read-only via a URI connection (never risks writing to
    the live tracking DB) and retry briefly on 'database is locked', since
    JobDashboard's APScheduler may be mid-write on its 6-hour refresh cycle.
    """
    uri = f"file:{Path(db_path).resolve().as_posix()}?mode=ro"
    last_error: sqlite3.OperationalError | None = None
    for attempt in range(max_retries):
        try:
            conn = sqlite3.connect(uri, uri=True)
            conn.row_factory = sqlite3.Row
            cols = ", ".join(PUBLIC_COLUMNS)
            rows = conn.execute(f"SELECT {cols} FROM jobs").fetchall()
            conn.close()
            return [dict(row) for row in rows]
        except sqlite3.OperationalError as e:
            last_error = e
            if "locked" in str(e).lower() and attempt < max_retries - 1:
                time.sleep(2)
                continue
            raise
    raise last_error  # pragma: no cover -- unreachable, satisfies type checkers


def bucket_month(iso_date: str | None) -> str | None:
    if not iso_date:
        return None
    try:
        dt = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
        return f"{dt.year:04d}-{dt.month:02d}"
    except ValueError:
        return None


def build_dataset(jobs: list[dict]) -> dict:
    skill_counts: dict[str, Counter] = {}
    seniority_counts = Counter()
    location_counts = Counter()
    monthly_counts = Counter()
    company_counts = Counter()
    salaries: list[float] = []

    public_jobs = []

    for job in jobs:
        title = job["title"] or ""
        description = job["description"] or ""
        location = job["location"] or ""

        skills_by_category = extract_skills(description)
        for category, labels in skills_by_category.items():
            skill_counts.setdefault(category, Counter()).update(labels)

        seniority = classify_seniority(title, description)
        seniority_counts[seniority] += 1

        if job["remote"]:
            location_bucket = "remote"
        elif is_socal(location):
            location_bucket = "socal_local"
        else:
            location_bucket = "other"
        location_counts[location_bucket] += 1

        month = bucket_month(job["first_seen"])
        if month:
            monthly_counts[month] += 1

        if job["company"]:
            company_counts[job["company"]] += 1

        if job["salary_min"] is not None:
            salaries.append(job["salary_min"])
        if job["salary_max"] is not None:
            salaries.append(job["salary_max"])

        all_tags = sorted({label for labels in skills_by_category.values() for label in labels})
        public_jobs.append(
            {
                "title": title,
                "company": job["company"],
                "location": location,
                "remote": bool(job["remote"]),
                "salary_min": job["salary_min"],
                "salary_max": job["salary_max"],
                "url": job["url"],
                "posted_date": job["posted_date"],
                "source": job["source"],
                "seniority": seniority,
                "tags": all_tags,
            }
        )

    summary = {
        "skills_by_category": {
            category: dict(counter.most_common())
            for category, counter in skill_counts.items()
        },
        "seniority_split": dict(seniority_counts),
        "location_split": dict(location_counts),
        "postings_by_month": dict(sorted(monthly_counts.items())),
        "top_companies": dict(company_counts.most_common(10)),
        "salary_stats": {
            "count": len(salaries),
            "min": min(salaries) if salaries else None,
            "max": max(salaries) if salaries else None,
            "median": sorted(salaries)[len(salaries) // 2] if salaries else None,
        },
    }

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_jobs": len(jobs),
        "summary": summary,
        "jobs": public_jobs,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, help="Path to JobDashboard's jobs.db")
    parser.add_argument("--out", required=True, help="Path to write data.json")
    args = parser.parse_args()

    jobs = read_jobs_readonly(args.db)
    dataset = build_dataset(jobs)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(dataset, indent=2), encoding="utf-8")

    print(f"Wrote {out_path} ({dataset['total_jobs']} jobs, generated {dataset['generated_at']})")


if __name__ == "__main__":
    main()
