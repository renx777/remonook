// Run against a local Vite dev server with BOOKMARK_URL=http://127.0.0.1:5173.
import assert from "node:assert/strict";
const origin = new URL(process.env.BOOKMARK_URL || "http://127.0.0.1:5173");
assert.ok(["localhost", "127.0.0.1"].includes(origin.hostname));
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: process.env.BOOKMARK_THEME || "light",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(30000);
  await p.goto(origin.origin + "/#app");
  await p.locator(".outline-canvas").waitFor();
  await p.evaluate(async () => {
    const data = await import("/src/data.ts"),
      { addBookmark, patchBookmark } = await import("/src/bookmarks.mjs");
    const orig = await data.load();
    let doc = orig;
    for (const [i, [domain, title, excerpt, tags]] of [
      [
        "stripe.com",
        "Designing for the long term",
        "How small teams build tools that keep working as their audience grows.",
        ["design", "engineering"],
      ],
      [
        "quantamagazine.org",
        "The hidden geometry of neural networks",
        "What a new map of the patterns in deep learning reveals about the way machines generalize.",
        ["research", "AI"],
      ],
      [
        "aeon.co",
        "What do we owe the future?",
        "A philosopher takes a fresh look at our obligations to those who come after us.",
        ["essays"],
      ],
      [
        "developer.mozilla.org",
        "Using the View Transition API",
        "Create seamless transitions between states in a single document.",
        ["engineering", "design"],
      ],
      ["theguardian.com", "theguardian.com", "", []],
      [
        "nasa.gov",
        "Beyond the rings of Saturn",
        "A look back at Cassini’s final journey through the outer solar system.",
        ["science"],
      ],
      [
        "figma.com",
        "A guide to design systems",
        "Components, patterns and tokens.",
        ["design"],
      ],
    ].entries()) {
      const r = addBookmark(doc, "https://" + domain + "/articles/story-" + i);
      doc = patchBookmark(r.doc, r.bookmark.id, {
        title,
        excerpt,
        tags:
          i === 5
            ? Array.from({ length: 28 }, (_, n) => "space-research-topic-" + n)
            : tags,
        createdAt: Date.now() - 86400000 * i,
        read: i === 2,
        favourite: i === 1,
        archived: i === 6,
        ...(i < 3
          ? { snapshotHash: "a".repeat(64), readingMinutes: 9 + i }
          : {}),
      });
      if (!i)
        localStorage.setItem(
          "remo-bookmark-progress:" +
            data.storageAccountKey() +
            ":" +
            r.bookmark.id,
          "0.46",
        );
    }
    await data.save(orig, doc, "test bookmarks");
  });
  await p.reload();
  await p
    .locator(".sidebar-nav")
    .getByRole("button", { name: /^Bookmarks/ })
    .click();
  await p.locator(".bl-item").first().waitFor();
  await p.evaluate(() => document.fonts.ready.then(() => true));
  const capture = async (name) => {
    if (process.env.BOOKMARK_SHOTS)
      await p.screenshot({
        path: process.env.BOOKMARK_SHOTS + "/" + name + ".png",
      });
  };
  const button = (name) => p.getByRole("button", { name, exact: true });
  const checkWidth = async () =>
    assert.ok(
      await p
        .locator(".bookmarks")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  const count = async (n) =>
    assert.equal(await p.locator(".bl-item").count(), n);
  await count(6);
  await checkWidth();
  await capture("desktop");
  await p.setViewportSize({ width: 1440, height: 530 });
  await button("Sort and filter bookmarks").click();
  const sheet = p.locator(".rn-sheet");
  assert.ok(
    await sheet.evaluate(
      (el) =>
        el.getBoundingClientRect().bottom <= innerHeight &&
        el.scrollHeight > el.clientHeight,
    ),
  );
  await sheet.getByText("#space-research-topic-27", { exact: true }).click();
  await sheet.getByText("Done", { exact: true }).click();
  await count(1);
  await button("Clear filters").click();
  await p.setViewportSize({ width: 1440, height: 900 });
  await button("In progress").click();
  await count(1);
  await p.locator(".bl-tag").first().click();
  await button("Clear filters").click();
  await p.locator(".bl-view-tabs button").first().click();
  await button("Grid view").click();
  await capture("grid");
  await p.locator(".bl-search input").fill("Saturn");
  await count(1);
  await p.locator(".bl-open").click();
  await p.locator(".reader-back").click();
  assert.equal(await p.locator(".bl-search input").inputValue(), "Saturn");
  await button("Clear bookmark search").click();
  await p.locator(".bl-select").click();
  await p.locator(".bl-checkbox input").first().check();
  await p
    .locator(".bl-selection")
    .getByText("Archive", { exact: true })
    .click();
  await count(5);
  await p.locator(".bl-view-tabs").getByText("Archive").click();
  await count(2);
  await p.locator(".bl-checkbox input").first().check();
  await p
    .locator(".bl-selection")
    .getByText("Unarchive", { exact: true })
    .click();
  await count(1);
  await p.reload();
  await p
    .locator(".sidebar-nav")
    .getByRole("button", { name: /^Bookmarks/ })
    .click();
  await p.locator(".bl-list.is-grid").waitFor();
  await button("List view").click();
  for (const width of [768, 390, 320]) {
    await p.setViewportSize({ width, height: 850 });
    await checkWidth();
    await capture("list" + width);
  }
  await p.locator(".bl-mobile-view select").selectOption("favourites");
  await count(1);
  await button("Folders").click();
  await p.locator(".bl-folders").waitFor();
  await capture("folders");
  await p
    .locator(".bl-folders")
    .getByText("All folders", { exact: true })
    .click();
  await button("Sort and filter bookmarks").click();
  await button("Oldest").click();
  await capture("sort");
  await p.locator(".rn-sheet").getByText("Done", { exact: true }).click();
  await button("Grid view").click();
  await checkWidth();
  await capture("mobilegrid");
  await button("Add bookmark").click();
  await p.locator(".bl-dialog").waitFor();
  assert.deepEqual(errors, []);
  console.log("Bookmark library checks passed");
} finally {
  await browser.close();
}
