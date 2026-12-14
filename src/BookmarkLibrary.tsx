import { socialPost } from "./social-posts.mjs";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  Plus,
  Star,
  Check,
  Archive,
  FolderInput,
  ExternalLink,
  Tag,
  Trash2,
  SlidersHorizontal,
  Folder,
  ChevronDown,
  LayoutGrid,
  List,
  BookOpen,
  Download,
  Link as LinkIcon,
  X,
  CheckSquare,
  MoreHorizontal,
} from "lucide-react";
import { ActionMenu, ActionMenuItem } from "./ActionMenu";
import { inBookmarkView, queryBookmarks } from "./bookmarks.mjs";
import { progressLabel, savedLabel, siteTile } from "./bookmark-progress";
import "./bookmark-library.css";
import { Sheet } from "./Sheet";
type Bookmark = {
  id: string;
  url: string;
  title: string;
  excerpt?: string;
  createdAt: number;
  tags: string[];
  read: boolean;
  favourite: boolean;
  archived: boolean;
  snapshotHash?: string;
  snapshotPath?: string;
  readingMinutes?: number;
};
// Keep the library context while its reader is mounted. Queries stay in memory.
export function useBookmarkView() {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [layout, setLayout] = useState(() => {
    try {
      return localStorage.getItem("remo-bookmark-layout") === "grid"
        ? "grid"
        : "list";
    } catch {
      return "list";
    }
  });
  return { filter, setFilter, query, setQuery, tag, setTag, layout, setLayout };
}

const views = [
  ["all", "All"],
  ["reading", "In progress"],
  ["unread", "Unread"],
  ["read", "Read"],
  ["favourites", "Favourites"],
  ["archived", "Archive"],
] as const;
const sorts = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["title", "Title"],
  ["domain", "Website"],
];

type Props = {
  view: ReturnType<typeof useBookmarkView>;
  folderName?: string;
  folders: (close: () => void) => React.ReactNode;
  bookmarks: Bookmark[];
  noteCounts: Record<string, number>;
  progress: Record<string, number>;
  offline: Set<string>;
  thumbnails: Map<string, string>;
  assets: Map<string, Blob>;
  busy: string;
  error: string;
  disabled: boolean;
  onSave: (url: string) => Promise<boolean>;
  onOpen: (id: string, notes?: boolean) => void;
  onPatch: (ids: string[], patch: Record<string, unknown>) => void;
  onTags: (bookmark: Bookmark) => void;
  onMove?: (bookmark: Bookmark) => void;
};
export function BookmarkLibrary({
  view,
  folders,
  folderName,
  bookmarks,
  noteCounts,
  progress,
  offline,
  thumbnails,
  assets,
  busy,
  error,
  disabled,
  onSave,
  onOpen,
  onPatch,
  onTags,
  onMove,
}: Props) {
  const { filter, setFilter, query, setQuery, tag, setTag, layout, setLayout } =
    view;
  const [foldersOpen, setFoldersOpen] = useState(false);
  const folderButton = useRef<HTMLButtonElement>(null);
  const [sort, setSort] = useState(() => {
      try {
        const value = localStorage.getItem("remo-bookmark-sort") || "";
        return ["newest", "oldest", "title", "domain"].includes(value)
          ? value
          : "newest";
      } catch {
        return "newest";
      }
    }),
    [adding, setAdding] = useState(false),
    [selecting, setSelecting] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [menu, setMenu] = useState<string | null>(null),
    [remove, setRemove] = useState<string[] | null>(null),
    [notice, setNotice] = useState(""),
    [sortOpen, setSortOpen] = useState(false),
    sortButton = useRef<HTMLButtonElement>(null);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        views.map(([value]) => [
          value,
          bookmarks.reduce(
            (n, b) => n + Number(inBookmarkView(b, value, progress)),
            0,
          ),
        ]),
      ),
    [bookmarks, progress],
  );
  const rows = useMemo(
    () =>
      queryBookmarks(bookmarks, {
        query,
        filter,
        tag,
        sort,
        progress,
      }) as Bookmark[],
    [bookmarks, query, filter, tag, sort, progress],
  );
  const tags = useMemo(() => {
    const names = new Map<string, string>();
    for (const b of bookmarks)
      if (inBookmarkView(b, filter, progress))
        for (const t of b.tags)
          if (t.trim() && !names.has(t.toLocaleLowerCase()))
            names.set(t.toLocaleLowerCase(), t);
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [bookmarks, filter, progress]);
  const chooseView = (value: string) => {
    setFilter(value);
    setTag("");
  };
  const changeLayout = (value: string) => {
    setLayout(value);
    try {
      localStorage.setItem("remo-bookmark-layout", value);
    } catch {}
  };
  const [quickUrl, setQuickUrl] = useState(""),
    [quickSaving, setQuickSaving] = useState(false);
  const quickSave = async () => {
    if (!quickUrl.trim() || quickSaving) return;
    setQuickSaving(true);
    try {
      if (await onSave(quickUrl.trim())) setQuickUrl("");
    } finally {
      setQuickSaving(false);
    }
  };
  useEffect(() => {
    setSelected([]);
    setNotice("");
  }, [filter, query, tag]);
  useEffect(() => {
    const visible = new Set(rows.map((b) => b.id));
    setSelected((prev) =>
      prev.every((id) => visible.has(id))
        ? prev
        : prev.filter((id) => visible.has(id)),
    );
  }, [rows]);
  const update = (
    ids: string[],
    patch: Record<string, unknown>,
    message: string,
  ) => {
    onPatch(ids, patch);
    setNotice(message);
    setSelected([]);
  };
  const changeSort = (value: string) => {
    setSort(value);
    try {
      localStorage.setItem("remo-bookmark-sort", value);
    } catch {}
  };
  const toggle = (id: string) =>
    setSelected((v) =>
      v.includes(id) ? v.filter((x) => x !== id) : [...v, id],
    );
  const empty =
    query || tag
      ? ["No matching pages", "Try another title, website or tag."]
      : ({
          reading: [
            "No articles in progress",
            "Start reading a saved article and come back here to resume it on this device.",
          ],
          read: ["No finished pages", "Mark a page as read to find it here."],
          archived: [
            "Your archive is empty",
            "Archived pages stay here, along with their notes.",
          ],
          favourites: [
            "Keep your favourites close",
            "Use the star beside a page to find it here.",
          ],
          unread: [
            "You’re all caught up",
            "Save another page, or revisit your reading list.",
          ],
        }[filter] ??
        (folderName
          ? ["No pages here", "Choose another folder to see more bookmarks."]
          : [
              "Your next good read starts here",
              "Save articles and social posts, then keep your thoughts beside them.",
            ]));
  const clear = () => {
    setQuery("");
    setTag("");
    setFilter("all");
  };
  return (
    <div className="bookmark-library">
      <header className="bl-heading">
        <div>
          <h1 className="rn-display">Bookmarks</h1>
        </div>
        <form
          className="bl-quick-save"
          onSubmit={(e) => {
            e.preventDefault();
            void quickSave();
          }}
        >
          <LinkIcon size={16} aria-hidden="true" />
          <label className="bl-sr" htmlFor="bl-quick-url">
            Paste a link to save
          </label>
          <input
            id="bl-quick-url"
            type="text"
            inputMode="url"
            required
            placeholder="Paste a link to save…"
            value={quickUrl}
            disabled={disabled || !!busy || quickSaving}
            onChange={(e) => setQuickUrl(e.target.value)}
          />
          <button
            disabled={disabled || !!busy || quickSaving || !quickUrl.trim()}
          >
            {quickSaving ? "Saving…" : "Save"}
          </button>
        </form>
        <button
          className="bl-save"
          aria-label="Add bookmark"
          disabled={disabled || !!busy}
          onClick={() => setAdding(true)}
        >
          <Plus size={17} />
          <span>Save link</span>
        </button>
      </header>
      <div role="navigation" className="bl-views" aria-label="Bookmark views">
        <div className="bl-view-tabs">
          {views.map(([value, label]) => (
            <button
              key={value}
              aria-pressed={filter === value}
              onClick={() => chooseView(value)}
            >
              {label}
              {value === filter && <span>{counts[value]}</span>}
            </button>
          ))}
        </div>
        <label className="bl-mobile-view">
          <select
            aria-label="Bookmark view"
            value={filter}
            onChange={(e) => chooseView(e.target.value)}
          >
            {views.map(([value, label]) => (
              <option key={value} value={value}>
                {label} ({counts[value]})
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
        <button
          className="bl-select"
          aria-pressed={selecting}
          onClick={() => {
            setSelecting(!selecting);
            setSelected([]);
          }}
        >
          <CheckSquare size={15} />
          {selecting ? "Done" : "Select"}
        </button>
      </div>
      <div className="bl-tools">
        <button
          className="bl-folder"
          ref={folderButton}
          aria-label={folderName ? "Folder: " + folderName : "Folders"}
          title={folderName || "Folders"}
          aria-expanded={foldersOpen}
          onClick={() => setFoldersOpen(true)}
        >
          <Folder size={16} />
          <span>{folderName || "All folders"}</span>
          <ChevronDown size={14} />
        </button>
        {foldersOpen && (
          <Sheet
            fitHeight
            anchor={folderButton.current}
            label="Bookmark folders"
            onClose={() => setFoldersOpen(false)}
          >
            <div className="bl-folders">
              <h2>Folders</h2>
              {folders(() => setFoldersOpen(false))}
            </div>
          </Sheet>
        )}
        <label className="bl-search">
          <Search size={17} />
          <span className="bl-sr">Search bookmarks</span>
          <input
            type="search"
            value={query}
            placeholder="Search"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              aria-label="Clear bookmark search"
              onClick={() => setQuery("")}
            >
              <X size={15} />
            </button>
          )}
        </label>
        <button
          ref={sortButton}
          className={"bl-filter" + (sort !== "newest" || tag ? " is-on" : "")}
          title="Sort and filter bookmarks"
          aria-label="Sort and filter bookmarks"
          aria-expanded={sortOpen}
          onClick={() => setSortOpen((o) => !o)}
        >
          <SlidersHorizontal size={16} />
          <span>
            {sort === "newest"
              ? "Filter"
              : sorts.find(([id]) => id === sort)?.[1]}
          </span>
        </button>
        <div className="bl-layout" role="group" aria-label="Bookmark layout">
          {(["list", "grid"] as const).map((value) => (
            <button
              key={value}
              aria-label={value === "list" ? "List view" : "Grid view"}
              title={value === "list" ? "List view" : "Grid view"}
              aria-pressed={layout === value}
              onClick={() => changeLayout(value)}
            >
              {value === "list" ? <List size={16} /> : <LayoutGrid size={16} />}
            </button>
          ))}
        </div>
      </div>
      {sortOpen && (
        <Sheet
          fitHeight
          anchor={sortButton.current}
          label="Sort and filter bookmarks"
          onClose={() => setSortOpen(false)}
        >
          <h2>Sort & filter</h2>
          <span className="rn-label">Sort by</span>
          <div
            className="rn-sheet-row"
            role="group"
            aria-label="Sort bookmarks"
          >
            {sorts.map(([value, label]) => (
              <button
                key={value}
                className="rn-fchip"
                aria-pressed={sort === value}
                onClick={() => changeSort(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {tags.length > 0 && (
            <>
              <span className="rn-label">Tag</span>
              <div
                className="rn-sheet-row"
                role="group"
                aria-label="Filter by tag"
              >
                <button
                  className="rn-fchip"
                  aria-pressed={!tag}
                  onClick={() => setTag("")}
                >
                  Any
                </button>
                {tags.map((t) => (
                  <button
                    key={t}
                    className="rn-fchip"
                    aria-pressed={
                      tag.toLocaleLowerCase() === t.toLocaleLowerCase()
                    }
                    onClick={() =>
                      setTag(
                        tag.toLocaleLowerCase() === t.toLocaleLowerCase()
                          ? ""
                          : t,
                      )
                    }
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            className="rn-fchip bl-done"
            onClick={() => setSortOpen(false)}
          >
            Done
          </button>
        </Sheet>
      )}
      {(query || tag || folderName) && (
        <div className="bl-results">
          <span>
            {folderName && (
              <span className="bl-folder-name">{folderName} · </span>
            )}
            {rows.length} {rows.length === 1 ? "result" : "results"}
            {tag ? " · #" + tag : ""}
          </span>
          {(query || tag) && (
            <button
              onClick={() => {
                setQuery("");
                setTag("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      {selecting && rows.length > 0 && (
        <div className="bl-selection">
          <label>
            <input
              type="checkbox"
              checked={!!rows.length && selected.length === rows.length}
              ref={(el) => {
                if (el)
                  el.indeterminate =
                    selected.length > 0 && selected.length < rows.length;
              }}
              onChange={(e) =>
                setSelected(e.target.checked ? rows.map((b) => b.id) : [])
              }
            />
            Select visible
          </label>
          <span>{selected.length} selected</span>
          <div>
            <button
              disabled={disabled || !selected.length}
              onClick={() =>
                update(selected, { read: true }, "Selected pages marked read")
              }
            >
              <Check size={15} />
              Mark read
            </button>
            <button
              disabled={disabled || !selected.length}
              onClick={() =>
                update(
                  selected,
                  { archived: filter !== "archived" },
                  filter === "archived"
                    ? "Selected pages returned to your list"
                    : "Selected pages archived",
                )
              }
            >
              <Archive size={15} />
              {filter === "archived" ? "Unarchive" : "Archive"}
            </button>
            <button
              disabled={disabled || !selected.length}
              aria-label="Remove selected bookmarks"
              onClick={() => setRemove([...selected])}
            >
              <Trash2 size={15} />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}
      {notice && (
        <p className="bl-notice" role="status">
          {notice}
        </p>
      )}
      {error && !adding && (
        <p className="bl-error" role="alert">
          {error}
        </p>
      )}
      {busy && (
        <p className="bl-notice" role="status">
          Preparing your saved article…
        </p>
      )}
      <ul className={"bl-list is-" + layout} aria-label="Saved webpages">
        {rows.map((b) => {
          const cached =
              !!b.snapshotHash &&
              (offline.has(b.snapshotHash) ||
                (!!b.snapshotPath && assets.has(b.snapshotPath))),
            url = new URL(b.url),
            source = url.hostname.replace(/^www\./, ""),
            social = socialPost(b.url),
            thumb = b.snapshotHash && thumbnails.get(b.snapshotHash),
            tile = siteTile(source),
            reading = progress[b.id] || 0,
            availability = cached
              ? "offline"
              : b.snapshotHash
                ? "article"
                : "link";
          return (
            <li
              key={b.id}
              className={
                "bl-item" +
                (b.read ? " is-read" : "") +
                (selected.includes(b.id) ? " is-selected" : "")
              }
            >
              {selecting && (
                <label className="bl-checkbox">
                  <span className="bl-sr">{"Select " + b.title}</span>
                  <input
                    type="checkbox"
                    checked={selected.includes(b.id)}
                    onChange={() => toggle(b.id)}
                  />
                </label>
              )}
              <span
                className={"bl-site-tile" + (thumb ? " has-thumb" : "")}
                aria-hidden="true"
                style={{ background: tile.bg, color: tile.fg }}
              >
                {tile.letter}
                {thumb && (
                  <img
                    key={thumb}
                    src={thumb}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </span>
              <div className="bl-item-content">
                <div className="bl-item-head">
                  <button
                    className="bookmark-open bl-open"
                    data-bookmark-url={b.url}
                    onClick={() => (selecting ? toggle(b.id) : onOpen(b.id))}
                  >
                    <div className="bl-item-copy">
                      <span className="bl-meta">
                        {source}
                        {b.readingMinutes
                          ? ` · ${b.readingMinutes} min`
                          : ""} · {savedLabel(b.createdAt)}
                      </span>
                      <h2>
                        {b.title && b.title !== url.hostname
                          ? b.title
                          : source + (url.pathname === "/" ? "" : url.pathname)}
                      </h2>
                      {b.excerpt && <p>{b.excerpt}</p>}
                    </div>
                  </button>
                  {!selecting && (
                    <div className="bl-row-actions">
                      <button
                        aria-label={
                          (b.favourite ? "Unfavourite " : "Favourite ") +
                          b.title
                        }
                        aria-pressed={b.favourite}
                        title={b.favourite ? "Remove favourite" : "Favourite"}
                        disabled={disabled}
                        onClick={() =>
                          onPatch([b.id], { favourite: !b.favourite })
                        }
                      >
                        <Star
                          size={16}
                          fill={b.favourite ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        aria-label={
                          (b.read ? "Mark unread: " : "Mark read: ") + b.title
                        }
                        aria-pressed={b.read}
                        title={b.read ? "Mark unread" : "Mark read"}
                        disabled={disabled}
                        onClick={() => onPatch([b.id], { read: !b.read })}
                      >
                        <Check size={17} />
                      </button>
                      <ActionMenu
                        open={menu === b.id}
                        onOpenChange={(open) => setMenu(open ? b.id : null)}
                        trigger={
                          <button
                            aria-label={"Actions for " + b.title}
                            title="More actions"
                          >
                            <MoreHorizontal size={18} />
                          </button>
                        }
                      >
                        <div className="bookmark-action-menu bl-action-menu">
                          {onMove && (
                            <ActionMenuItem
                              disabled={disabled}
                              onClick={() => {
                                setMenu(null);
                                onMove(b);
                              }}
                            >
                              <FolderInput size={16} />
                              Move to…
                            </ActionMenuItem>
                          )}
                          <ActionMenuItem
                            disabled={disabled}
                            onClick={() => {
                              onPatch([b.id], { favourite: !b.favourite });
                              setMenu(null);
                            }}
                          >
                            <Star size={16} />
                            {b.favourite
                              ? "Remove from favourites"
                              : "Add to favourites"}
                          </ActionMenuItem>
                          <ActionMenuItem
                            disabled={disabled}
                            onClick={() => {
                              onPatch([b.id], { read: !b.read });
                              setMenu(null);
                            }}
                          >
                            <Check size={16} />
                            {b.read ? "Mark unread" : "Mark read"}
                          </ActionMenuItem>
                          <ActionMenuItem
                            disabled={disabled}
                            onClick={() => {
                              update(
                                [b.id],
                                { archived: !b.archived },
                                b.archived
                                  ? "Page returned to your reading list"
                                  : "Page archived",
                              );
                              setMenu(null);
                            }}
                          >
                            <Archive size={16} />
                            {b.archived ? "Unarchive" : "Archive"}
                          </ActionMenuItem>
                          <ActionMenuItem
                            disabled={disabled}
                            onClick={() => {
                              onTags(b);
                              setMenu(null);
                            }}
                          >
                            <Tag size={16} />
                            Edit tags
                          </ActionMenuItem>
                          <ActionMenuItem
                            onClick={() => {
                              window.open(
                                b.url,
                                "_blank",
                                "noopener,noreferrer",
                              );
                              setMenu(null);
                            }}
                          >
                            <ExternalLink size={16} />
                            Open original
                          </ActionMenuItem>
                          <ActionMenuItem
                            disabled={disabled}
                            onClick={() => {
                              setRemove([b.id]);
                              setMenu(null);
                            }}
                          >
                            <Trash2 size={16} />
                            Remove from library
                          </ActionMenuItem>
                        </div>
                      </ActionMenu>
                    </div>
                  )}
                </div>
                <div className="bl-details">
                  {social ? (
                    <span className="bl-social-label">
                      {social.provider} · Live post
                    </span>
                  ) : (
                    <span
                      className={"bl-availability is-" + availability}
                      title={
                        availability === "offline"
                          ? "Saved copy available on this device"
                          : availability === "article"
                            ? "Open once to download the saved copy"
                            : "Link saved; open to prepare reader mode"
                      }
                    >
                      {availability === "offline" ? (
                        <Download size={12} />
                      ) : availability === "article" ? (
                        <BookOpen size={12} />
                      ) : (
                        <LinkIcon size={12} />
                      )}
                      <span>
                        {availability === "offline"
                          ? "Offline"
                          : availability === "article"
                            ? "Saved article"
                            : "Link only"}
                      </span>
                    </span>
                  )}
                  {(noteCounts[b.id] || 0) > 0 && (
                    <button
                      className="bl-note-count"
                      aria-label={`Open ${noteCounts[b.id]} article notes for ${b.title}`}
                      onClick={() => onOpen(b.id, true)}
                    >
                      {noteCounts[b.id]}{" "}
                      {noteCounts[b.id] === 1 ? "note" : "notes"}
                    </button>
                  )}
                  {b.tags.slice(0, 3).map((t) => (
                    <button
                      className="bl-tag"
                      key={t}
                      title={"Filter by " + t}
                      onClick={() => setTag(t)}
                    >
                      #{t}
                    </button>
                  ))}
                  {b.tags.length > 3 && (
                    <span className="bl-more-tags" title={b.tags.join(", ")}>
                      +{b.tags.length - 3}
                    </span>
                  )}
                </div>
                {inBookmarkView(b, "reading", progress) && (
                  <div className="bl-progress">
                    <span aria-hidden="true">
                      <i style={{ width: Math.round(reading * 100) + "%" }} />
                    </span>
                    {progressLabel(reading, b.readingMinutes)}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!rows.length && (
        <section className="bl-empty">
          <BookOpen size={27} />
          <h2>{empty[0]}</h2>
          <p>{empty[1]}</p>
          {query || tag || filter !== "all" ? (
            <button onClick={clear}>Show all pages</button>
          ) : folderName ? (
            <button onClick={() => setFoldersOpen(true)}>Choose folder</button>
          ) : (
            <button disabled={disabled} onClick={() => setAdding(true)}>
              <Plus size={16} />
              Save your first page
            </button>
          )}
        </section>
      )}
      {adding && (
        <SavePage
          disabled={disabled || !!busy}
          error={error}
          onClose={() => setAdding(false)}
          onSave={onSave}
        />
      )}
      {remove && (
        <LibraryDialog
          title={
            remove.length === 1
              ? "Remove this bookmark?"
              : `Remove ${remove.length} bookmarks?`
          }
          onClose={() => setRemove(null)}
        >
          <p className="bl-dialog-copy">
            Remove {remove.length === 1 ? "this page" : "these pages"} from your
            library? Saved notes, highlights and their citations are kept.
          </p>
          <div className="bl-dialog-buttons">
            <button onClick={() => setRemove(null)}>Cancel</button>
            <button
              className="bl-danger"
              disabled={disabled}
              onClick={() => {
                update(
                  remove,
                  { deleted: true },
                  remove.length === 1
                    ? "Bookmark removed. Its notes are kept."
                    : `${remove.length} bookmarks removed. Their notes are kept.`,
                );
                setRemove(null);
              }}
            >
              Remove {remove.length === 1 ? "bookmark" : "bookmarks"}
            </button>
          </div>
        </LibraryDialog>
      )}
    </div>
  );
}
function LibraryDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal
        container={document.querySelector(".app") || document.body}
      >
        <Dialog.Overlay className="bl-overlay" />
        <Dialog.Content className="bl-dialog" aria-describedby={undefined}>
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label={"Close " + title}>
              <X size={19} />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function SavePage({
  disabled,
  error,
  onSave,
  onClose,
}: {
  disabled: boolean;
  error: string;
  onSave: (url: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(""),
    [saving, setSaving] = useState(false),
    alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  return (
    <LibraryDialog
      title="Save a page"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            if ((await onSave(url)) && alive.current) onClose();
          } finally {
            if (alive.current) setSaving(false);
          }
        }}
      >
        <label>
          Link or shared text
          <input
            type="text"
            inputMode="url"
            required
            autoFocus
            placeholder="https://example.com/article"
            value={url}
            disabled={saving}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        <p className="bl-dialog-copy">
          Save an article or a public X, Reddit, Instagram, Bluesky or TikTok
          post. Social posts appear as live previews; your link and notes stay
          in RemoNook.
        </p>
        {error && (
          <p className="bl-error" role="alert">
            {error}
          </p>
        )}
        <div className="bl-dialog-buttons">
          <button type="button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button className="bl-primary" disabled={disabled || saving}>
            {saving ? "Saving…" : "Save webpage"}
          </button>
        </div>
      </form>
    </LibraryDialog>
  );
}
