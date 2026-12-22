import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectStartUnitFromOutline,
  looksLikeFrontMatterPage,
  detectStartUnitFromPages,
  dailyReadState,
} from '../src/daily-reading.mjs';
import { validateDashboard, defaultDashboard } from '../src/dashboard.mjs';

test('detectStartUnitFromOutline skips cover, copyright, contents, foreword, preface and introduction', () => {
  const chapters = [
    { id: '1', title: 'Cover', unit: 0, children: [] },
    { id: '2', title: 'Copyright', unit: 1, children: [] },
    { id: '3', title: 'Table of Contents', unit: 2, children: [] },
    { id: '4', title: 'Foreword', unit: 5, children: [{ id: '4a', title: 'A note from the editor', unit: 6, children: [] }] },
    { id: '5', title: 'Preface', unit: 8, children: [] },
    { id: '6', title: 'Introduction', unit: 10, children: [] },
    { id: '7', title: 'Chapter 1: Foundations', unit: 14, children: [] },
    { id: '8', title: 'Chapter 2: Practice', unit: 32, children: [] },
  ];
  assert.deepEqual(detectStartUnitFromOutline(chapters, 200), {
    unit: 14,
    label: 'Chapter 1: Foundations',
    source: 'outline',
  });
});

test('detectStartUnitFromOutline falls back to first non-front-matter section and ignores null units', () => {
  const chapters = [
    { id: '1', title: 'Front matter', unit: null, children: [
      { id: '1a', title: 'Dedication', unit: 1, children: [] },
      { id: '1b', title: 'Acknowledgements', unit: 2, children: [] },
    ]},
    { id: '2', title: 'Book', unit: null, children: [
      { id: '2a', title: 'Opening Essay', unit: 7, children: [] },
    ]},
  ];
  assert.deepEqual(detectStartUnitFromOutline(chapters, 100), {
    unit: 7,
    label: 'Opening Essay',
    source: 'outline',
  });
  assert.equal(detectStartUnitFromOutline([], 100), null);
});

test('looksLikeFrontMatterPage recognizes blank, copyright, TOC dot leaders, and foreword headings', () => {
  assert.equal(looksLikeFrontMatterPage('My Book\nby Author', 0), true);
  assert.equal(
    looksLikeFrontMatterPage('Published by Example Press. All rights reserved. ISBN 978-0-12345-678-9. ' + 'x'.repeat(120), 1),
    true,
  );
  assert.equal(
    looksLikeFrontMatterPage('Contents\nForeword ........ 5\nIntroduction ... 9\nChapter 1 ...... 14\nChapter 2 ...... 30\n' + ' '.repeat(120), 2),
    true,
  );
  assert.equal(
    looksLikeFrontMatterPage('Foreword\n' + 'This book began as a conversation between friends over tea many years ago. '.repeat(5), 4),
    true,
  );
  assert.equal(
    looksLikeFrontMatterPage('Chapter 1\n' + 'The morning light fell across the workbench as we opened the first notebook. '.repeat(5), 11),
    false,
  );
});

test('detectStartUnitFromPages skips front matter and selects Chapter 1 or first prose page', () => {
  const prose = 'We begin with a simple question about how knowledge compounds when written down clearly. '.repeat(6);
  const pages = [
    { unit: 0, text: 'Deep Work' },
    { unit: 1, text: 'Copyright 2024 Example Press. All rights reserved. ISBN 978-1-23456-789-0. ' + prose },
    { unit: 2, text: 'Table of Contents\nForeword 5\nIntroduction 8\nChapter 1 12\nChapter 2 30\nChapter 3 52' },
    { unit: 3, text: 'Foreword\n' + prose },
    { unit: 4, text: 'Introduction\n' + prose },
    { unit: 5, text: 'Chapter 1: Getting Started\n' + prose },
  ];
  assert.deepEqual(detectStartUnitFromPages(pages, 120), {
    unit: 5,
    label: 'Chapter 1: Getting Started',
    source: 'heading',
  });

  const noHeading = [
    { unit: 0, text: 'Short cover' },
    { unit: 1, text: prose },
  ];
  assert.deepEqual(detectStartUnitFromPages(noHeading, 80), {
    unit: 1,
    label: 'Main content',
    source: 'content',
  });
});

test('dailyReadState starts at main-content base, locks to one page per day, and advances next day', () => {
  const hash = 'a'.repeat(64);
  const book = { id: 'b1', hash, format: 'pdf', totalUnits: 20 };
  const doc = { web: { readingProgress: {} } };

  // Day 1 before reading: unlocks page 10 (0-based 9), skipping front matter 0..8
  const day1Before = dailyReadState(doc, book, '2026-12-22', 9);
  assert.deepEqual(
    { base: day1Before.base, dailyUnit: day1Before.dailyUnit, doneToday: day1Before.doneToday, nextUnit: day1Before.nextUnit, totalReadable: day1Before.totalReadable },
    { base: 9, dailyUnit: 9, doneToday: false, nextUnit: null, totalReadable: 11 },
  );

  // Day 1 after marking page 10 read: stays on page 10 for review, holds page 11 for tomorrow
  const docAfterDay1 = { web: { readingProgress: { [hash]: { base: 0, units: { 9: '2026-12-22' } } } } };
  const day1After = dailyReadState(docAfterDay1, book, '2026-12-22', 9);
  assert.equal(day1After.doneToday, true);
  assert.equal(day1After.dailyUnit, 9);
  assert.equal(day1After.nextUnit, 10);
  assert.equal(day1After.progressValue, 1);

  // Day 2: unlocks exactly page 11 (0-based 10)
  const day2 = dailyReadState(docAfterDay1, book, '2026-12-23', 9);
  assert.equal(day2.doneToday, false);
  assert.equal(day2.dailyUnit, 10);
  assert.equal(day2.nextUnit, null);

  // Final page read marks book finished
  const units = {};
  for (let u = 9; u < 20; u++) units[u] = u === 19 ? '2026-12-31' : '2026-12-25';
  const docDone = { web: { readingProgress: { [hash]: { base: 0, units } } } };
  const doneState = dailyReadState(docDone, book, '2026-12-31', 9);
  assert.equal(doneState.finished, true);
  assert.equal(doneState.dailyUnit, 19);
  assert.equal(doneState.progressValue, 11);
});

test('validateDashboard accepts optional reading one-page-a-day and start-page settings and rejects bad entries', () => {
  const hash = 'b'.repeat(64);
  const d = defaultDashboard();
  d.widgets.read1 = {
    id: 'read1',
    kind: 'reading',
    title: 'Daily reading',
    order: 10,
    removed: false,
    settings: {
      bookHash: hash,
      onePagePerDay: true,
      autoSkipFrontMatter: true,
      startUnits: { [hash]: 13 },
      startLabels: { [hash]: 'Chapter 1' },
    },
  };
  assert.doesNotThrow(() => validateDashboard(d));

  d.widgets.read1.settings.startUnits = { bad: 5 };
  assert.throws(() => validateDashboard(d), /Invalid reading start page/);

  d.widgets.read1.settings.startUnits = { [hash]: -1 };
  assert.throws(() => validateDashboard(d), /Invalid reading start page/);

  d.widgets.read1.settings.startUnits = { [hash]: 13 };
  d.widgets.read1.settings.onePagePerDay = 'yes';
  assert.throws(() => validateDashboard(d), /Invalid reading widget/);
});
