// Daily reading mode helpers: front-matter detection and one-page-per-day pacing.
// Pure ESM so Node tests and browser components share the exact same logic.

const FRONT_MATTER_TITLE = /^\s*(?:cover|half[\s-]*title|title\s*page|copyright|imprint|colophon|dedication|epigraph|table\s+of\s+contents|contents|list\s+of\s+(?:contents|figures|tables|illustrations|plates|abbreviations)|abbreviations|notation|symbols|foreword|preface|prologue|author['’]?s\s+note|editor['’]?s\s+note|translator['’]?s\s+note|note\s+to\s+the\s+reader|acknowledg(?:e)?ments?|about\s+the\s+author|introduction|intro|how\s+to\s+(?:use|read)\s+this\s+book)\b/i;

const CONTAINER_TITLE = /^\s*(?:front\s*matter|preliminaries|beginnings|book|start)\b/i;

const MAIN_START_TITLE = /^\s*(?:chapter\s+(?:1|i|one)\b|part\s+(?:1|i|one)\b|section\s+(?:1|i|one)\b|unit\s+(?:1|i|one)\b|module\s+(?:1|i|one)\b|lesson\s+(?:1|i|one)\b|1[\.\)]\s+[A-Za-z])/i;

const COPYRIGHT_MARKER = /\b(?:isbn[\s:-]*[0-9xX-]{10,}|all\s+rights\s+reserved|copyright\s*[©(c]?\s*\d{4}|library\s+of\s+congress|cataloging[\s-]+in[\s-]+publication|published\s+by|printed\s+in\s+[a-z]+)/i;

const validUnit = (unit, totalUnits) =>
  Number.isInteger(unit) && unit >= 0 && (totalUnits > 0 ? unit < totalUnits : unit < 10000);

/**
 * Find the first main-content page from a PDF outline tree (from pdfChapters).
 * Skips cover, copyright, dedication, contents, foreword, preface, intro, etc.
 */
export function detectStartUnitFromOutline(chapters, totalUnits = 0) {
  if (!Array.isArray(chapters) || !chapters.length) return null;
  const maxMainJump = totalUnits > 0 ? Math.max(60, Math.floor(totalUnits * 0.45)) : 120;
  let fallback = null;

  const visit = (items, depth) => {
    for (const item of items) {
      if (!item || typeof item.title !== 'string') continue;
      const title = item.title.trim();
      const unit = item.unit;
      const isFront = FRONT_MATTER_TITLE.test(title);
      const isContainer = CONTAINER_TITLE.test(title);

      if (isFront) {
        // Never pick a front-matter entry or its nested sub-sections.
        continue;
      }

      if (validUnit(unit, totalUnits) && unit <= maxMainJump) {
        if (MAIN_START_TITLE.test(title)) {
          return { unit, label: title.slice(0, 60), source: 'outline' };
        }
        if (!isContainer && !fallback) {
          fallback = { unit, label: title.slice(0, 60), source: 'outline' };
        }
      }

      if (depth < 2 && Array.isArray(item.children) && item.children.length) {
        const nested = visit(item.children, depth + 1);
        if (nested) return nested;
      }
    }
    return null;
  };

  return visit(chapters, 0) || fallback;
}

/** Heuristic check for cover, copyright, TOC, and front-matter pages. */
export function looksLikeFrontMatterPage(rawText, pageIndex = 0) {
  const text = String(rawText || '').replace(/\r\n?/g, '\n').trim();
  if (text.length < 120) return true;

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const head = lines.slice(0, 3).join(' ').slice(0, 180);

  // Explicit front-matter heading at the top of the page.
  if (lines.length && (FRONT_MATTER_TITLE.test(lines[0]) || (lines[1] && FRONT_MATTER_TITLE.test(lines[1]) && lines[0].length <= 24))) {
    return true;
  }
  if (pageIndex < 15 && COPYRIGHT_MARKER.test(text)) {
    return true;
  }

  // Table of contents: dot leaders or many lines ending in page numbers.
  const dotLeaders = lines.filter(l => /(?:\.{4,}|…{2,}|·{3,})\s*\d{1,4}\s*$/.test(l)).length;
  const pageNumLines = lines.filter(l => l.length <= 90 && /\s+\d{1,4}$/.test(l)).length;
  if (dotLeaders >= 2 || (lines.length >= 4 && pageNumLines >= 4 && pageNumLines / lines.length >= 0.4)) {
    return true;
  }
  if (/\btable\s+of\s+contents\b/i.test(head)) return true;

  return false;
}

/**
 * Fallback scanner when a PDF has no outline/TOC bookmarks.
 * `pages` is an ordered array of `{ unit, text }` for the opening pages.
 */
export function detectStartUnitFromPages(pages, totalUnits = 0) {
  if (!Array.isArray(pages) || !pages.length) return { unit: 0, label: 'Page 1', source: 'fallback' };
  let firstProse = null;

  for (const entry of pages) {
    if (!entry || !validUnit(entry.unit, totalUnits)) continue;
    const text = String(entry.text || '').replace(/\r\n?/g, '\n').trim();
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    // Ignore TOC pages even if they list "Chapter 1 ... 12".
    if (looksLikeFrontMatterPage(text, entry.unit)) continue;

    const firstHeading = lines.slice(0, 3).find(l => l.length >= 3 && l.length <= 80 && MAIN_START_TITLE.test(l));
    if (firstHeading && text.length >= 160) {
      return { unit: entry.unit, label: firstHeading.slice(0, 60), source: 'heading' };
    }
    if (!firstProse && text.length >= 220) {
      firstProse = { unit: entry.unit, label: 'Main content', source: 'content' };
    }
  }

  return firstProse || { unit: 0, label: 'Page 1', source: 'fallback' };
}

/**
 * Compute today's single allowed page and progress relative to the main-content start.
 * If the user already marked a page read today, keep that page open for review/highlighting
 * while holding the next unread page until tomorrow.
 */
export function dailyReadState(doc, book, today, startUnit = 0) {
  const total = Number.isInteger(book?.totalUnits) && book.totalUnits > 0 ? book.totalUnits : 0;
  const rawBase = Number.isInteger(startUnit) && startUnit >= 0 ? startUnit : 0;
  const base = total > 0 ? Math.min(rawBase, Math.max(0, total - 1)) : rawBase;
  const units = doc?.web?.readingProgress?.[book?.hash]?.units || {};

  const todayUnits = Object.entries(units)
    .filter(([u, day]) => day === today && Number(u) >= base && (total === 0 || Number(u) < total))
    .map(([u]) => Number(u))
    .sort((a, b) => a - b);

  let firstUnread = base;
  const limit = total > 0 ? total : 10000;
  while (firstUnread < limit && units[firstUnread]) firstUnread++;

  const finished = total > 0 && firstUnread >= total;
  const doneToday = todayUnits.length > 0;
  const dailyUnit = doneToday ? todayUnits[todayUnits.length - 1] : finished ? Math.max(base, total - 1) : firstUnread;
  const nextUnit = doneToday && !finished ? firstUnread : null;

  const totalReadable = total > 0 ? Math.max(1, total - base) : 0;
  const readCount = Object.keys(units)
    .map(Number)
    .filter(u => Number.isInteger(u) && u >= base && (total === 0 || u < total))
    .length;
  const progressValue = totalReadable > 0 ? Math.min(readCount, totalReadable) : readCount;

  return { base, dailyUnit, doneToday, finished, nextUnit, readCount, totalReadable, progressValue };
}
