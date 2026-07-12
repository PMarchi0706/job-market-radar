// Chart construction, following the dataviz skill's mark specs and the
// validated reference palette (docs/css/style.css defines the hex values as
// CSS custom properties; this reads them so light/dark mode stay in sync).

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Fixed categorical order — never cycled, matches palette.md slot order.
function categoricalColors() {
  return [1, 2, 3, 4, 5, 6, 7, 8].map((n) => cssVar(`--series-${n}`));
}

function chartDefaults() {
  const textSecondary = cssVar("--text-secondary");
  const gridline = cssVar("--gridline");
  const surface = cssVar("--surface-1");
  return {
    color: textSecondary,
    font: { family: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
    plugins: {
      legend: {
        labels: { color: textSecondary, boxWidth: 12, boxHeight: 12 },
      },
      tooltip: {
        backgroundColor: surface,
        titleColor: cssVar("--text-primary"),
        bodyColor: textSecondary,
        borderColor: cssVar("--border"),
        borderWidth: 1,
        padding: 10,
      },
    },
    scales: {
      x: {
        grid: { color: gridline, drawTicks: false },
        border: { color: cssVar("--baseline") },
        ticks: { color: textSecondary },
      },
      y: {
        grid: { color: gridline, drawTicks: false },
        border: { color: cssVar("--baseline") },
        ticks: { color: textSecondary },
      },
    },
  };
}

// Top skills: horizontal bar, colored by category (categorical — identity of
// the skill's category matters, not just raw magnitude ranking).
function renderSkillsChart(canvas, skillsByCategory) {
  const colors = categoricalColors();
  const categories = Object.keys(skillsByCategory);
  const categoryColor = Object.fromEntries(categories.map((c, i) => [c, colors[i % colors.length]]));

  // Flatten to (label, count, category), sort desc, take top 18.
  const rows = [];
  for (const [category, counts] of Object.entries(skillsByCategory)) {
    for (const [label, count] of Object.entries(counts)) {
      rows.push({ label, count, category });
    }
  }
  rows.sort((a, b) => b.count - a.count);
  const top = rows.slice(0, 18);

  const defaults = chartDefaults();
  return new Chart(canvas, {
    type: "bar",
    data: {
      labels: top.map((r) => r.label),
      datasets: [
        {
          data: top.map((r) => r.count),
          backgroundColor: top.map((r) => categoryColor[r.category]),
          borderRadius: 4,
          borderSkipped: false,
          categoryPercentage: 0.85,
          barPercentage: 0.9,
        },
      ],
    },
    options: {
      ...defaults,
      indexAxis: "y",
      plugins: {
        ...defaults.plugins,
        legend: { display: false },
        tooltip: {
          ...defaults.plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const row = top[ctx.dataIndex];
              return `${row.label} (${row.category.replace("_", " ")}): ${row.count} postings`;
            },
          },
        },
      },
      scales: {
        x: { ...defaults.scales.x, beginAtZero: true },
        y: { ...defaults.scales.y, grid: { display: false } },
      },
    },
  });
}

// Junior/senior/unclassified split: single 100%-width horizontal stacked bar.
function renderStackedSplitChart(canvas, splitCounts, labelOrder, colorSlots) {
  const colors = categoricalColors();
  const total = Object.values(splitCounts).reduce((a, b) => a + b, 0) || 1;
  const defaults = chartDefaults();

  return new Chart(canvas, {
    type: "bar",
    data: {
      labels: [""],
      datasets: labelOrder.map((key, i) => ({
        label: key.replace("_", " "),
        data: [splitCounts[key] || 0],
        backgroundColor: colors[colorSlots[i]],
        borderRadius: 4,
        borderSkipped: false,
      })),
    },
    options: {
      ...defaults,
      indexAxis: "y",
      plugins: {
        ...defaults.plugins,
        tooltip: {
          ...defaults.plugins.tooltip,
          callbacks: {
            label: (ctx) => {
              const value = ctx.raw;
              const pct = ((value / total) * 100).toFixed(1);
              return `${ctx.dataset.label}: ${value} (${pct}%)`;
            },
          },
        },
      },
      scales: {
        x: { ...defaults.scales.x, stacked: true, beginAtZero: true, display: false },
        y: { ...defaults.scales.y, stacked: true, grid: { display: false }, display: false },
      },
    },
  });
}

// Postings-over-time: line/area, single series (sequential blue).
function renderTrendChart(canvas, postingsByMonth) {
  const months = Object.keys(postingsByMonth);
  const counts = Object.values(postingsByMonth);
  const defaults = chartDefaults();
  const blue = cssVar("--sequential-450");

  return new Chart(canvas, {
    type: "line",
    data: {
      labels: months,
      datasets: [
        {
          data: counts,
          borderColor: blue,
          backgroundColor: blue + "1a", // ~10% opacity wash
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: blue,
          pointBorderColor: cssVar("--surface-1"),
          pointBorderWidth: 2,
          fill: true,
          tension: 0.15,
        },
      ],
    },
    options: {
      ...defaults,
      plugins: { ...defaults.plugins, legend: { display: false } },
      scales: {
        x: { ...defaults.scales.x, grid: { display: false } },
        y: { ...defaults.scales.y, beginAtZero: true },
      },
    },
  });
}

// Top companies: horizontal bar, sequential (magnitude only, not identity).
function renderCompaniesChart(canvas, topCompanies) {
  const defaults = chartDefaults();
  const blue = cssVar("--sequential-450");
  const labels = Object.keys(topCompanies);
  const counts = Object.values(topCompanies);

  return new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          data: counts,
          backgroundColor: blue,
          borderRadius: 4,
          borderSkipped: false,
          categoryPercentage: 0.85,
          barPercentage: 0.9,
        },
      ],
    },
    options: {
      ...defaults,
      indexAxis: "y",
      plugins: { ...defaults.plugins, legend: { display: false } },
      scales: {
        x: { ...defaults.scales.x, beginAtZero: true },
        y: { ...defaults.scales.y, grid: { display: false } },
      },
    },
  });
}
