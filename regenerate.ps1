# Regenerates docs/data/data.json from JobDashboard's live jobs.db and
# publishes the update. Run from the repo root.
#
# Assumes JobDashboard lives at a sibling path with its .venv already set up
# (this script has no third-party dependencies of its own -- stdlib only --
# so it reuses JobDashboard's interpreter rather than needing its own venv).

$JobDashboardPath = "C:\Users\Porte\Desktop\JobDashboard"

& "$JobDashboardPath\.venv\Scripts\python.exe" scripts\export_data.py `
    --db "$JobDashboardPath\jobs.db" `
    --out "docs\data\data.json"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Export failed -- not committing."
    exit 1
}

git add docs\data\data.json
git commit -m "Refresh data snapshot"
git push

Write-Output "Done. GitHub Pages will pick up the update shortly."
