const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CONTENT_TOP = 770;
const CONTENT_BOTTOM = 62;

const COLORS = {
  forest: [0.12, 0.36, 0.28],
  forestDeep: [0.07, 0.23, 0.18],
  terracotta: [0.78, 0.35, 0.21],
  marigold: [0.95, 0.66, 0.23],
  ink: [0.09, 0.15, 0.12],
  soft: [0.26, 0.31, 0.29],
  muted: [0.44, 0.48, 0.46],
  line: [0.89, 0.86, 0.79],
  sage: [0.93, 0.96, 0.94],
  cream: [0.985, 0.975, 0.945],
  white: [1, 1, 1]
};

const FONTS = {
  regular: 'F1',
  bold: 'F2',
  italic: 'F3'
};

let measureContext = null;
const measureCache = new Map();

function measureText(text, size, font = FONTS.regular) {
  const key = `${font}|${size}|${text}`;
  if (measureCache.has(key)) return measureCache.get(key);

  let width;
  if (typeof document !== 'undefined') {
    if (!measureContext) {
      const canvas = document.createElement('canvas');
      measureContext = canvas.getContext('2d');
    }
    if (measureContext) {
      const style = font === FONTS.italic ? 'italic ' : '';
      const weight = font === FONTS.bold ? '700 ' : '400 ';
      measureContext.font = `${style}${weight}${size}px Helvetica, Arial, sans-serif`;
      width = measureContext.measureText(text).width;
    }
  }

  if (width === undefined) {
    width = text.length * size * (font === FONTS.bold ? 0.54 : 0.5);
  }

  measureCache.set(key, width);
  return width;
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/₹/g, 'INR ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/°/g, ' deg')
    .replace(/\u00a0/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\t/g, '    ')
    .replace(/[^\x0a\x20-\x7e]/g, '?');
}

function escapePdfText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function number(value) {
  return String(Math.round(Number(value) * 100) / 100);
}

function rgb(color) {
  return color.map(number).join(' ');
}

function textCommand(text, x, y, size, font, color) {
  const line = cleanText(text).replace(/\n/g, ' ').trimEnd();
  if (!line) return '';
  return [
    'BT',
    `/${font} ${number(size)} Tf`,
    `${rgb(color)} rg`,
    `1 0 0 1 ${number(x)} ${number(y)} Tm`,
    `(${escapePdfText(line)}) Tj`,
    'ET'
  ].join('\n');
}

function rectCommand(x, y, width, height, color) {
  return `${rgb(color)} rg\n${number(x)} ${number(y)} ${number(width)} ${number(height)} re f`;
}

function lineCommand(x1, y1, x2, y2, color, width = 0.6) {
  return `${rgb(color)} RG\n${number(width)} w\n${number(x1)} ${number(y1)} m\n${number(x2)} ${number(y2)} l\nS`;
}

function splitLongWord(word, maxWidth, size, font) {
  const parts = [];
  let part = '';
  for (const char of word) {
    const candidate = part + char;
    if (part && measureText(candidate, size, font) > maxWidth) {
      parts.push(part);
      part = char;
    } else {
      part = candidate;
    }
  }
  if (part) parts.push(part);
  return parts;
}

function wrapText(value, maxWidth, size, font) {
  const paragraphs = cleanText(value).split('\n');
  const lines = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }

    let line = '';
    for (const word of words) {
      const pieces = measureText(word, size, font) > maxWidth
        ? splitLongWord(word, maxWidth, size, font)
        : [word];

      for (let index = 0; index < pieces.length; index += 1) {
        const piece = pieces[index];
        const candidate = line ? `${line} ${piece}` : piece;
        if (!line || measureText(candidate, size, font) <= maxWidth) {
          line = candidate;
        } else {
          lines.push(line);
          line = piece;
        }
      }
    }
    if (line) lines.push(line);
  }

  return lines.length ? lines : [''];
}

function truncateText(value, maxWidth, size, font) {
  const text = cleanText(value).replace(/\n/g, ' ');
  if (measureText(text, size, font) <= maxWidth) return text;
  let shortened = text;
  while (shortened.length && measureText(`${shortened}...`, size, font) > maxWidth) {
    shortened = shortened.slice(0, -1);
  }
  return `${shortened.trimEnd()}...`;
}

class PdfWriter {
  constructor() {
    this.pages = [];
    this.y = CONTENT_TOP;
    this.newPage();
  }

  get current() {
    return this.pages[this.pages.length - 1];
  }

  newPage() {
    const commands = [];
    this.pages.push(commands);
    this.y = CONTENT_TOP;
    this.drawPageHeader(commands);
  }

  ensure(height) {
    if (this.y - height < CONTENT_BOTTOM) this.newPage();
  }

  space(amount) {
    this.y -= amount;
  }

  drawPageHeader(commands) {
    commands.push(textCommand('TRIP WEAVER', MARGIN, 812, 10, FONTS.bold, COLORS.forest));
    const label = 'INDIA ITINERARY';
    commands.push(
      textCommand(
        label,
        PAGE_WIDTH - MARGIN - measureText(label, 7, FONTS.bold),
        812,
        7,
        FONTS.bold,
        COLORS.muted
      )
    );
    commands.push(lineCommand(MARGIN, 802, PAGE_WIDTH - MARGIN, 802, COLORS.line, 0.6));
  }

  drawTextAt(value, x, y, size, font = FONTS.regular, color = COLORS.ink) {
    const command = textCommand(value, x, y, size, font, color);
    if (command) this.current.push(command);
  }

  text(value, options = {}) {
    const {
      x = MARGIN,
      size = 10,
      font = FONTS.regular,
      color = COLORS.ink,
      lineHeight = size * 1.35,
      maxWidth = CONTENT_WIDTH - (x - MARGIN),
      gap = 2
    } = options;

    const lines = wrapText(value, maxWidth, size, font);
    for (const line of lines) {
      this.ensure(lineHeight);
      this.drawTextAt(line, x, this.y - size, size, font, color);
      this.y -= lineHeight;
    }
    this.y -= gap;
  }

  rect(x, top, width, height, color) {
    this.current.push(rectCommand(x, top - height, width, height, color));
  }

  rule(color = COLORS.line, gap = 8, x = MARGIN, width = CONTENT_WIDTH) {
    this.current.push(lineCommand(x, this.y, x + width, this.y, color, 0.5));
    this.y -= gap;
  }

  finalizeFooters() {
    const total = this.pages.length;
    this.pages.forEach((commands, index) => {
      commands.push(lineCommand(MARGIN, 48, PAGE_WIDTH - MARGIN, 48, COLORS.line, 0.5));
      commands.push(
        textCommand('TRIP WEAVER - AI-generated itinerary', MARGIN, 33, 6.8, FONTS.regular, COLORS.muted)
      );
      const pageLabel = `Page ${index + 1} of ${total}`;
      commands.push(
        textCommand(
          pageLabel,
          PAGE_WIDTH - MARGIN - measureText(pageLabel, 6.8, FONTS.bold),
          33,
          6.8,
          FONTS.bold,
          COLORS.muted
        )
      );
      commands.push(
        textCommand(
          'AI-generated plan. Verify opening hours, routes and local conditions before you travel.',
          MARGIN,
          21,
          6.3,
          FONTS.regular,
          COLORS.muted
        )
      );
    });
  }

  toBlob(title = 'TRIP WEAVER itinerary') {
    const objects = [];
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[3] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[4] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objects[5] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>';

    const kids = [];
    let nextObject = 6;
    for (const page of this.pages) {
      const pageObject = nextObject;
      const contentObject = nextObject + 1;
      nextObject += 2;
      kids.push(`${pageObject} 0 R`);
      objects[pageObject] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> ` +
        `/Contents ${contentObject} 0 R >>`;
      const stream = `${page.join('\n')}\n`;
      objects[contentObject] = `<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
    }

    objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    const infoObject = nextObject;
    const safeTitle = escapePdfText(cleanText(title).replace(/\n/g, ' ').slice(0, 160));
    objects[infoObject] =
      `<< /Title (${safeTitle}) /Author (TRIP WEAVER) /Creator (TRIP WEAVER) /Producer (TRIP WEAVER) >>`;

    let pdf = '%PDF-1.4\n%TRIP WEAVER\n';
    const offsets = [0];
    for (let index = 1; index <= infoObject; index += 1) {
      offsets[index] = pdf.length;
      pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${infoObject + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let index = 1; index <= infoObject; index += 1) {
      pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
    }
    pdf +=
      `trailer\n<< /Size ${infoObject + 1} /Root 1 0 R /Info ${infoObject} 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`;

    return new Blob([pdf], { type: 'application/pdf' });
  }
}

function renderIntro(doc, itinerary) {
  doc.text('AI ITINERARY', {
    size: 7.5,
    font: FONTS.bold,
    color: COLORS.terracotta,
    gap: 4
  });
  doc.text(itinerary.title, {
    size: 23,
    font: FONTS.bold,
    color: COLORS.forest,
    lineHeight: 26,
    gap: 5
  });

  const place = [itinerary.destination, itinerary.state]
    .filter((value, index, all) => value && all.indexOf(value) === index)
    .join(', ');
  const meta = [
    place,
    `${itinerary.days.length} ${itinerary.days.length === 1 ? 'day' : 'days'}`
  ].filter(Boolean);
  doc.text(meta.join('  |  '), {
    size: 8.5,
    font: FONTS.bold,
    color: COLORS.soft,
    gap: 2
  });
  doc.text(`Best time: ${itinerary.bestTimeToVisit}`, {
    size: 8.5,
    font: FONTS.italic,
    color: COLORS.muted,
    gap: 8
  });
  doc.text(itinerary.summary, {
    size: 9.5,
    color: COLORS.soft,
    lineHeight: 12.5,
    gap: 12
  });
}

function renderDay(doc, day) {
  doc.ensure(76);
  const top = doc.y;
  const bandHeight = 35;
  doc.rect(MARGIN, top, CONTENT_WIDTH, bandHeight, COLORS.forest);
  doc.drawTextAt(
    `DAY ${String(day.day).padStart(2, '0')}`,
    MARGIN + 12,
    top - 13,
    7,
    FONTS.bold,
    COLORS.marigold
  );
  const theme = truncateText(day.theme, CONTENT_WIDTH - 24, 11.5, FONTS.bold);
  doc.drawTextAt(theme, MARGIN + 12, top - 27, 11.5, FONTS.bold, COLORS.white);
  doc.y = top - bandHeight - 8;

  doc.text(day.summary, {
    size: 9,
    color: COLORS.soft,
    lineHeight: 12,
    gap: 9
  });

  for (const activity of day.activities) {
    const titleWidth = CONTENT_WIDTH - 44;
    const titleLines = wrapText(activity.title, titleWidth, 10.5, FONTS.bold);
    const descriptionLines = wrapText(activity.description, titleWidth, 8.7, FONTS.regular);
    const needed = titleLines.length * 13 + descriptionLines.length * 11.5 + 30;
    doc.ensure(Math.min(needed, 210));

    const start = doc.y;
    doc.drawTextAt(activity.time, MARGIN, start - 9.5, 8, FONTS.bold, COLORS.terracotta);
    doc.text(activity.title, {
      x: MARGIN + 44,
      maxWidth: titleWidth,
      size: 10.5,
      font: FONTS.bold,
      color: COLORS.ink,
      lineHeight: 13,
      gap: 1
    });
    doc.text(activity.description, {
      x: MARGIN + 44,
      maxWidth: titleWidth,
      size: 8.7,
      color: COLORS.soft,
      lineHeight: 11.5,
      gap: 2
    });

    const meta = [activity.location, activity.duration].filter(Boolean).join('  |  ');
    doc.text(meta, {
      x: MARGIN + 44,
      maxWidth: titleWidth,
      size: 7.4,
      font: FONTS.italic,
      color: COLORS.muted,
      lineHeight: 9.5,
      gap: 6
    });
    doc.current.push(
      lineCommand(MARGIN + 44, doc.y, MARGIN + CONTENT_WIDTH, doc.y, COLORS.line, 0.4)
    );
    doc.space(8);
  }

  doc.space(10);
}

function renderExtras(doc, itinerary) {
  doc.ensure(70);
  doc.text('BEFORE YOU ZIP THE BAG', {
    size: 7,
    font: FONTS.bold,
    color: COLORS.terracotta,
    gap: 3
  });
  doc.text('Pack this', {
    size: 17,
    font: FONTS.bold,
    color: COLORS.forest,
    lineHeight: 20,
    gap: 5
  });
  for (const item of itinerary.packing) {
    doc.text(`- ${item}`, { size: 8.8, color: COLORS.soft, lineHeight: 11, gap: 0.2 });
  }
  doc.space(8);

  doc.ensure(70);
  doc.text('FROM SOMEONE WHO HAS PLANNED A FEW', {
    size: 7,
    font: FONTS.bold,
    color: COLORS.terracotta,
    gap: 3
  });
  doc.text('Good to know', {
    size: 17,
    font: FONTS.bold,
    color: COLORS.forest,
    lineHeight: 20,
    gap: 5
  });
  itinerary.travelTips.forEach((tip, index) => {
    doc.text(`${index + 1}. ${tip}`, {
      size: 8.8,
      color: COLORS.soft,
      lineHeight: 11,
      gap: 0.6
    });
  });
}

export function buildItineraryPdf(itinerary) {
  const doc = new PdfWriter();
  renderIntro(doc, itinerary);
  for (const day of itinerary.days) renderDay(doc, day);
  renderExtras(doc, itinerary);
  doc.finalizeFooters();
  return doc.toBlob(itinerary.title);
}

function safeFileName(title) {
  const base = cleanText(title)
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return `${base || 'TRIP WEAVER-itinerary'}.pdf`;
}

export function downloadItineraryPdf(itinerary) {
  const blob = buildItineraryPdf(itinerary);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFileName(itinerary.title);
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
