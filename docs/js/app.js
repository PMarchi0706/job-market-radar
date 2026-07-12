async function main() {
  let data;
  try {
    const res = await fetch("data/data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    document.getElementById("meta-line").textContent =
      "Couldn't load job data — try refreshing the page.";
    console.error(err);
    return;
  }

  renderMeta(data);
  renderKpis(data);

  renderSkillsChart(document.getElementById("chart-skills"), data.summary.skills_by_category);
  renderSkillsTable(data.summary.skills_by_category);

  renderStackedSplitChart(
    document.getElementById("chart-seniority"),
    data.summary.seniority_split,
    ["junior", "unclassified", "senior"],
    [3, 2, 5] // green, yellow, red -- reads as good/neutral/gated without reusing status colors
  );
  renderSplitTable("table-seniority", data.summary.seniority_split, data.total_jobs);

  renderStackedSplitChart(
    document.getElementById("chart-location"),
    data.summary.location_split,
    ["socal_local", "remote", "other"],
    [0, 1, 2] // blue, aqua, yellow
  );
  renderSplitTable("table-location", data.summary.location_split, data.total_jobs);

  renderTrendChart(document.getElementById("chart-trend"), data.summary.postings_by_month);
  renderTrendTable(data.summary.postings_by_month);

  renderCompaniesChart(document.getElementById("chart-companies"), data.summary.top_companies);
  renderCompaniesTable(data.summary.top_companies);

  wireTableToggles();
  initRolesTable(data.jobs);
}

function renderMeta(data) {
  const generated = new Date(data.generated_at);
  document.getElementById("meta-line").textContent =
    `${data.total_jobs.toLocaleString()} postings analyzed • last refreshed ${generated.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}`;
}

function renderKpis(data) {
  const s = data.summary;
  const total = data.total_jobs || 1;
  const juniorPct = (((s.seniority_split.junior || 0) / total) * 100).toFixed(0);
  const localPct = (((s.location_split.socal_local || 0) / total) * 100).toFixed(0);
  const remotePct = (((s.location_split.remote || 0) / total) * 100).toFixed(0);

  const topSkill = Object.values(s.skills_by_category)
    .flatMap((cat) => Object.entries(cat))
    .sort((a, b) => b[1] - a[1])[0];

  const tiles = [
    { value: total.toLocaleString(), label: "Postings tracked" },
    { value: topSkill ? topSkill[0] : "—", label: "Most-requested skill" },
    { value: `${juniorPct}%`, label: "Junior-friendly language" },
    { value: `${localPct}% / ${remotePct}%`, label: "LA-local / remote" },
  ];

  const row = document.getElementById("kpi-row");
  row.innerHTML = tiles
    .map(
      (t) => `<div class="kpi-tile"><div class="kpi-value">${t.value}</div><div class="kpi-label">${t.label}</div></div>`
    )
    .join("");
}

function renderSkillsTable(skillsByCategory) {
  const rows = [];
  for (const [category, counts] of Object.entries(skillsByCategory)) {
    for (const [label, count] of Object.entries(counts)) {
      rows.push({ label, count, category });
    }
  }
  rows.sort((a, b) => b.count - a.count);

  const html = `<table>
    <thead><tr><th>Skill</th><th>Category</th><th>Postings</th></tr></thead>
    <tbody>${rows
      .map((r) => `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(r.category.replace("_", " "))}</td><td>${r.count}</td></tr>`)
      .join("")}</tbody>
  </table>`;
  document.getElementById("table-skills").innerHTML = html;
}

function renderSplitTable(containerId, split, total) {
  const html = `<table>
    <thead><tr><th>Category</th><th>Count</th><th>Share</th></tr></thead>
    <tbody>${Object.entries(split)
      .map(
        ([key, count]) =>
          `<tr><td>${escapeHtml(key.replace("_", " "))}</td><td>${count}</td><td>${((count / total) * 100).toFixed(1)}%</td></tr>`
      )
      .join("")}</tbody>
  </table>`;
  document.getElementById(containerId).innerHTML = html;
}

function renderTrendTable(postingsByMonth) {
  const html = `<table>
    <thead><tr><th>Month</th><th>Postings first seen</th></tr></thead>
    <tbody>${Object.entries(postingsByMonth)
      .map(([month, count]) => `<tr><td>${escapeHtml(month)}</td><td>${count}</td></tr>`)
      .join("")}</tbody>
  </table>`;
  document.getElementById("table-trend").innerHTML = html;
}

function renderCompaniesTable(topCompanies) {
  const html = `<table>
    <thead><tr><th>Company</th><th>Open postings</th></tr></thead>
    <tbody>${Object.entries(topCompanies)
      .map(([company, count]) => `<tr><td>${escapeHtml(company)}</td><td>${count}</td></tr>`)
      .join("")}</tbody>
  </table>`;
  document.getElementById("table-companies").innerHTML = html;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

const ROLES_ROW_CAP = 100;
const SOURCE_LABELS = { adzuna: "Adzuna", usajobs: "USAJobs", greenhouse: "Greenhouse", remoteok: "RemoteOK" };
let allJobs = [];

function initRolesTable(jobs) {
  allJobs = jobs;

  const skillSelect = document.getElementById("roles-filter-skill");
  const tags = new Set();
  for (const job of jobs) {
    for (const tag of job.tags || []) tags.add(tag);
  }
  for (const tag of Array.from(tags).sort((a, b) => a.localeCompare(b))) {
    const opt = document.createElement("option");
    opt.value = tag;
    opt.textContent = tag;
    skillSelect.appendChild(opt);
  }

  const controlIds = ["roles-search", "roles-filter-seniority", "roles-filter-location", "roles-filter-source", "roles-filter-skill"];
  for (const id of controlIds) {
    const el = document.getElementById(id);
    el.addEventListener("input", applyRolesFilters);
  }

  applyRolesFilters();
}

function formatSalary(min, max) {
  const fmt = (n) => `$${Math.round(n / 1000)}k`;
  if (min != null && max != null) {
    return min === max ? fmt(min) : `${fmt(min)}–${fmt(max)}`;
  }
  if (min != null) return `${fmt(min)}+`;
  if (max != null) return `up to ${fmt(max)}`;
  return "—";
}

function applyRolesFilters() {
  const search = document.getElementById("roles-search").value.trim().toLowerCase();
  const seniority = document.getElementById("roles-filter-seniority").value;
  const location = document.getElementById("roles-filter-location").value;
  const source = document.getElementById("roles-filter-source").value;
  const skill = document.getElementById("roles-filter-skill").value;

  const matched = allJobs.filter((job) => {
    if (seniority !== "all" && job.seniority !== seniority) return false;
    if (source !== "all" && job.source !== source) return false;
    if (skill !== "all" && !(job.tags || []).includes(skill)) return false;
    if (location !== "all") {
      const bucket = job.remote ? "remote" : isSocalLocation(job.location) ? "socal_local" : "other";
      if (bucket !== location) return false;
    }
    if (search) {
      const haystack = `${job.title} ${job.company}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  matched.sort((a, b) => {
    if (!a.posted_date) return 1;
    if (!b.posted_date) return -1;
    return new Date(b.posted_date) - new Date(a.posted_date);
  });

  const shown = matched.slice(0, ROLES_ROW_CAP);
  renderRolesTable(shown, matched.length);
}

// Mirrors scripts/signals.py's SOCAL_PATTERN closely enough for client-side
// display filtering (the export already computed this server-side per job;
// this re-derives it here since data.json stores raw `location`, not the
// bucket, to keep the JSON schema simple).
const SOCAL_RE = /los angeles|hawthorne|el segundo|culver city|santa monica|burbank|pasadena|long beach|irvine|anaheim|torrance|manhattan beach|redondo beach|glendale|orange county|southern california|\bsocal\b|\bla,?\s*ca\b/i;
function isSocalLocation(location) {
  return SOCAL_RE.test(location || "");
}

function renderRolesTable(rows, totalMatched) {
  document.getElementById("roles-count").textContent =
    totalMatched === 0
      ? "No roles match these filters."
      : rows.length < totalMatched
        ? `Showing ${rows.length} of ${totalMatched} matching roles — narrow filters to see fewer.`
        : `Showing ${totalMatched} matching role${totalMatched === 1 ? "" : "s"}.`;

  if (rows.length === 0) {
    document.getElementById("roles-table").innerHTML = "";
    return;
  }

  const html = `<table>
    <thead><tr><th>Title</th><th>Company</th><th>Location</th><th>Seniority</th><th>Salary</th><th>Source</th></tr></thead>
    <tbody>${rows
      .map(
        (job) => `<tr>
          <td><a href="${escapeAttr(job.url)}" target="_blank" rel="noopener">${escapeHtml(job.title)}</a></td>
          <td>${escapeHtml(job.company || "—")}</td>
          <td>${job.remote ? "Remote" : escapeHtml(job.location || "—")}</td>
          <td><span class="seniority-badge ${job.seniority}">${escapeHtml(job.seniority)}</span></td>
          <td>${formatSalary(job.salary_min, job.salary_max)}</td>
          <td>${escapeHtml(SOURCE_LABELS[job.source] || job.source)}</td>
        </tr>`
      )
      .join("")}</tbody>
  </table>`;
  document.getElementById("roles-table").innerHTML = html;
}

function escapeAttr(str) {
  return (str || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function wireTableToggles() {
  document.querySelectorAll(".table-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.target);
      const isHidden = target.hasAttribute("hidden");
      if (isHidden) {
        target.removeAttribute("hidden");
        btn.setAttribute("aria-expanded", "true");
        btn.textContent = "Hide table";
      } else {
        target.setAttribute("hidden", "");
        btn.setAttribute("aria-expanded", "false");
        btn.textContent = "View as table";
      }
    });
  });
}

main();
