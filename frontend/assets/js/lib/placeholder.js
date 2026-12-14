/* Small layout placeholders used while data loads */

export function destinationCardSkeleton(count = 3) {
  return Array.from({ length: count }, () => `<div class="skeleton skeleton-card" aria-hidden="true"></div>`).join('');
}

export function listSkeleton(count = 3) {
  return Array.from({ length: count }, () => `
    <div class="card" style="padding:18px" aria-hidden="true">
      <div class="skeleton skeleton-line" style="width:38%"></div>
      <div class="skeleton skeleton-line"></div>
      <div class="skeleton skeleton-line short"></div>
    </div>
  `).join('');
}

export function heroSkeleton() {
  return `<div class="skeleton" style="height:clamp(300px,50vh,520px);border-radius:var(--radius-lg)" aria-hidden="true"></div>`;
}
