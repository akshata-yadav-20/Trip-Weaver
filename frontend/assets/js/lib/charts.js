/* TripWeaver India — Chart.js wrappers
 * Charts are decorative summaries of user data, never live market prices.
 */

const charts = new Set();
const PALETTE = ['#0f766e', '#d96830', '#b98a37', '#6d4ac4', '#2d5b9e', '#8f7a9e', '#6b8f9a'];

function cssVar(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name)?.trim() || fallback;
}

export function hasChartJs() {
  return Boolean(window.Chart);
}

export function destroyChart(canvas) {
  if (!canvas) return;
  const existing = window.Chart?.getChart?.(canvas);
  if (existing) {
    charts.delete(existing);
    existing.destroy();
  }
}

export function destroyAllCharts() {
  for (const chart of charts) {
    try { chart.destroy(); } catch { /* ignore */ }
  }
  charts.clear();
}

function baseOptions() {
  const ink = cssVar('--ink', '#0b1d2a');
  const muted = cssVar('--muted', '#6a7a80');
  const line = cssVar('--line', 'rgba(11,29,42,.12)');
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    plugins: {
      legend: {
        labels: {
          color: muted,
          font: { family: 'Manrope', size: 11, weight: '600' },
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true
        }
      },
      tooltip: {
        backgroundColor: ink,
        titleFont: { family: 'Manrope', size: 12 },
        bodyFont: { family: 'Manrope', size: 12 },
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        ticks: { color: muted, font: { family: 'Manrope', size: 10 } },
        grid: { color: line, drawBorder: false }
      },
      y: {
        beginAtZero: true,
        ticks: { color: muted, font: { family: 'Manrope', size: 10 } },
        grid: { color: line, drawBorder: false }
      }
    }
  };
}

export function makeChart(canvas, config) {
  if (!canvas || !hasChartJs()) return null;
  destroyChart(canvas);
  const chart = new window.Chart(canvas, config);
  charts.add(chart);
  return chart;
}

export function budgetDoughnut(canvas, labels, values, { currency = true } = {}) {
  return makeChart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: PALETTE,
        borderWidth: 0,
        hoverOffset: 6
      }]
    },
    options: {
      ...baseOptions(),
      cutout: '62%',
      plugins: {
        ...baseOptions().plugins,
        tooltip: {
          ...baseOptions().plugins.tooltip,
          callbacks: {
            label: (context) => {
              const value = context.parsed;
              const formatted = currency ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value) : value;
              return ` ${context.label}: ${formatted}`;
            }
          }
        }
      }
    }
  });
}

export function spendBar(canvas, labels, planned, actual) {
  return makeChart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Planned', data: planned, backgroundColor: 'rgba(15,118,110,0.22)', borderColor: '#0f766e', borderWidth: 1, borderRadius: 5 },
        { label: 'Actual', data: actual, backgroundColor: '#d96830', borderRadius: 5 }
      ]
    },
    options: {
      ...baseOptions(),
      plugins: { ...baseOptions().plugins, legend: { ...baseOptions().plugins.legend, position: 'bottom' } },
      scales: {
        ...baseOptions().scales,
        y: {
          ...baseOptions().scales.y,
          ticks: {
            ...baseOptions().scales.y.ticks,
            callback: (value) => `₹${Number(value).toLocaleString('en-IN')}`
          }
        }
      }
    }
  });
}

export function weatherLine(canvas, labels, maxTemps, minTemps, rainMm = []) {
  const datasets = [
    { label: 'Max °C', data: maxTemps, borderColor: '#d96830', backgroundColor: 'rgba(217,104,48,0.12)', fill: true, tension: 0.35, pointRadius: 3 },
    { label: 'Min °C', data: minTemps, borderColor: '#0f766e', backgroundColor: 'transparent', tension: 0.35, pointRadius: 3 }
  ];
  if (rainMm.some((value) => Number(value) > 0)) {
    datasets.push({ label: 'Rain mm', data: rainMm, borderColor: '#2d5b9e', backgroundColor: 'transparent', borderDash: [4, 4], tension: 0.3, pointRadius: 2, yAxisID: 'rain' });
  }
  return makeChart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      ...baseOptions(),
      interaction: { mode: 'index', intersect: false },
      plugins: { ...baseOptions().plugins, legend: { ...baseOptions().plugins.legend, position: 'bottom' } },
      scales: {
        ...baseOptions().scales,
        ...(datasets.length === 3 ? {
          rain: {
            position: 'right',
            beginAtZero: true,
            grid: { display: false },
            ticks: { color: cssVar('--muted', '#6a7a80'), font: { family: 'Manrope', size: 10 } }
          }
        } : {})
      }
    }
  });
}

export function comparisonRadar(canvas, labels, datasets) {
  return makeChart(canvas, {
    type: 'radar',
    data: {
      labels,
      datasets: datasets.map((set, index) => ({
        label: set.label,
        data: set.values,
        borderColor: PALETTE[index % PALETTE.length],
        backgroundColor: `${PALETTE[index % PALETTE.length]}22`,
        pointBackgroundColor: PALETTE[index % PALETTE.length],
        borderWidth: 2
      }))
    },
    options: {
      ...baseOptions(),
      scales: {
        r: {
          beginAtZero: true,
          max: 10,
          angleLines: { color: cssVar('--line', 'rgba(11,29,42,.12)') },
          grid: { color: cssVar('--line', 'rgba(11,29,42,.12)') },
          pointLabels: { color: cssVar('--muted', '#6a7a80'), font: { family: 'Manrope', size: 10 } },
          ticks: { display: false }
        }
      },
      plugins: { ...baseOptions().plugins, legend: { ...baseOptions().plugins.legend, position: 'bottom' } }
    }
  });
}

export { PALETTE };
