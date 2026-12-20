import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
await mkdir("tests/.build", { recursive: true });
await build({
  entryPoints: ["tests/fixtures/study-widget-hook-harness.ts"],
  bundle: true,
  packages: "external",
  outfile: "tests/.build/study-widget-hook-harness.mjs",
  format: "esm",
  platform: "node",
});
await build({entryPoints:["tests/fixtures/content-edit-harness.ts"],bundle:true,packages:"external",outfile:"tests/.build/content-edit-harness.mjs",format:"esm",platform:"node"});
await build({
  entryPoints: ["src/useDashboardWidth.ts", "src/color-contrast.ts", "src/workspace-themes.ts", "src/Pinboard.tsx", "src/ViewMemory.tsx", "src/CalendarView.tsx", "src/WorkspaceOverlays.tsx", "src/CalendarTasks.tsx", "src/movie-keys.ts", "src/BackgroundReminders.tsx", "src/background-reminders.ts", "src/ReminderDelivery.tsx", "src/InboxView.tsx", "src/StudyDesk.tsx", "src/PkmDialogs.tsx", "src/SocialPost.tsx", "src/SocialBookmarkReader.tsx", "src/study-widget-drafts.ts", "src/StudyWidget.tsx", "src/useStudyWidget.ts", "src/book-cache.ts", "src/local-books.ts", "src/trash-purge.ts", "src/useArticleTouchSelection.ts", "src/ArticleNoteInput.tsx", "src/article-anchors.ts", "src/ReleaseUpdate.tsx", "src/LiveTitleInput.tsx", "src/SaveIndicator.tsx", "src/ui-signal.ts", "src/editor-toolbar-state.ts", "src/SearchBox.tsx", "src/KeyboardShortcuts.tsx", "src/CommandPalette.tsx", "src/workspace-shortcuts.ts", "src/GuidedTours.tsx", "src/Notation.tsx", "src/diagram-renderer.ts", "src/ActionMenu.tsx", "src/BulletMenuBody.tsx", "src/QuotesWidget.tsx", "src/MobileEditToolbar.tsx", "src/StudyCardEditor.tsx", "src/clipboard.ts", "src/data.ts", "src/editor.tsx", "src/RecoveryBoundary.tsx", "src/SelectionFormatting.tsx", "src/deck-designs.ts", "src/OutlineChrome.tsx", "src/AnimatedEmoji.tsx", "src/OutlineView.tsx", "src/outline-selection.ts", "src/workdays-stats.ts", "src/local-mcp.ts", "src/local-sync.ts", "src/data-store.ts"],
  bundle: true,
  packages: "external",
  outdir: "tests/.build",
  format: "esm",
  platform: "node",
  outExtension: { ".js": ".mjs" },
  jsx: "automatic",
  loader: { ".css": "empty" },
});

await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  packages: "external",
  outfile: "tests/.build/app.mjs",
  format: "esm",
  platform: "node",
  jsx: "automatic",
  loader: { ".css": "empty" },
  define: { "import.meta.env.PROD": "false" },
});

await build({entryPoints:["tests/fixtures/android-share-harness.ts"],bundle:true,packages:"external",outfile:"tests/.build/android-share-harness.mjs",format:"esm",platform:"node",jsx:"automatic",loader:{".css":"empty"}});

