import { append, el } from './ui.js';

let renderCounter = 0;

function titleCase(value) {
  return String(value || '')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return count === 1 ? singular : pluralForm;
}

function chip(label, tone = '') {
  return el('span', `plan-chip${tone ? ` plan-chip-${tone}` : ''}`, label);
}

function heading(level, className, text) {
  return el(`h${Math.min(Math.max(level, 1), 6)}`, className, text);
}

export function renderItinerary(itinerary, options = {}) {
  const { primaryHeading = false } = options;
  const fragment = document.createDocumentFragment();
  const baseLevel = primaryHeading ? 1 : 2;
  const renderId = `plan-${++renderCounter}`;

  const hero = el('section', 'plan-hero');
  const heroMain = el('div', 'plan-hero-main');
  append(heroMain, el('p', 'eyebrow', 'AI itinerary'));
  append(heroMain, heading(baseLevel, 'plan-title', itinerary.title));
  append(heroMain, el('p', 'plan-summary', itinerary.summary));

  const chips = el('div', 'plan-chips');
  append(chips, chip(itinerary.destination, 'place'));
  if (itinerary.state && itinerary.state !== itinerary.destination) append(chips, chip(itinerary.state));
  append(chips, chip(`${itinerary.days.length} ${plural(itinerary.days.length, 'day')}`));
  append(heroMain, chips);
  append(heroMain, el('p', 'plan-best-time', `Best time: ${itinerary.bestTimeToVisit}`));
  hero.append(heroMain);
  fragment.append(hero);

  const jump = el('nav', 'day-jump');
  jump.setAttribute('aria-label', 'Jump to a day');
  append(jump, el('span', 'day-jump-label', 'Days'));
  const jumpLinks = el('div', 'day-jump-links');
  itinerary.days.forEach((day, index) => {
    const link = el('a', 'day-jump-link', `Day ${day.day}`);
    link.href = `#${renderId}-day-${index + 1}`;
    jumpLinks.append(link);
  });
  jump.append(jumpLinks);
  fragment.append(jump);

  const dayStack = el('div', 'day-stack');
  itinerary.days.forEach((day, index) => {
    const dayId = `${renderId}-day-${index + 1}`;
    const titleId = `${dayId}-title`;
    const dayCard = el('section', 'day-card');
    dayCard.id = dayId;
    dayCard.setAttribute('aria-labelledby', titleId);

    const dayHeader = el('header', 'day-header');
    const dayNumber = el('div', 'day-number');
    append(dayNumber, el('span', '', 'Day'), el('strong', '', String(day.day).padStart(2, '0')));
    const dayIntro = el('div', 'day-intro');
    const dayTitle = heading(baseLevel + 1, 'day-theme', day.theme);
    dayTitle.id = titleId;
    append(dayIntro, dayTitle, el('p', '', day.summary));
    append(dayHeader, dayNumber, dayIntro);

    const dayMain = el('div', 'day-main');
    const timeline = el('ol', 'timeline');
    for (const activity of day.activities) {
      const item = el('li', 'timeline-item');
      const time = el('time', 'timeline-time', activity.time);
      const marker = el('span', 'timeline-marker');
      marker.setAttribute('aria-hidden', 'true');
      const content = el('div', 'timeline-content');
      const head = el('div', 'activity-head');
      const headMain = el('div', 'activity-title-wrap');
      append(headMain, el('span', 'activity-category', titleCase(activity.category)));
      append(headMain, heading(baseLevel + 2, 'activity-title', activity.title));
      append(head, headMain);
      append(content, head, el('p', 'activity-description', activity.description));
      const meta = el('div', 'activity-meta');
      append(meta, el('span', '', activity.location), el('span', '', activity.duration));
      content.append(meta);
      append(item, time, marker, content);
      timeline.append(item);
    }
    dayMain.append(timeline);
    append(dayCard, dayHeader, dayMain);
    dayStack.append(dayCard);
  });
  fragment.append(dayStack);

  const extras = el('section', 'plan-extras');
  const packing = el('article', 'extra-card extra-card-packing');
  append(packing, el('span', 'extra-kicker', 'Before you zip the bag'));
  append(packing, heading(baseLevel + 1, 'extra-title', 'Pack this'));
  const packingList = el('ul', 'packing-list');
  for (const item of itinerary.packing) packingList.append(el('li', '', item));
  packing.append(packingList);

  const tips = el('article', 'extra-card extra-card-tips');
  append(tips, el('span', 'extra-kicker', 'From someone who has planned a few'));
  append(tips, heading(baseLevel + 1, 'extra-title', 'Good to know'));
  const tipList = el('ol', 'numbered-tips');
  for (const tip of itinerary.travelTips) tipList.append(el('li', '', tip));
  tips.append(tipList);
  append(extras, packing, tips);
  fragment.append(extras);

  append(
    fragment,
    el(
      'p',
      'plan-disclaimer',
      'This plan was generated with AI. Opening hours, prices, routes and conditions can change. Verify the important details with official sources or local advice before you travel.'
    )
  );

  return fragment;
}

export function renderInto(container, itinerary, options = {}) {
  if (!container) return;
  container.replaceChildren(renderItinerary(itinerary, options));
}
