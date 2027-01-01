import { storyKey } from './feed-intelligence.mjs';

// r: is the latest explicit read state, including bulk actions. No visit tracking.
export function readingStats(library, now, length = 7) {
  const days = Array.from({ length }, (_, i) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + i - length + 1);
    return { date: date.getTime(), count: 0 };
  });
  const reads = new Map();
  for (const [key, stamp] of Object.entries(library)) {
    if (!key.startsWith('r:') || !Number.isFinite(stamp) || stamp < days[0].date || stamp > now) continue;
    try {
      const url = storyKey(key.slice(2));
      reads.set(url, Math.max(stamp, reads.get(url) || 0));
    } catch {
      continue;
    }
  }
  for (const time of reads.values()) {
    const day = days.findLast((d) => d.date <= time);
    if (day) day.count++;
  }
  return { days, total: reads.size, active: days.filter((d) => d.count > 0).length };
}

export function speechParts(paragraphs) {
  const parts = [];
  for (const paragraph of paragraphs) {
    let chunk = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      if (chunk && chunk.length + word.length >= 180) {
        parts.push(chunk);
        chunk = '';
      }
      if (word.length > 180) {
        const chars = Array.from(word);
        for (let i = 0; i < chars.length; i += 90) parts.push(chars.slice(i, i + 90).join(''));
      } else chunk = chunk ? chunk + ' ' + word : word;
    }
    if (chunk) parts.push(chunk);
  }
  return parts;
}
