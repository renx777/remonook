import {BannerPicker} from './BulletBanner';
import {SharedTasks} from './SharedTasks';
import {commandKeys} from './commands.mjs';
import {CommandAccess} from './SlashMenu';
import {remember} from './dashboard-history';
import {isPinned,setPinned,createPinnedNote,reconcilePinEdit,togglePinCheck} from './pinboard.mjs';
import {ViewMemoryContext,useViewMemoryStore} from './ViewMemory';
import {useWorkspaceOverlays, WorkspaceOverlaySurface} from './WorkspaceOverlays';
import {PortabilityTools} from './HistoryPortability';
import {BackgroundReminders} from './BackgroundReminders';
import {hasPendingRepeat} from './recurring-tasks.mjs';
import {ReminderDelivery} from './ReminderDelivery';
import {addTraitsBlock,hasTraitsTag,traitsBlocks,isTraitsBlock} from './traits-block.mjs';
import {applySupertags,superRegistry,renameSupertags} from './supertags.mjs';
import {SupertagPage,useSupertagsEnabled,supertagsAvailable} from './Supertags';
import {NoteMetadataContext} from './NoteMetadataContext';
import {createProperty,renameProperty,addPropertyOption,setPropertyValues} from './note-properties.mjs';
import {instantiateNoteTemplate,saveNoteTemplate,archiveNoteTemplate,noteTemplates} from './note-templates.mjs';
import {localDate} from "./calendar-events.mjs";
import {resurfacePresentations,resurfacePresentation,widgetFocusAction} from "./widget-suite.mjs";
import {INBOX_ID} from "./quick-capture.mjs";
import {startInboxCapture} from "./inbox.mjs";
import {startTask} from "./tasks.mjs";
import {ImageTextDialog,type ImageTextSource} from './ImageTextDialog';
import {fetchDroppedImage} from './image-drop';
import {saveCardDetails} from './card-details.mjs';
import {childCollectionView,setBulletView} from './bullet-views.mjs';
import {BulletViewSwitch} from './BulletCollection';
import {IncomingAndroidShare} from './IncomingAndroidShare';
import {incomingShare} from './android-share.mjs';
import {retireDesktopOfflineShell} from './desktop';
import {restoreLocalBook,isBookPath} from './local-books';
import {AiAssistBoundary} from './AiAssistBoundary';
import {outlineUndoState} from './outline-history.mjs';
import {aiBulletTargets,aiContext,insertAi,insertBulkAnswers} from './ai-assist.mjs';
import {joinTranscript} from './dictation-text.mjs';
import {useMeaning} from './useMeaning';
import {insertPhotoResult} from './photo-notes.mjs';
import {insertMeeting} from './meeting-notes.mjs';
import {geminiKeyInUse} from './ai-provider';
import {ensureInbox} from './inbox-node.mjs';
import {MeaningSearch,RelatedNotes,DuplicateCards} from './MeaningPanels';
import type {AiAnswer,AiQuestion} from './AiBulletDialog';
import {useResearchDrafts} from './ai-drafts';
import type {ResearchDraft,AiDraft} from './data';
import {planTrashPurge} from './trash-purge';
import {cacheArticle,articleAccount} from './article-cache.mjs';
import {uploadCachedArticles} from './article-api';
import {createUiSignal} from './ui-signal';
import {KeyboardShortcuts} from './KeyboardShortcuts';
import {FsrsPreferences} from './FsrsPreferences';
/** Settings sections, grouped as shown in the section list. */
import {CommandPalette} from './CommandPalette';
import {bindWorkspaceShortcuts,modLabel,shortcutAllowed} from './workspace-shortcuts';
import {GuidedTours} from './GuidedTours';
import {VisualToolsContext,VisualToolLoader,type DiagramTarget} from './VisualTools';
import {replaceMediaFile,extensionFor} from './image-crop.mjs';
import {saveDiagram} from './visual-notes.mjs';
import {ReadingSources,ReaderBoundary,ReaderStartup} from './ReadingSources';
import {addReadingNote,captureReadingImage,readingBook,readingPosition,readingSources,validateReading} from './reading.mjs';
import {BookStorage} from './BookStorage';
import {GoogleTasksProvider,GoogleTasksConnection} from './GoogleTasks';
import {snapshotIndex,paneSnapshot} from './outline-snapshot.mjs';
import {useSidebarMotion} from './useSidebarMotion';
import {restoreDeviceState,historyAfterSync} from './cloud-model.mjs';
import {MobileEditToolbar} from './MobileEditToolbar';
import {RemoLogo} from './RemoLogo';
import {WorkspaceSwitcher} from './WorkspaceSwitcher';
import {isApp,isDesktop,isMobileApp,installDesktopLinks} from './desktop';
import {DesktopSignIn} from './DesktopSignIn';
import {DesktopUpdate} from './DesktopUpdate';
import {DesktopSettings} from './DesktopSettings';
import {AndroidUpdate} from './AndroidUpdate';
import {useBackClose} from './back-stack';
import {useStudyWidget,clearNativeStudyWidget} from './useStudyWidget';
import {StudyWidget} from './StudyWidget';
import {NativeStudyWidgetSettings} from './NativeStudyWidgetSettings';
import {MobileNav} from './MobileNav';
import {ViewStats} from './ViewStats';
import {SidebarFooter} from './SidebarFooter';
import {sidebarActionCounts} from './sidebar-counts.mjs';
import { FeatureProvider, FeatureSettings, useFeaturePreferences, visibleShortcut } from './FeatureSettings';
import {NowBar} from './NowBar';
import {About} from './About';
import {CloudSyncNow,DeviceSyncNow} from './SyncNow';
import {BreakOverlay,useDayBaseline} from './BreakOverlay';
import {FocusPill} from './FocusPill';
import {LocalSyncPairing,LocalSyncSettings} from './LocalSyncSettings';
import {QuickCapture} from './QuickCapture';
import {useDesktop} from './useDesktop';
import {useLocalSync} from './local-sync';
import {importFromFolder} from './workspace-folder';
import './workspaces.css';
import {activeLocalWorkspace,protectDeviceStorage,workspaceStorageName} from './workspaces';
import {copyTargets,copyBranch} from './workspace-copy';
import {ReleaseUpdate} from './ReleaseUpdate';
import {CloudDeviceSaveIndicator,CloudAccountStatus} from './SaveIndicator';
import {FlowNumber} from './FlowNumber';
import {useEntranceMotion} from './useEntranceMotion';
import {AuthGate,openAccountSignIn,AccountSecurity,googleSignOut,setAccountTransitionHandler,type User,authenticatedUid,ownerMethods,ownerEmail,confirmAccountOwner} from './CloudAccount';
import {useCloudSync} from './useCloudSync';
import './cloud.css';
import './youtube-client';
import './settings.css';
import {checkUploadFile,checkAttachmentBudget,checkNewAssets,attachmentBytes,MAX_ATTACHMENT_BYTES} from './upload-limits.mjs';
import {MusicProvider} from './Music';
import {GalleryContext} from './Gallery';
import {TableContext} from './NoteTable';
import {tableText} from './table.mjs';
import {SearchBox,SearchContext} from "./SearchBox";
import {useWorkspacePanes,PaneDivider,type WorkspaceTab} from "./WorkspacePanes";
import {WorkspaceTabs} from "./WorkspaceTabs";
import type {Toast} from "./UndoToast";
import {PaneSearchBar} from "./PaneSearchBar";
import {ConnectionContext,ConnectionChooser,ConnectionPanel,SystemTagToggle} from "./Connections";
import {createMirror,detachMirror,internalLink,sourceId} from "./relations.mjs";
import {OcclusionEditor} from "./OcclusionEditor";
import {ReminderTabs,ReminderEditor,useReminderClock,type ReminderTarget} from './CalendarReminders';
import {CalendarAgenda,MiniMonth} from './CalendarAgenda';
import {articleSnapshotHashes,bookmarkNote} from './bookmarks.mjs';
import {CalendarTrackers} from './CalendarTrackers';
import {CalendarBar,CalendarMonth,CalendarWeek,ThisMonthCard,setWorkdaysEnabled} from './CalendarModes';
import {useCalendarPrefs,setCalendarMode,setWeekStart} from './calendar-prefs';
import {TrackerEditor} from './TrackerEditor';
import {shiftPeriod,periodLabel} from './tracker-stats.mjs';
import {patchMindmapStyle,renameMindmapBullet} from './mindmap-style.mjs';
import {calendarEvents,eventsOnDate,validEventDate} from './calendar-events.mjs';
import {enableStudyBranch,saveStudyFolder} from './study-library.mjs';
import type {FolderDraft} from './StudyFolders';
import React, { startTransition, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Editor } from "@tiptap/core";
import { parseClipboard, type ClipboardInput } from "./clipboard";
import { SelectionFormatting } from "./SelectionFormatting";
import { textColors } from "./color-palettes";
import { prepareCoverImage, type DeckDesign } from "./deck-designs";
import { configureMcq, configureMcqBranch, bulkMcqPlan, validateReactionGif } from "./mcq.mjs";
import { NOTE_FILTERS, noteCatalog, outlineDestination, ordinaryNoteProjection, visibleNotesHomeRoots, keepEditedRoot } from "./notes-filter.mjs";
import { TagHeader } from "./TagHeader";
import { isTagQuery, sanitizeTagSettings, setTagRegistry, renameTagInNodes, renameTagSettings, resolveDateTags, hasTag, tagKey } from "./tags.mjs";
import { TagSettingsContext } from "./TagSettingsContext";
import { TagSettingsForm } from "./TagSettings";
import { AiApps } from "./AiApps";
import { marks as markRanges, encode as encodeMarks } from "./domain.mjs";
import { ProfileMenu } from "./ProfileMenu";
import { TablePicker } from "./TablePicker";
import {validateCanvases} from './json-canvas.mjs';
import { APP_ENV } from "./cloud-config";
import {PageDirectory} from "./PageDirectory";
import { useNavigationSwipe, useViewSwipe, SWIPE_VIEWS, SWIPE_LABELS, type SwipeView } from "./view-swipe";
import { MCQEditor } from "./MCQEditor";
import { BulkMCQEditor } from "./BulkMCQEditor";
import {retireLegacyFolderSync} from './retire-folder-sync.mjs';
import type { ReactionSettings } from "./QuizReactions";
import {
  bullet,
  inferDeckLayout,
  index,
  rows,
  move,
  indent,
  outdent,
  moveSibling,
  split,
  merge,
  pasteOutline,
  generatedCards,
  descendants,
  validate,
} from "./domain.mjs";
import {
  load,
  save,
  sample,
  empty,
  withNodes,
  updateBulletContent,
  getAssets,
  archive,
  parseArchive,
  download,
  recovery,
  androidBlockers,
  references,
  type Workspace,
  type Node,
  storageAccountKey,
  accountLocalKey,
  syncOperation,
} from "./data";
import { OutlineView } from "./OutlineView";
import { MediaContent } from './MediaContent';
import { CitationTools } from './CitationTools';
import {createPageHistory} from "./page-history.mjs";
import { pageFontSizes, isPage, isPageBody, makePage, pageFlashcard, pageScope, resolvePageFontSize } from './pages.mjs';
import { readPageCardSource } from './page-passages.mjs';
import './page-editor.css';
import { navigationTitle, OutlinePopover, OutlineSidebar } from "./OutlineChrome";
import { StudyDesk } from "./StudyDesk";
import { imageType, mediaLink, mediaLinks } from "./media.mjs";
import { EmojiProvider , EmojiText} from './AnimatedEmoji';
import {BulletMenuBody} from './BulletMenuBody';
import {BulletColorPicker} from './BulletColors';
import {useEmojiAssetRepair} from './useEmojiAssetRepair';
const EmojiPicker=React.lazy(()=>import('./EmojiPicker').then(module=>({default:module.EmojiPicker})));
import {WorkdayMarker,WorkMode} from './WorkMode';
import {workdaysV2} from './workdays-v2.mjs';
import {workdays,validateWorkdays} from './workdays.mjs';
import { decodeAnimation, insertEmoji } from './emoji.mjs';
import {emojiPlainText,isCatalogEmoji,catalogAssetPaths} from './emoji-kind.mjs';
import {cachedEmojiPreview} from './emoji-preview-cache.mjs';
import './emoji.css';
import {
  CalendarView,
  getLocalDateString,
  formatDatePill,
  parseLocalDate,
  ensureCalendarHierarchy, repairCalendarHierarchy,
} from "./CalendarView";
import { unsupportedFormatting, toEditor } from "./editor";
import { Icon } from "./icons";
import { RecoveryBoundary } from "./RecoveryBoundary";
import "./styles.css";
import "./outline-chrome.css";
import "./study.css";
import "./mcq.css";
import "./mobile.css";
import "./navigation-refinement.css";
import "./design-tokens.css";
import "./workspace-themes.css";
import "./appearance-options.css";
import {SettingsLayout} from "./SettingsLayout";
import { AppearanceChoice, WorkspaceAccentPicker, WorkspaceThemePicker, useSystemDark } from "./WorkspaceThemePicker";
import { readingFonts, resolveReadingFont, resolveWorkspaceAccent, resolveWorkspaceTheme, themeMode, workspaceThemes } from "./workspace-themes";
import { MovieConnections, LookupConnections, AiKeyConnections } from "./MovieConnections";
import { syncListProgress } from "./lookup-progress.mjs";
const CalendarStats=React.lazy(()=>import('./CalendarStats').then(module=>({default:module.CalendarStats})));
const showFeeds = isApp()
  ? import.meta.env?.VITE_REMO_ENV === 'staging'
  : import.meta.env?.VITE_REMO_ENV !== 'production';
const Feeds = React.lazy(()=>import('./Feeds'));
const HabitsView=React.lazy(()=>import('./HabitsView').then(module=>({default:module.HabitsView})));
const Bookmarks=React.lazy(()=>import('./Bookmarks').then(module=>({default:module.Bookmarks})));
const ReaderBookNotes = React.lazy(()=>import('./ReaderBookNotes').then(module=>({default:module.ReaderBookNotes})));
const AiBulletDialog = React.lazy(()=>import('./AiBulletDialog'));
const NO_NODES:Node[]=[];
const PhotoNotes = React.lazy(()=>import('./PhotoNotes').then(m=>({default:m.PhotoNotes})));
const MeetingNotes = React.lazy(()=>import('./MeetingNotes').then(m=>({default:m.MeetingNotes})));
const DictationPill = React.lazy(()=>import('./Dictation').then(m=>({default:m.DictationPill})));
const AiAssist = React.lazy(()=>import('./AiAssist'));
const AiDraftList = React.lazy(()=>import('./AiAssist').then(m=>({default:m.AiDraftList})));
const LibrarySearch=React.lazy(()=>import('./LibrarySearch').then(m=>({default:m.LibrarySearch})));
const BookReader = React.lazy(()=>import('./BookReader').then(module=>({default:module.BookReader})));
const Bookshelf = React.lazy(()=>import('./Bookshelf').then(module=>({default:module.Bookshelf})));
const PinboardFormatTools=React.lazy(()=>import('./Pinboard').then(m=>({default:m.PinboardFormatTools})));
const Pinboard=React.lazy(()=>import('./Pinboard').then(m=>({default:m.Pinboard})));
const Dashboard = React.lazy(()=>import('./Dashboard').then(module=>({default:module.Dashboard})));
const CanvasStudio = React.lazy(()=>import('./CanvasStudio'));
// Canvas: on in every build except production (web, desktop and Android alike), until it is released.
const canvasEnabled = APP_ENV !== 'production';
const PropertiesDialog=React.lazy(()=>import('./PkmDialogs').then(m=>({default:m.PropertiesDialog})));
const TemplatesDialog=React.lazy(()=>import('./PkmDialogs').then(m=>({default:m.TemplatesDialog})));
const SupertagConfig=React.lazy(()=>import('./SupertagConfig'));
// Connected Projects preview: staging and local builds only. Vite replaces the check at build time, so the
// import is removed from production bundles rather than only hidden (docs/orchestration/ADR-0001).
const connectedProjectsAvailable=()=>import.meta.env.VITE_REMO_ENV!=='production';
const ConnectedProjects=React.lazy(()=>import.meta.env.VITE_REMO_ENV!=='production'?import('./ConnectedProjects'):Promise.resolve({default:()=>null}));
const SaveTemplateDialog=React.lazy(()=>import('./PkmDialogs').then(m=>({default:m.SaveTemplateDialog})));
const PageEditor = React.lazy(()=>import('./PageEditor'));
const MindmapView = React.lazy(()=>import('./MindmapView').then(module=>({default:module.MindmapView})));
let recoveryDraft: () => { doc: Workspace | null; assets: Map<string, Blob> } = () => ({ doc: null, assets: new Map() });
async function downloadRecovery() {
  const draft = recoveryDraft();
  const doc = draft.doc || await load();
  if (!doc) throw new Error("No workspace is available yet. Reload to retry loading.");
  const assets = draft.doc ? draft.assets : await getAssets();
  download(await archive(doc, assets, false), "RemoNook-recovery.remo.zip");
}
function Dialog({
  title,
  onClose,
  children,
  className,
}: {
  className?: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useBackClose(true, onClose);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = document.activeElement as HTMLElement | null;
    const previous = !active || active===document.body || active.closest("[data-command-palette]") ? document.querySelector<HTMLElement>('.topbar [aria-label="Commands & notes"]') : active;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  useEntranceMotion(ref, true, { kind: className==="mobile-sidebar-dialog"?"drawer":"dialog", active:className!=="shortcuts-dialog" });
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={className}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const CalendarTasks=React.lazy(()=>import('./CalendarTasks').then(m=>({default:m.CalendarTasks})));
const TasksView=React.lazy(()=>import('./TasksView').then(m=>({default:m.TasksView})));
const InboxView=React.lazy(()=>import('./InboxView').then(m=>({default:m.InboxView})));
const DiagramEditor=React.lazy(()=>import('./DiagramEditor').then(m=>({default:m.DiagramEditor})));
const DrawingEditor=React.lazy(()=>import('./DrawingEditor').then(m=>({default:m.DrawingEditor})));
export function App({cloudUser=null}: {cloudUser?:User|null} = {}) {
  const viewMemory=useViewMemoryStore(storageAccountKey());
  const pinboardScope=useRef<string|null>(null);
  const pinUploadAttempts=useRef(new Map<string,{files:File[];media:any[]}>());
  const breadcrumbs = useRef<HTMLDivElement>(null);
  const systemDark = useSystemDark();
  const {store: overlayStore, dialog, setDialog, setSettingsPanel, setSettingsList, setViewMenu} = useWorkspaceOverlays();
  const research=useResearchDrafts(storageAccountKey());
  const [researchTarget,setResearchTarget]=useState<string|null>(null);
  const researchBusy=useRef(false),researchOrigin=useRef<HTMLElement|null>(null);
  const [librarySearch,setLibrarySearch]=useState(false);
  const [readerTarget,setReaderTarget]=useState<{hash:string;unit?:number;id?:string;dailyOnly?:boolean}|null>(null);
  const readerOrigin=useRef<HTMLElement|null>(null);
  const closeReader=React.useCallback(()=>{if(viewTimer.current)publishView(true);setReaderTarget(null);requestAnimationFrame(()=>{const element=readerOrigin.current?.isConnected?readerOrigin.current:document.querySelector<HTMLElement>('.topbar button');element?.focus();});},[]);
  const readerOpenHandler=useRef<(hash:string,unit?:number,id?:string,options?:{dailyOnly?:boolean})=>void>(()=>{});
  const openReader=React.useCallback((hash:string,unit?:number,id?:string,options?:{dailyOnly?:boolean})=>readerOpenHandler.current(hash,unit,id,options),[]);
  const featureSettings = useFeaturePreferences();
  const features = featureSettings.preferences;
  const showShortcut = visibleShortcut(features);
  const libraryShortcuts = [
    ["pages", "Pages", "page"],
    ["bookshelf", "Bookshelf", "bookshelf"],
    ["bookmarks", "Bookmarks", "bookmarks"],
    ...(showFeeds ? [["feeds", "Feeds", "feeds"]] : []),
    ["mindmap", "Mindmaps", "mindmap"],
    ...(canvasEnabled ? [["canvas", "Canvas", "canvas"]] : []),
  ].filter(showShortcut);
  const views=useWorkspacePanes();
  const {scope,setScope,search,setSearch}=views;
  // Ctrl/Cmd-click or middle-click in the sidebar opens a note in a new background tab (docs/TABS.md).
  const newTabClick=useRef(0),[tabNotice,setTabNotice]=useState<Toast>(null);
  const [occlusionImage,setOcclusionImage]=useState<string|null>(null);
  const [diagramTarget,setDiagramTarget]=useState<DiagramTarget|null>(null),[drawingTarget,setDrawingTarget]=useState<{id:string;mediaId?:string;account:string}|null>(null);
  useEffect(()=>{setDiagramTarget(null);setDrawingTarget(null);},[cloudUser?.uid]);
  const [doc, setDoc] = useState<Workspace | null>(null),
    docRef = useRef<Workspace | null>(null),
    persisted = useRef<Workspace | null>(null),
    [assets, setAssets] = useState(new Map<string, Blob>()),
    assetsRef = useRef(new Map<string, Blob>()),
    pendingAssets = useRef(new Map<string, Blob>()),
    imageInput = useRef<HTMLInputElement>(null),
    bannerTarget = useRef<string | null>(null),
    colorTarget = useRef<string | null>(null),
    mediaTarget = useRef<string | null>(null),
    emojiTarget = useRef<{ id: string; start: number; end: number } | null>(null),
    emojiDownload = useRef<AbortController | null>(null),
    [embedValue, setEmbedValue] = useState(""),
    [editing, setEditingState] = useState<string | null>(null),
    [caret, setCaret] = useState<number | null>(null),
    [tab, setTab] = useState("notes"),
    [feedTarget,setFeedTarget]=useState<'queue'|'activity'|undefined>(),
    [bookmarkTarget,setBookmarkTarget]=useState<{id:string;highlight?:string;snapshotHash?:string;quote?:string}|null>(null),
    [mindmapTarget,setMindmapTarget]=useState<string|null>(null),
    [calendarDate, setCalendarDate] = useState(() => {const date=new URLSearchParams(window.location.search).get('reminderDate');return validEventDate(date)?date!:getLocalDateString();}),
    [connectionTarget,setConnectionTarget]=useState<{mode:string;id:string;start:number;end:number}|null>(null),
    [nodeDate,setNodeDate]=useState<{id:string;date:string}|null>(null),
    [reminderEditor,setReminderEditor]=useState<ReminderTarget|null>(null),
    [workdaysOpen,setWorkdaysOpen]=useState(false),
    [workdaysTab,setWorkdaysTab]=useState<string|undefined>(undefined),
    [trackerSettings,setTrackerSettings]=useState(false),
    [trackerEditor,setTrackerEditor]=useState<{id?:string}|null>(null),
    [remindersVisible,setRemindersVisible]=useState(true),
    [deviceStatus] = useState(()=>createUiSignal("Loading")),
    [error, setError] = useState<string | null>(null),
    [fatal, setFatal] = useState(false),
    failed = useRef(false),
    cloudApplying = useRef(false),
    [mcqEditing, setMcqEditing] = useState<string | null>(null),
    [bulkMcqEditing, setBulkMcqEditing] = useState<string | null>(null),
    [pkm,setPkm]=useState<{kind:'properties'|'templates'|'save-template';id:string|null;account:string}|null>(null),
    [menu, setMenu] = useState<string | null>(null),
    menuAnchor = useRef<HTMLElement | null>(null),
    menuSelection = useRef<string[]>([]),
    viewAnchor = useRef<HTMLElement | null>(null),
    [restore, setRestore] = useState<Awaited<
      ReturnType<typeof parseArchive>
    > | null>(null),
    [notice, setNotice] = useState<string | null>(null),
    [sidebarOpen, setSidebarOpen] = useState(() => {
      try {
        const saved = localStorage.getItem("remo_sidebar_open");
        if (saved !== null) return saved === "true";
      } catch {}
      return true;
    }),
    [working, setWorking] = useState(false),
    [historyTick, setHistoryTick] = useState(0),
    history = useRef<{ undo: Workspace[]; redo: Workspace[] }>({
      undo: [],
      redo: [],
    }),
    [pageHistory] = useState(createPageHistory),
    lastText = useRef({ id: "", at: 0 }),
    editor = useRef<Editor | null>(null),
    [activeEditor, setActiveEditor] = useState<Editor | null>(null),
    input = useRef<HTMLInputElement>(null),
    chain = useRef(Promise.resolve()),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    dirty = useRef(false);
  const setStatus=deviceStatus.set;
  const viewTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const cancelView=()=>{if(viewTimer.current)clearTimeout(viewTimer.current);viewTimer.current=null;};
  const publishView=(immediate=false)=>{cancelView();if(!docRef.current)return;const publish=()=>{setDoc(docRef.current);setHistoryTick(t=>t+1);};if(immediate)publish();else startTransition(publish);};
  const traitsTagSeen=useRef(new Set<string>());// bullets whose typed text contained #traits (text may not be saved yet)
  const setEditing=(value:string|null)=>{if(viewTimer.current)publishView(true);
    // Leaving a bullet that now contains #traits turns the tag into a Traits block under it.
    // Doing it on leave (not while typing) keeps the cursor still and avoids acting on synced text.
    const prev=editingRef.current;if(prev&&prev!==value)setTimeout(()=>{if(!traitsTagSeen.current.has(prev)&&!hasTraitsTag(docRef.current?.tables.bullets.find(x=>x.id===prev)))return;traitsTagSeen.current.delete(prev);let row='',blank='';void saveTraits(d=>{const cur=d.tables.bullets.find(x=>x.id===prev);if(!hasTraitsTag(cur))return d;const r=addTraitsBlock(d,prev);row=r.row||'';if(!r.block)return r.doc;
      // Pressing Enter after "#traits" made an empty bullet below; type the first property instead.
      const next=editingRef.current?r.doc.tables.bullets.find((x:any)=>x.id===editingRef.current):null;
      if(next&&!next.text&&next.parentId===cur!.parentId&&next.position>cur!.position&&!r.doc.tables.bullets.some((x:any)=>x.parentId===next.id)){blank=next.id;return withNodes(r.doc,r.doc.tables.bullets.filter((x:any)=>x.id!==blank) as Node[]);}
      return r.doc;}).then(()=>{if(blank&&row&&editingRef.current===blank)focus(row);}).catch(()=>{});},0);
    setEditingState(value);};
  // Phones: the back button finishes editing (and so brings back the bottom navigation).
  useBackClose(!!editing, () => setEditing(null));
  useDayBaseline(doc, storageAccountKey());
  // Sidebar counts that ask for action: reminders due and study cards due. Recomputed when
  // reminders or cards change and every few minutes, not on every keystroke.
  const [countTick,setCountTick]=useState(0);useEffect(()=>{const t=setInterval(()=>setCountTick(v=>v+1),5*60000);return()=>clearInterval(t);},[]);
  const sidebarCounts=React.useMemo(()=>doc?sidebarActionCounts(doc):{reminders:0,cards:0},[doc?.web.calendarEvents,doc?.tables.cards,doc?.tables.decks,countTick,!!doc]);
  const queueView=()=>{cancelView();viewTimer.current=setTimeout(()=>publishView(),220);};
  useEffect(()=>()=>{if(viewTimer.current)clearTimeout(viewTimer.current);},[]);
  // Keep the active mobile destination visible by scrolling only the bottom bar, never the page.
  useEffect(()=>{
    const nav=document.querySelector<HTMLElement>('.mobile-nav');
    const active=nav?.querySelector<HTMLElement>('.nav-active');
    if(!nav||!active||nav.scrollWidth<=nav.clientWidth)return;
    const left=active.offsetLeft,right=left+active.offsetWidth;
    if(left>=nav.scrollLeft&&right<=nav.scrollLeft+nav.clientWidth)return;
    nav.scrollTo({left:left<nav.scrollLeft?left:right-nav.clientWidth,behavior:'smooth'});
  },[tab]);
  // While an article is open the sidebar steps aside without changing the saved preference.
  const [readerFocus,setReaderFocus]=useState(false),sidebarShown=sidebarOpen&&!(readerFocus&&tab==="bookmarks");
  const sidebarMotion=useSidebarMotion(sidebarShown);
  recoveryDraft = () => ({ doc: docRef.current, assets });
  useEffect(() => {
    (async () => {
      try {
        // Desktop: a folder workspace opens the folder's version when it was changed elsewhere.
        const folderWorkspace = activeLocalWorkspace();
        if (isDesktop() && folderWorkspace?.folder) {
          try { await importFromFolder(folderWorkspace, workspaceStorageName(folderWorkspace)); }
          catch (e) { setError(`Could not read the folder “${folderWorkspace.folder}”: ${e instanceof Error ? e.message : String(e)} This workspace opens from the app's own copy.`); }
        }
        const [stored, a] = await Promise.all([load(), getAssets()]);
        let initial = stored;
        // Signed-in accounts and device-only workspaces start empty; the guest workspace gets the sample notes.
        if (!initial) initial = await save(null, cloudUser || activeLocalWorkspace() ? empty() : sample(), "initialize");
        if (activeLocalWorkspace()) void protectDeviceStorage();
        if (initial.web.studyVersion !== 2) {
          const upgraded = withNodes(initial, initial.tables.bullets as Node[]);
          initial = await save(initial, { ...upgraded, web: { ...upgraded.web, studyVersion: 2 } }, "study upgrade");
        }
        // Older daily pages may still live at the outline root. Preserve their
        // identities and content while attaching them to the Calendar tree.
        const originalCalendarNodes = initial.tables.bullets as Node[];
        const calendarNodes = repairCalendarHierarchy(originalCalendarNodes);
        if (calendarNodes.length !== originalCalendarNodes.length || calendarNodes.some((n, i) => n !== originalCalendarNodes[i])) {
          initial = await save(initial, withNodes(initial, calendarNodes), "calendar hierarchy upgrade");
        }
        persisted.current = initial;
        docRef.current = initial;
        setDoc(initial);
        setAssets(a);
        assetsRef.current = a;
        setStatus("Saved on this device");
      } catch (e) {
        failed.current = true;
        setFatal(true);
        setError("Could not open local storage. " + String(e));
        setStatus("Storage unavailable");
      }
    })();
  }, []);
  const showError = (e: unknown) =>
    setError(e instanceof Error ? e.message : String(e));
  const [mobileSidebar,setMobileSidebar]=useState(false);
  const [pagesOpen,setPagesOpen]=useState(false);
  useNavigationSwipe(mobileSidebar,show=>{
    if(show)setEditing(null);
    setMobileSidebar(show);
  });
  useEffect(()=>{const media=window.matchMedia("(max-width:760px)");const changed=()=>{if(!media.matches)setMobileSidebar(false);};media.addEventListener?.("change",changed);return()=>media.removeEventListener?.("change",changed);},[]);
  const toggleOutlineView=async()=>{await flush();if(failed.current)return;setEditing(null);setSearch('');if(!viewOutlines[tab])setOutlineScopes(value=>({...value,[tab]:null}));setViewOutlines(value=>({...value,[tab]:!value[tab]}));};
  const toggleSidebar = () => {
    sidebarMotion.capture();
    if (readerFocus && tab === "bookmarks" && sidebarOpen) {
      setReaderFocus(false);
      return;
    }
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("remo_sidebar_open", String(next));
      } catch {}
      return next;
    });
  };
  const flush = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current || !docRef.current || failed.current)
      return chain.current;
    const target = docRef.current;
    const assetChanges = new Map(pendingAssets.current);
    dirty.current = false;
    setStatus("Saving…");
    chain.current = chain.current.then(async () => {
      if (failed.current) return;
      try {
        const next = await save(persisted.current, target, "edit", assetChanges.size ? assetChanges : undefined);
        for (const [path, blob] of assetChanges)
          if (pendingAssets.current.get(path) === blob) pendingAssets.current.delete(path);
        persisted.current = next;
        if (docRef.current === target) {
          docRef.current = next;
          if(!viewTimer.current)setDoc(next);
        }
        if (!dirty.current && docRef.current === next)
          setStatus("Saved on this device");
      } catch (e) {
        failed.current = true;
        dirty.current = true;
        setStatus("Changes not saved");
        showError(e);
      }
    });
    return chain.current;
  };
  // How sync (cloud, or local sync between devices) reads and updates the open workspace.
  const syncHost = {onNotice:setNotice,revision:doc?.revision,ready:!!doc&&!failed.current,
    get:()=>({doc:docRef.current,assets:assetsRef.current}),flush,
    canApply:()=>!dirty.current&&!activeEditor?.view.composing&&!document.querySelector('[data-composing="true"],[data-article-note]:focus,[data-article-editing="true"],.calendar-draft:focus,.mind-input:focus')&&!working&&!failed.current&&!cloudApplying.current,
    selection:()=>editing&&activeEditor?.isFocused?{id:editing,anchor:Math.max(0,activeEditor.state.selection.anchor-1),head:Math.max(0,activeEditor.state.selection.head-1)}:null,
    apply:async(remote:Workspace,remoteAssets:Map<string,Blob>,sync?:{state?:string;selection?:any})=>{
      if(dirty.current||activeEditor?.view.composing||document.querySelector('[data-composing="true"],[data-article-note]:focus,[data-article-editing="true"],.calendar-draft:focus,.mind-input:focus')||working||failed.current||cloudApplying.current)throw Object.assign(Error('Waiting for this edit to save.'),{deferred:true});
      validate(remote.tables.bullets);validateWorkdays(remote.web.workdays);
      const previous=docRef.current!;
      const incoming={...restoreDeviceState(remote,previous),revision:previous.revision+1} as Workspace;
      // Publish the incoming view synchronously so typing during the IndexedDB
      // transaction builds on it. Later edits queue behind the durable adoption.
      cloudApplying.current=true;
      docRef.current=incoming;assetsRef.current=remoteAssets;pendingAssets.current.clear();history.current=historyAfterSync(history.current,previous,incoming);
      if(editing&&activeEditor&&!activeEditor.isDestroyed){
        const node=incoming.tables.bullets.find(n=>n.id===editing);
        if(node){activeEditor.chain().setContent(toEditor(node as Node),{emitUpdate:false}).setMeta('addToHistory',false).run();
          const sel=sync?.selection;if(sel?.id===editing)activeEditor.commands.setTextSelection({from:Math.min(sel.anchor+1,activeEditor.state.doc.content.size-1),to:Math.min(sel.head+1,activeEditor.state.doc.content.size-1)});
        }else{activeEditor.commands.blur();setEditing(null);}
      }
      setDoc(incoming);setAssets(remoteAssets);
      const applying=chain.current.then(async()=>{
        const next=await save(persisted.current,incoming,'cloud download',remoteAssets,true,[],sync?.state);
        persisted.current=next;
        if(docRef.current===incoming){docRef.current=next;setDoc(next);if(!dirty.current)setStatus('Saved on this device');}
      });
      chain.current=applying.catch(e=>{failed.current=true;dirty.current=true;setStatus('Changes not saved');showError(e);});
      try{await applying;}finally{cloudApplying.current=false;}
    }
  };
  const cloud = useCloudSync({...syncHost,user:cloudUser});
  useLocalSync({...syncHost, saveSignal:deviceStatus, attach: files => {
    const next = new Map(assetsRef.current);
    for (const [path, blob] of files) if (!next.has(path)) next.set(path, blob);
    assetsRef.current = next;
    setAssets(next);
  }});
  useEffect(()=>{const open=(e:Event)=>{const panel=(e as CustomEvent).detail;if(typeof panel==='string')setSettingsPanel(panel);setSettingsList(false);setDialog('settings');};window.addEventListener('remo-open-settings',open);return()=>window.removeEventListener('remo-open-settings',open);},[]);
  useEffect(()=>setAccountTransitionHandler(async()=>{await clearNativeStudyWidget();await flush();if(failed.current)throw Error('Export your unsaved changes before reloading to change accounts.');}));
  const accountAction = async(signOut=false)=>{try{await flush();if(failed.current)throw Error('Save or export your changes before changing accounts.');if(signOut)await googleSignOut();else await openAccountSignIn();}catch(e){showError(e);}};
  const commit = (next: Workspace, group?: string, record = true, immediate = true) => {
    if (failed.current) {
      setError(
        "Saving has stopped. Retry saving or export your unsaved work first.",
      );
      return;
    }
    const current = docRef.current!;
    // Ticking an episode or track keeps its note's Watched/Listened Trait in step, in the same undo step.
    next = syncListProgress(current, next);
    if (record) {
      const now = Date.now();
      if (
        !group ||
        lastText.current.id !== group ||
        now - lastText.current.at > 700
      ) {
        history.current.undo.push(current);
        const cap = Math.max(
          1,
          Math.min(
            30,
            Math.floor(100000 / Math.max(1, current.tables.bullets.length)),
          ),
        );
        while (history.current.undo.length > cap) history.current.undo.shift();
      }
      history.current.redo = [];
      lastText.current = { id: group || "", at: now };
      if(immediate)setHistoryTick((x) => x + 1);
    }
    docRef.current = next;
    if(immediate){cancelView();setDoc(next);}else queueView();
    dirty.current = true;
    setStatus("Saving…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 180);
  };
  useEffect(()=>{
    if(!doc?.columns.bullets.includes('taskRepeat')||!hasPendingRepeat(doc))return;
    const account=storageAccountKey(),timer=setInterval(()=>{
      const current=docRef.current;if(account!==storageAccountKey()||!current||failed.current||dirty.current||working||cloudApplying.current||activeEditor?.view.composing)return;
      if(hasPendingRepeat(current)){try{commit(withNodes(current,current.tables.bullets as Node[]),undefined,false);}catch(e){showError(e);}}
    },500);return()=>clearInterval(timer);
  },[doc?.tables.bullets,doc?.web.taskRepeatReceipts,working]);
  const nativeWidget=useStudyWidget({resurfaceCards:current=>meaningRef.current?.enabled?resurfacePresentations(current,(id:string)=>meaningRef.current.related(id)):[],resurface:current=>meaningRef.current?.enabled?resurfacePresentation(current,(id:string)=>meaningRef.current.related(id)):null,ready:!!doc&&!failed.current,revision:doc?.revision,getDoc:()=>docRef.current,canApply:()=>!dirty.current&&!failed.current&&!working&&!cloudApplying.current&&!activeEditor?.view.composing,apply:async next=>{if(failed.current)throw Error('Saving needs attention.');commit(next,undefined,false);await flush();if(failed.current)throw Error('Widget review could not be saved.');},onNotice:setNotice});
  useDesktop({ready:!!doc&&!failed.current,getDoc:()=>docRef.current,commit:next=>commit(next),flush,onError:message=>setError(message||null),onNotice:setNotice,
    // Images from local AI apps (add_image): same size and storage checks as a pasted image.
    addAsset:(path,blob)=>{const nextAssets=new Map(assetsRef.current).set(path,blob);checkUploadFile(new File([blob],path,{type:blob.type}));checkAttachmentBudget(nextAssets);pendingAssets.current.set(path,blob);assetsRef.current=nextAssets;setAssets(nextAssets);}});
  useEmojiAssetRepair({emojis:doc?.tables.emojis||[],assets,ready:!!doc&&!failed.current,store:async(item,recovered)=>{
    const current=docRef.current;
    if(!current||failed.current||!current.tables.emojis.some(e=>e.token===item.token))return;
    const nextAssets=new Map(assetsRef.current),added=new Map<string,Blob>();
    for(const [path,blob]of recovered)if(!nextAssets.has(path)){nextAssets.set(path,blob);added.set(path,blob);}
    if(!added.size)return;
    try{checkAttachmentBudget(nextAssets);}catch(e){showError(e);throw e;}
    for(const [path,blob]of added)pendingAssets.current.set(path,blob);
    assetsRef.current=nextAssets;setAssets(nextAssets);
    // Save recovered files through the ordinary durable outbox, without editing
    // note text or creating an outline undo step.
    commit({...current},undefined,false);await flush();
  }});
  const mutate = (fn: (nodes: Node[]) => Node[], group?: string) => {
    try {
      const current = docRef.current!;
      const changed=fn(current.tables.bullets as Node[]);
      let next=current;
      if(current.web.studyExcludedCards?.length){const prior=new Map(current.tables.bullets.map(n=>[n.id,n.kind]));for(const node of changed)if(node.kind==='QUESTION'&&prior.get(node.id)!=='QUESTION')next=enableStudyBranch(next,node.id);}
      commit(withNodes(next, changed), group);
      return true;
    } catch (e) {
      showError(e);
      return false;
    }
  };
  const changeBulletContent=(id:string,value:{text:string;formatting:string},immediate=true)=>{
    try{const current=docRef.current!,next=reconcilePinEdit(current,updateBulletContent(current,id,value),id);if(next!==current)commit(next,id,true,immediate);}catch(e){showError(e);}
  };
  // Publish to the authoritative model immediately; only passive React views wait
  // for a typing pause. Saving and structural commands always read docRef.
  const changeEditorContent=(id:string,value:{text:string;formatting:string})=>changeBulletContent(id,value,false);
  const [emptyTrashIds,setEmptyTrashIds]=React.useState<string[]>([]);
  const calendarToday=useReminderClock();
  const calendarPrefs=useCalendarPrefs(),calendarMode=calendarPrefs.mode,calendarWeekStart=calendarPrefs.weekStart;
  // Rendered during the page's return, after every value it uses is defined.
  const calendarPick=(date:string)=>{setCalendarDate(date);setEditing(null);};
  const calendarBar=(extra:{title?:React.ReactNode;onPrev?:()=>void;onNext?:()=>void;prevLabel?:string;nextLabel?:string}={})=><CalendarBar mode={calendarMode} onMode={setCalendarMode} onToday={()=>calendarPick(calendarToday)} weekStart={calendarWeekStart} onWeekStart={setWeekStart} workdays={!!calendarWorkdays.enabled} onWorkdays={on=>{if(!disabled)commit(setWorkdaysEnabled(on)(docRef.current!));}} onTrackers={()=>setTrackerSettings(true)} disabled={disabled} {...extra}/>;
  const [viewOutlines,setViewOutlines]=useState<Record<string,boolean>>({});
  const [outlineScopes,setOutlineScopes]=useState<Record<string,string|null>>({});
  const dedicatedKind=({study:'study',calendar:'calendar',mindmap:'mindmaps',bookmarks:'bookmarks',bookshelf:'docs'} as Record<string,string>)[tab];
  const dedicatedOutline=!!dedicatedKind&&!!viewOutlines[tab];
  const notesFilter=tab==='notes'?'notes':dedicatedKind||'notes';
  const outlinePanes=tab==='notes'?views.panes:[{...views.active,scope:outlineScopes[tab]||null}];
  const [tablePicker,setTablePicker]=useState<string|null>(null);
  const [tagEditor,setTagEditor]=useState<string|null>(null);
  const superEnabled=useSupertagsEnabled();
  const [superEditor,setSuperEditor]=useState<{id?:string;key?:string;source?:string}|null>(null);
  useEffect(()=>{setSuperEditor(null);},[storageAccountKey()]);
  const tagSettings=React.useMemo(()=>sanitizeTagSettings(doc?.web?.tags),[doc?.web?.tags]);
  setTagRegistry(tagSettings);
  const saveTagSetting=(key:string,patch:Record<string,any>)=>{
    const current=docRef.current!,all={...(current.web.tags&&typeof current.web.tags==='object'?current.web.tags:{})},merged:Record<string,any>={...(all[key]||{}),...patch};
    for(const k of Object.keys(merged))if(merged[k]===null||merged[k]===undefined||merged[k]==='')delete merged[k];
    if(Object.keys(merged).length)all[key]=merged;else delete all[key];
    commit({...current,web:{...current.web,tags:all}});
  };
  /** Renames, merges or (to=null) removes a tag in every bullet, carrying its settings, as one undo step. */
  const renameTag=(from:string,to:string|null)=>{
    try{
      const current=docRef.current!,result=renameTagInNodes(current.tables.bullets,from,to,markRanges,encodeMarks),tags=renameTagSettings(current.web.tags||{},from,to);
      const renamed=renameSupertags({...current,web:{...current.web,tags}},tagKey(from),to);
      commit(withNodes(renamed,result.nodes));
      const active=isTagQuery(search)?tagKey(search.trim()):null,f=tagKey(from);
      if(active&&(active===f||active.startsWith(f+'/')))setSearch(to===null?'':'#'+to.replace(/^#/,'')+active.slice(f.length));
      setNotice(to===null?`Removed #${f} from ${result.changed} bullet${result.changed===1?'':'s'}.`:`Updated ${result.changed} bullet${result.changed===1?'':'s'} to #${to.replace(/^#/,'')}.`);
    }catch(e){showError(e);}
  };
  // When a bullet stops being edited: #today/#tomorrow become its date, #review makes it a flashcard.
  const lastEdited=useRef<string|null>(null);
  useEffect(()=>{
    const previous=lastEdited.current;lastEdited.current=editing;
    if(!previous||previous===editing||!docRef.current)return;
    const n=(docRef.current.tables.bullets as Node[]).find(x=>x.id===previous);
    if(!n||n.codeLanguage||n.mirrorSourceId||!n.text.includes('#'))return;
    if(superEnabled)void saveTraits(d=>{const next=applySupertags(d,[previous]);return next===d?d:withNodes(next,next.tables.bullets);}).catch(showError);
    const dated=resolveDateTags(n,getLocalDateString(),markRanges,encodeMarks),review=n.kind==='NOTE'&&hasTag(dated?.text??n.text,'review');
    if(!dated&&!review)return;
    mutate(ns=>ns.map(x=>x.id===previous?{...x,...(dated||{}),...(review?{kind:'QUESTION'}:{})}:x));
    if(dated)setNotice(`Dated ${dated.dueDate}.`);else setNotice('Added to Study Desk as a flashcard (#review).');
  },[editing]);
  const insertTable=(id:string,grid:string[][])=>{
    const text=tableText(grid,{header:true});
    mutate(ns=>{const n=ns.find(n=>n.id===id);if(!n)return ns;return n.text.trim()?[...ns.map(x=>x.id===id?{...x,collapsed:false}:x),bullet(crypto.randomUUID(),{parentId:id,position:ns.filter(x=>x.parentId===id).length,text})]:ns.map(x=>x.id===id?{...x,text,formatting:'',codeLanguage:'',blockStyle:'paragraph'}:x);});
    setTablePicker(null);
  };
  const [viewHint,setViewHint]=useState<{view:SwipeView;at:number}|null>(null);
  useEffect(()=>{if(!viewHint)return;const t=setTimeout(()=>setViewHint(null),1400);return()=>clearTimeout(t);},[viewHint?.at]);
  const swipeTo=async(view:SwipeView)=>{
    try{await flush();if(failed.current)throw Error('Saving needs attention before changing views.');}catch(e){showError(e);return;}
    setEditing(null);setSearch('');if(view==='mindmap')setMindmapTarget(null);setTab(view);setViewHint({view,at:Date.now()});
  };
  useViewSwipe(tab,()=>tab==='notes'||tab==='study'||(tab==='mindmap'&&!!document.querySelector('.mindmap-library'))||(tab==='bookmarks'&&!!document.querySelector('.bookmark-library'))||(tab==='bookshelf'&&!document.querySelector('.book-reader')),view=>void swipeTo(view));
  useEffect(() => {
    const el = breadcrumbs.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [scope, tab, calendarDate, outlineScopes]);
  const readNotesCatalog=React.useMemo(()=>{let cached:ReturnType<typeof noteCatalog>|null=null;return()=>cached??=noteCatalog(doc!);},[doc?.tables.bullets,doc?.tables.decks,doc?.web.mcqs,doc?.web.bookmarkNoteRoots,doc?.web.readingNoteRoots]);
  const notesCatalog=doc&&(tab==='notes'||dedicatedOutline)?readNotesCatalog():null;
  const ordinaryProjection=React.useMemo(()=>notesCatalog?ordinaryNoteProjection(notesCatalog,editing):null,[notesCatalog,editing]);
  const notesFilterCounts=React.useMemo(()=>notesCatalog?.counts(views.active.global&&views.active.search?null:views.active.scope)||{},[notesCatalog,views.active.scope,views.active.global,views.active.search]) as Record<string,number>;
  const notesFilterRoots=React.useMemo(()=>notesCatalog?Object.fromEntries(outlinePanes.map(pane=>{
    if((pane.global&&pane.search)||(tab==='notes'&&pane.search.trim())||pane.scope)return [pane.id,notesCatalog.roots('all',pane.global&&pane.search?null:pane.scope)||[]];
    if(tab==='notes')return [pane.id,visibleNotesHomeRoots(doc,notesCatalog.idx,ordinaryProjection?.roots||[],editing)];
    // A bullet being edited stays in place even if it stops belonging to this view (outdented
    // out of a mindmap, no longer a flashcard...) until editing ends; then the Moved notice says where.
    const list=(notesFilter==='study'?notesCatalog.roots('study',pane.scope):notesCatalog.roots(notesFilter,pane.scope))||[];
    return [pane.id,keepEditedRoot(notesCatalog.idx,list,editing)];
  })):null,[notesCatalog,ordinaryProjection,notesFilter,views.panes,tab,outlineScopes,search,editing,doc?.tables.media,doc?.web.starredNodes,doc?.web.canvases]) as Record<string,string[]>|null;
  // Leaving a bullet that now belongs to another view: say where it went, with a way to follow it.
  const [moved,setMoved]=useState<{id:string;to:string;text:string}|null>(null);
  const lastEdit=React.useRef<{id:string;tab:string;where:string}|null>(null);
  React.useEffect(()=>{
    const prev=lastEdit.current,current=docRef.current;
    // Leaving a bullet: drop a trailing blank line (with any autospace) that an Android keyboard's
    // Enter left behind, so it can't show as a gap anywhere.
    if(prev&&prev.id!==editing&&current&&!disabled){
      const row=current.tables.bullets.find(x=>x.id===prev.id) as Node|undefined;
      const tail=row&&!row.codeLanguage&&!/^(?:```|\$\$)/.test(row.text)&&row.text.trim()?row.text.match(/[\s\u200b]*\n[\s\u200b]*$/):null;
      if(row&&tail)changeBulletContent(row.id,{text:row.text.slice(0,row.text.length-tail[0].length),formatting:row.formatting||''},false);
    }
    if(prev&&prev.id!==editing&&current){
      const n=current.tables.bullets.find(x=>x.id===prev.id),to=n?outlineDestination(current,prev.id):null;
      const viewKind=prev.tab==='notes'?'notes':prev.tab;
      if(prev.tab&&n&&to&&to!==prev.where&&to!==viewKind&&!(prev.tab==='notes'?scope:outlineScopes[prev.tab]))setMoved({id:n.id,to,text:String(n.text||'').replace(/<[^>]*>/g,'').trim()||'Bullet'});
    }
    lastEdit.current=editing&&current?{id:editing,tab:tab==='notes'||dedicatedOutline?tab:'',where:outlineDestination(current,editing)}:null;
  },[editing]);
  React.useEffect(()=>{if(!moved)return;const t=setTimeout(()=>setMoved(null),7000);return()=>clearTimeout(t);},[moved]);
  const calendarWorkdays=React.useMemo(()=>workdaysV2(doc||{web:{}}),[doc?.web.workdays]);
  const readCurrentNode=(id:string)=>docRef.current?.tables.bullets.find(n=>n.id===id) as Node|undefined;
  const editPageText=(pageId:string,id:string,text:string,record=true)=>{
    const current=docRef.current;
    if(!current||failed.current)return;
    const original=readCurrentNode(id);
    if(!original||original.text===text)return;
    const changed=updateBulletContent(current,id,{text,formatting:''});
    const next=id===pageId?reconcilePinEdit(current,changed,id):changed;
    if(record)pageHistory.record(pageId,id,original.text,text);
    commit(next,record?id:undefined,true,id===pageId||!record);
  };
  const undoPage=(pageId:string,redo=false)=>{
    if(working||failed.current)return;
    try{
      const ok=pageHistory.step(pageId,redo,readCurrentNode,(id:string,text:string)=>editPageText(pageId,id,text,false));
      if(ok===false){setHistoryTick(x=>x+1);setNotice('This page changed elsewhere. Its earlier undo history was cleared.');}
    }catch(error){showError(error);}
  };
  const undo = (redo = false) => {
    if(tab==='notes'&&!views.active.search&&docRef.current){
      const index=snapshotIndex(docRef.current.tables.bullets as Node[]);
      const active=index.byId.get(pageScope(index,views.active.scope));
      if(isPage(active))return undoPage(active.id,redo);
    }
    const h = history.current,
      from = redo ? h.redo : h.undo,
      to = redo ? h.undo : h.redo,
      next = from.pop();
    if (!next) return;
    to.push(docRef.current!);
    lastText.current = { id: "", at: 0 };
    const current = docRef.current!;
    // Outline undo must not roll back reviews completed after that outline edit.
    commit(withNodes(outlineUndoState(current,next),next.tables.bullets as Node[]),undefined,false);
    setHistoryTick((x) => x + 1);
    if (editing && !next.tables.bullets.some(n => n.id === editing)) {
      const target = next.tables.bullets.at(-1);
      setEditing(target?.id || null);
      setCaret(target?.text.length ?? null);
    }
    setNotice(redo ? "Change restored" : "Change undone");
  };
  const focus = (id: string, pos: number | null = null) => {
    setEditing(id);
    setCaret(pos);
  };
  const openPane=(id:string|null=scope)=>{if(!docRef.current)return;const nodes=docRef.current.tables.bullets as Node[];views.add(pageScope(snapshotIndex(nodes),id),nodes);setTab('notes');setEditing(null);setMenu(null);};
  useEffect(()=>{
    (window as any).remoOpenWidgetStudy=(link:string)=>{
      if(!docRef.current||failed.current)return false;
      try{
        const url=new URL(link);
        if(url.protocol!=='remonook:'||url.hostname!=='study')return true;
        if(url.searchParams.get('scope')&&url.searchParams.get('scope')!==storageAccountKey()){setNotice('Open the original workspace to study this widget’s cards.');return true;}
        const card=url.searchParams.get('card');
        const deck=url.searchParams.get('deck');
        if(card&&!docRef.current.tables.cards.some(c=>c.id===card)) {setNotice('This card is no longer available in this workspace.');return true;}
        (window as any).remoWidgetStudy={card,deck,voice:url.searchParams.get('voice')==='1'};
        setTab('study');
        window.dispatchEvent(new Event('remo-widget-study'));
        return true;
      }catch{return true;}
    };
    return ()=>{delete (window as any).remoOpenWidgetStudy;};
  },[]);
  useEffect(()=>{
    (window as any).remoOpenWidgetLink=async(link:string,deliveryId?:string)=>{
      if(!docRef.current||failed.current)return false;
      try{
        const url=new URL(link);
        if(url.protocol!=='remonook:'||!['capture','focus','note','today'].includes(url.hostname))return true;
        const owner=storageAccountKey();
        if(url.searchParams.get('scope')&&url.searchParams.get('scope')!==owner){setNotice('Open the original workspace to use this widget.');return true;}
        await flush();if(failed.current||cloudApplying.current||storageAccountKey()!==owner)return false;
        const current=docRef.current!;
        if(url.hostname==='focus'){
          const next=widgetFocusAction(current,url.searchParams.get('id')||'',url.searchParams.get('cycle')||'',url.searchParams.get('action')||'');
          if(next!==current){commit(next,undefined,false);await flush();}
          const focusId=url.searchParams.get('id')||'';const target=next.web.dashboard?.widgets?.[focusId];if(target?.tabId)try{localStorage.setItem(accountLocalKey('dashboard-tab'),target.tabId);}catch{}
          (window as any).remoWidgetFocus=focusId;setTab('dashboard');setEditing(null);window.dispatchEvent(new Event('remo-widget-focus'));return true;
        }
        if(url.hostname==='today'){setTab('calendar');setCalendarDate(localDate(new Date()));setEditing(null);return true;}
        if(url.hostname==='note'){
          const id=url.searchParams.get('id');
          if(!id){setTab('notes');setSearch('');setEditing(null);setNotice('Open search and enable meaning search to revisit your notes.');return true;}
          const node=current.tables.bullets.find(n=>n.id===id);
          if(node){setTab('notes');setSearch('');setScope(node.parentId);setEditing(node.id);setCaret(null);}else setNotice('This note is no longer available.');return true;
        }
        const mode=url.searchParams.get('mode');
        if(!['voice','text','photo'].includes(mode||''))return true;
        if(mode!=='text'&&!authenticatedUid()){setNotice('Sign in to use voice or AI photo capture. Text capture is available offline.');return true;}
        let nodes=current.tables.bullets as Node[];
        if(!nodes.some(n=>n.id===INBOX_ID))nodes=[...nodes.map(n=>n.parentId===null?{...n,position:n.position+1}:n),bullet(INBOX_ID,{text:'Inbox'}) as Node];
        const id=deliveryId||crypto.randomUUID();if(!nodes.some(n=>n.id===id)){nodes=[...nodes,bullet(id,{parentId:INBOX_ID,position:nodes.filter(n=>n.parentId===INBOX_ID).length}) as Node];commit(withNodes(current,nodes),undefined,true);}await flush();
        if(failed.current||storageAccountKey()!==owner)return false;
        setTab('notes');setSearch('');setScope(INBOX_ID);setEditing(id);setCaret(0);
        if(mode==='voice')setDictateTarget({id,account:owner});
        if(mode==='photo')setPhotoTarget({id,account:owner});
        return true;
      }catch(e){showError(e);return true;}
    };
    return()=>{delete (window as any).remoOpenWidgetLink;};
  },[]);
  const traitSaveQueue=React.useRef<Promise<unknown>>(Promise.resolve());
  const saveTraits=(update:(d:Workspace)=>Workspace)=>{const owner=storageAccountKey();const run=async()=>{await flush();if(failed.current||owner!==storageAccountKey())throw Error('Open the original workspace and resolve the save issue first. Your draft is kept.');const current=docRef.current;if(!current)throw Error('This workspace is not ready.');const next=update(current);if(next!==current)commit(next,undefined,true);await flush();if(failed.current||owner!==storageAccountKey())throw Error('Saving needs attention. Your draft is kept.');};const result=traitSaveQueue.current.then(run);traitSaveQueue.current=result.catch(()=>{});return result;};
  const saveTraitsAssets = (
    update: (d: Workspace) => Workspace,
    files: () => Map<string, Blob>,
  ) => {
    const owner = storageAccountKey();
    const run = async () => {
      await flush();
      if (failed.current || owner !== storageAccountKey())
        throw Error(
          "Open the original workspace and resolve the save issue first.",
        );
      const current = docRef.current!,
        proposed = update(current);
      if (proposed === current) return;
      const next = withNodes(
        {...proposed,tables:{...proposed.tables,bullets:current.tables.bullets}},
        proposed.tables.bullets as Node[]
      );
      const added = files(),
        snapshot = assetsRef.current;
      for (const [path, blob] of added) {
        const existing = snapshot.get(path);
        if (existing && existing !== blob) {
          const a = new Uint8Array(await existing.arrayBuffer()),
            b = new Uint8Array(await blob.arrayBuffer());
          if (a.length !== b.length || a.some((v, i) => v !== b[i]))
            throw Error(
              "An attachment path already contains different bytes. Import into a separate workspace to preserve both.",
            );
        }
      }
      if (
        owner !== storageAccountKey() ||
        docRef.current !== current ||
        assetsRef.current !== snapshot
      )
        throw Error("Notes or attachments changed. Review and retry.");
      const combined = new Map([...snapshot, ...added]);
      checkAttachmentBudget(combined);
      for (const [path, blob] of added) pendingAssets.current.set(path, blob);
      assetsRef.current = combined;
      setAssets(combined);
      commit(next, undefined, true);
      await flush();
      if (failed.current || owner !== storageAccountKey())
        throw Error("Saving needs attention. Your prepared changes are kept.");
    };
    const result = traitSaveQueue.current.then(run);
    traitSaveQueue.current = result.catch(() => {});
    return result;
  };
  const openPkm=(kind:'properties'|'templates'|'save-template',id:string|null)=>{setMenu(null);setEditing(null);setPkm({kind,id,account:storageAccountKey()});};
  const pkmSave=async(update:(d:Workspace)=>Workspace)=>{const owner=pkm?.account;await flush();if(failed.current||!owner||owner!==storageAccountKey())throw Error('Save your changes and open the original workspace first. Your form is kept.');const current=docRef.current!,next=update(current);if(next!==current)commit(next,undefined,true);await flush();if(failed.current||owner!==storageAccountKey())throw Error('Saving needs attention. Your draft stays available.');};
  const openBulletMenu = (id: string, anchor?: HTMLElement, selectedIds?: string[]) => {
    if(viewTimer.current)publishView(true);
    menuAnchor.current = anchor || [...document.querySelectorAll<HTMLElement>("[data-node-id]")].find(el => el.dataset.nodeId === id) || null;
    menuSelection.current = selectedIds?.includes(id) ? selectedIds : [id];
    setViewMenu(false);
    setMenu(id);
  };
  const openAi=async(id:string,mode:'general'|'web'='general',operation:AiDraft['operation']='answer')=>{
    if(!research.state)return;const selected=menuSelection.current.includes(id)?[...menuSelection.current]:[];try{
      await flush();if(failed.current)throw Error('Save your notes before opening AI assist.');const current=docRef.current!,context=aiContext(current.tables.bullets,id,selected),node=current.tables.bullets.find(n=>n.id===context.id);
      researchOrigin.current=menuAnchor.current;setMenu(null);setEditing(null);
      const prior=research.state.drafts[context.id];
      // A slash command picks the action; an unfinished draft of another action is reset to it (its text stays as the topic).
      if(prior?.ai&&operation!=='answer'&&prior.ai.operation!==operation&&!prior.insertedId)await research.put({...prior,query:prior.query||node?.text||'',answer:'',updatedAt:Date.now(),ai:{...prior.ai,operation,mode:'general',complete:false,candidates:[],sources:[],supported:undefined}},context.id);
      if(!prior?.ai)await research.put({id:context.id,query:node?.text||'',answer:prior?.answer||'',updatedAt:Date.now(),ai:{operation,mode,context:context.context,sourceIds:context.sourceIds,selectionIds:selected,sourceTexts:context.sourceIds.map(id=>current.tables.bullets.find(n=>n.id===id)?.text||''),complete:false}},context.id);
      setResearchTarget(context.id);
    }catch(e){showError(e);}
  };
  const [aiBulletTarget,setAiBulletTarget]=useState<(
    {mode:'image';target:AiQuestion}|{mode:'answers';targets:AiQuestion[]}
  )&{account:string}|null>(null);
  // Dictation into one bullet: at the cursor while it is being edited, otherwise appended to its text,
  // so a transcript that arrives after editing ends is never lost.
  const editingRef=useRef(editing);editingRef.current=editing;
  // Meaning search (opt-in): search results by meaning, Related notes and duplicate flashcards.
  const meaning=useMeaning(cloudUser,(doc?.tables.bullets as Node[]|undefined)||NO_NODES),meaningRef=useRef(meaning);meaningRef.current=meaning;
  useEffect(()=>{if(isApp())nativeWidget.refreshPresentation();},[meaning.enabled,meaning.version]);
  const [relatedTarget,setRelatedTarget]=useState<string|null>(null),[duplicatesOpen,setDuplicatesOpen]=useState(false);
  const [photoTarget,setPhotoTarget]=useState<{id:string;account:string}|null>(null);
  const checkDuplicateCard=(id:string)=>{const m=meaningRef.current;if(!m.enabled||!m.indexed(id))return;const questions=new Set((docRef.current?.tables.bullets||[]).filter(n=>n.kind==='QUESTION'&&n.id!==id).map(n=>n.id));const hit=m.similarTo(id,questions)[0];const d=hit&&m.describe(hit.id);if(d)setNotice(`A similar flashcard already exists: “${d.title.slice(0,80)}”. Study Desk → Find duplicates lists them.`);};
  const [dictateTarget,setDictateTarget]=useState<{id:string;account:string}|null>(null);
  const [meetingTarget,setMeetingTarget]=useState<{id:string;account:string}|null>(null);
  const insertDictation=(id:string,text:string)=>{
    const e=editor.current,nodes=docRef.current?.tables.bullets||[],target=sourceId(nodes,id);
    if(e&&!e.isDestroyed&&editingRef.current&&sourceId(nodes,editingRef.current)===target){const add=joinTranscript(e.state.doc.textBetween(0,e.state.selection.from,'\n'),text);if(add)e.chain().insertContent({type:'text',text:add}).run();return;}
    const n=nodes.find(x=>x.id===target);if(!n)return;const add=joinTranscript(n.text,text);if(add)changeBulletContent(n.id,{text:n.text+add,formatting:n.formatting});
  };
  const openBulletAi=async(mode:'image'|'answers',ids:string[])=>{
    const account=storageAccountKey();
    setMenu(null);
    setEditing(null);
    await flush();
    if(account!==storageAccountKey()||!docRef.current||failed.current)return;
    const targets=aiBulletTargets(docRef.current.tables.bullets,ids,mode);
    if(!targets.length){setNotice('Select a bullet with text first.');return;}
    setAiBulletTarget(mode==='image'?{account,mode,target:targets[0]}:{account,mode,targets});
  };
  const saveBulkAnswers=async(answers:AiAnswer[])=>{
    const current=docRef.current;
    if(!current||!aiBulletTarget||aiBulletTarget.account!==storageAccountKey()||failed.current)
      throw Error('Saving is unavailable. Your answers are still open.');
    const next=insertBulkAnswers(current,answers);
    if(next!==current)commit(withNodes(next,next.tables.bullets as Node[]));
    await flush();
    const saved=new Set(persisted.current?.tables.bullets.map(node=>node.id));
    if(failed.current||aiBulletTarget.account!==storageAccountKey()||!answers.every(answer=>saved.has(answer.insertion)))
      throw Error('Could not confirm saving. Your answers are still open.');
    setAiBulletTarget(null);
    setNotice(answers.length===1?'Answer added.':`${answers.length} answers added. Undo removes them together.`);
  };
  const saveAiImage=async(blob:Blob,id:string)=>{
    const current=docRef.current,target=aiBulletTarget;
    if(!current||target?.mode!=='image'||target.account!==storageAccountKey()||failed.current)
      throw Error('Saving is unavailable. Download the image to keep a copy.');
    if(!current.tables.bullets.some(node=>node.id===target.target.id))
      throw Error('The destination bullet was removed. You can still download the image.');
    if(!current.tables.media.some(item=>item.id===id)){
      const fileName=id+'.jpg', path='media/'+fileName;
      const file=new File([blob],'AI-generated image.jpg',{type:'image/jpeg'});
      checkUploadFile(file);
      const nextAssets=new Map(assetsRef.current).set(path,blob);
      checkAttachmentBudget(nextAssets);
      const item={id,bulletId:target.target.id,fileName,mimeType:'image/jpeg',sourceUrl:'',credit:file.name,licenseUrl:''};
      pendingAssets.current.set(path,blob);
      assetsRef.current=nextAssets;
      setAssets(nextAssets);
      commit(withNodes({...current,tables:{...current.tables,media:[...current.tables.media,item]}},current.tables.bullets as Node[]));
    }
    await flush();
    if(failed.current||target.account!==storageAccountKey()||!persisted.current?.tables.media.some(item=>item.id===id))
      throw Error('Could not confirm saving. Download the image to keep a copy.');
    setAiBulletTarget(null);
    setNotice('Image attached to your bullet.');
  };
  const openReaderAi=async(book:any,selection:any,fingerprint:string)=>{
    const id='reader-'+fingerprint;try{if(!research.state)throw Error('Drafts are still loading.');
      if(!research.state.drafts[id])await research.put({id,query:'Explain this passage',answer:'',updatedAt:Date.now(),ai:{operation:'explain',mode:'general',context:selection.quote,sourceIds:[],sourceTexts:[],complete:false,reader:{hash:book.hash,selection,fingerprint}}},id);
      closeReader();setResearchTarget(id);
    }catch(e){showError(e);}
  };
  const insertAiDraft=async(draft:ResearchDraft,acknowledgedContext:string)=>{
    if(researchBusy.current)return;researchBusy.current=true;const account=storageAccountKey();
    try{if(failed.current)throw Error('Saving is paused. Your draft is kept.');
      const insertion=draft.insertedId||crypto.randomUUID(),saved={...draft,insertedId:insertion};await research.put(saved,draft.id);
      if(account!==storageAccountKey())throw Error('Your account changed. Reopen the draft in its original account.');
      if(failed.current)throw Error('Saving is paused. Your draft is kept.');
      const current=docRef.current!;if(!draft.ai?.reader&&aiContext(current.tables.bullets,draft.ai!.sourceIds[0],draft.ai!.selectionIds||[]).context!==acknowledgedContext)throw Error('The source changed again. Review the context before adding.');const next=insertAi(current,saved);if(next!==current)commit(withNodes(next,next.tables.bullets as Node[]));
      await flush();if(account!==storageAccountKey())throw Error('Your account changed. The draft is kept in its original account.');if(failed.current||!persisted.current?.tables.bullets.some(n=>n.id===insertion))throw Error('Your insertion could not be saved. The draft is kept; retry saving.');
      await research.put(null,draft.id);setResearchTarget(null);navigateAiResult(insertion);setNotice('Added to your notes. Undo restores the previous outline.');
    }finally{researchBusy.current=false;}
  };
  const navigateAiResult=(id:string)=>{setTab('notes');setSearch('');setScope(docRef.current!.tables.bullets.find(n=>n.id===id)?.parentId||null);setEditing(id);setCaret(null);};
  const closeResearch=()=>{setResearchTarget(null);requestAnimationFrame(()=>{if(researchOrigin.current?.isConnected)researchOrigin.current.focus();});};
  const imageAttachmentBusy=useRef(false);
  const [imageTextTarget,setImageTextTarget]=useState<(ImageTextSource&{account:string;childId:string})|null>(null);
  const extractImageText=(source:ImageTextSource)=>{
    if(working||failed.current)return;
    setMenu(null);
    setEditing(null);
    setImageTextTarget({...source,account:storageAccountKey(),childId:crypto.randomUUID()});
  };
  const insertImageText=async(text:string)=>{
    const target=imageTextTarget,current=docRef.current;
    if(!target||!current||target.account!==storageAccountKey())throw Error('The workspace changed. Copy the extracted text before closing.');
    if(failed.current||working)throw Error('Saving needs attention. The extracted text is still here.');
    const nodes=current.tables.bullets as Node[];
    const parent=nodes.find(node=>node.id===target.bulletId);
    if(!parent||target.mediaId&&!current.tables.media.some(item=>item.id===target.mediaId&&item.bulletId===parent.id)||
        target.url&&!mediaLinks(parent.text).some(link=>link.kind==='image'&&link.href===target.url))
      throw Error('The source image was removed. Copy the extracted text before closing.');
    if(!nodes.some(node=>node.id===target.childId)){
      const expanded=nodes.map(node=>node.id===parent.id?{...node,collapsed:false}:node);
      const next=move([...expanded,bullet(target.childId,{text})],target.childId,parent.id,index(nodes).children.get(parent.id)?.length||0);
      commit(withNodes(current,next));
    }
    await flush();
    if(failed.current||target.account!==storageAccountKey())throw Error('Could not confirm saving. The extracted text is still here.');
    setNotice('Text added as a child bullet.');
  };
  function applyBanner(id:string, value:string, image?:Workspace['tables']['media'][number]) {
    const current=docRef.current!;
    const media=current.tables.media.filter(item=>item.bulletId!==id || !item.bannerImage || item.fileName===value);
    if(image) media.push(image);
    const next=current.tables.bullets.map(node=>node.id===id?{...node,banner:value}:node);
    commit(withNodes({...current,tables:{...current.tables,media}},next as Node[]));
  }
  const attachImages = async (id: string, input: File[] | string, banner=false) => {
    id=sourceId(docRef.current!.tables.bullets,id);
    if (working || failed.current || imageAttachmentBusy.current || !input.length) return;
    const account=storageAccountKey();
    imageAttachmentBusy.current=true;
    setWorking(true);
    const controller=new AbortController();
    const timeout=typeof input==='string'?setTimeout(()=>controller.abort(),15000):null;
    try {
      const files=typeof input==='string'?[await fetchDroppedImage(input,controller.signal)]:input;
      files.forEach(checkUploadFile);
      const accepted = files.map(file => ({ file, mime: /^(video\/(mp4|webm|ogg)|audio\/[a-zA-Z0-9.+-]+)$/.test(file.type)?file.type:imageType(file.name, file.type) }));
      if (accepted.some(({ file, mime }) => !mime || file.size > 2 * 1024 * 1024))
        throw Error("Choose images, audio or MP4/WebM/OGG videos up to 2 MB each. Unsupported previews keep their original file for download.");
      const blobs = new Map<string,Blob>(), added = [];
      for (const { file, mime } of accepted) {
        const mediaId = crypto.randomUUID(), extension = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10) || "img",
          fileName = mediaId + "." + extension,
          blob = new Blob([await file.arrayBuffer()], { type: mime });
        blobs.set("media/" + fileName, blob);
        added.push({ id: mediaId, bulletId: id, fileName, mimeType: mime, sourceUrl: "", credit: file.name, licenseUrl: "" });
      }
      if (account!==storageAccountKey()) return;
      const nextAssets=new Map([...assetsRef.current,...blobs]);
      checkAttachmentBudget(nextAssets);
      const current = docRef.current!;
      if (!current.tables.bullets.some(node => node.id === id)) throw Error("This bullet no longer exists.");
      for (const item of added) pendingAssets.current.set("media/" + item.fileName, nextAssets.get("media/" + item.fileName)!);
      assetsRef.current = nextAssets;
      setAssets(nextAssets);
      if(banner){
        applyBanner(id,added[0].fileName,{...added[0],bannerImage:true});
        return;
      }
      commit(withNodes({ ...current, tables: { ...current.tables, media: [...current.tables.media, ...added] } }, current.tables.bullets as Node[]));
      setMenu(null);
      setNotice(`${added.length} media file${added.length === 1 ? "" : "s"} added`);
    } catch (error) {
      showError(controller.signal.aborted?Error('The image download timed out. Save the picture, then drop the file.'):error);
    } finally {
      if(timeout!==null)clearTimeout(timeout);
      imageAttachmentBusy.current=false;
      setWorking(false);
    }
  };
  // Canvas image cards: store image files like bullet images (same limits and sync) and return
  // their media records; the caller adds the records, the bullet and the card in one change.
  const storeImages = async (files: File[]) => {
    if (failed.current) throw Error("Saving needs attention before adding images.");
    files.forEach(checkUploadFile);
    const nextAssets = new Map(assetsRef.current), added: { id: string; fileName: string; mimeType: string; sourceUrl: string; credit: string; licenseUrl: string }[] = [];
    for (const file of files) {
      const mime = imageType(file.name, file.type);
      if (!mime || file.size > 2 * 1024 * 1024) throw Error("Choose images up to 2 MB each.");
      const id = crypto.randomUUID(), extension = (file.name.split(".").pop() || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10) || mime.split("/")[1].replace(/[^a-z0-9]/g, "") || "img",
        fileName = id + "." + extension;
      nextAssets.set("media/" + fileName, new Blob([await file.arrayBuffer()], { type: mime }));
      added.push({ id, fileName, mimeType: mime, sourceUrl: "", credit: file.name, licenseUrl: "" });
    }
    checkAttachmentBudget(nextAssets);
    for (const item of added) pendingAssets.current.set("media/" + item.fileName, nextAssets.get("media/" + item.fileName)!);
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
    return added;
  };
  const resizeMedia = (id:string,width:number) => {
    const current=docRef.current!;
    const next:Workspace={...current,tables:{...current.tables,media:current.tables.media.map(item=>item.id===id?{...item,displayWidth:Math.max(15,Math.min(100,Math.round(width)))}:item)}};
    commit(withNodes(next,next.tables.bullets as Node[]));
  };
  const removeMedia = (id: string) => {
    const current = docRef.current!;
    commit(withNodes({ ...current, tables: { ...current.tables, media: current.tables.media.filter(item => item.id !== id) } }, current.tables.bullets as Node[]));
    setNotice("Image removed from this bullet. Undo restores it.");
  };
  const saveFolderDesign = async (draft:FolderDraft,file?:File) => {
    if(failed.current)throw Error('Resolve the save error before changing your folder.');
    if(file)checkUploadFile(file);
    const blob=file?await prepareCoverImage(file):undefined,current=docRef.current!;
    const image=blob?`media/folder-bg-${crypto.randomUUID()}.${blob.type==='image/webp'?'webp':'png'}`:draft.image;
    const next=saveStudyFolder(current,{...draft,image});
    if(blob){
      checkNewAssets(assetsRef.current,new Map([[image,blob]]));
      const nextAssets=new Map(assetsRef.current);nextAssets.set(image,blob);pendingAssets.current.set(image,blob);assetsRef.current=nextAssets;setAssets(nextAssets);
    }
    commit(next);await flush();
    if(failed.current)throw Error('Your folder is in memory, but saving failed. Export a full backup to keep it.');
    setNotice('Folder saved. Full backups include its image and subject logo.');
  };
  const saveDeckDesign = async (id: string, design: DeckDesign, file?: File) => {
    if (failed.current) throw Error("Resolve the save error before changing your cover.");
    if(file)checkUploadFile(file);
    let image = design.image;
    const blob = file ? await prepareCoverImage(file) : undefined;
    const current = docRef.current!;
    if (blob) {
      checkNewAssets(assetsRef.current,new Map([["new-cover",blob]]));
      image = `media/deck-cover-${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "png"}`;
      const nextAssets = new Map(assetsRef.current);
      nextAssets.set(image, blob);
      pendingAssets.current.set(image, blob);
      assetsRef.current = nextAssets;
      setAssets(nextAssets);
    }
    commit({ ...current, web: { ...current.web, deckDesigns: { ...current.web.deckDesigns, [id]: { ...design, image } } } });
    await flush();
    if (failed.current) throw Error("Your design is in memory, but saving failed. Export a full backup to keep it.");
    setNotice("Design saved on this device. Full backups include your covers and images.");
  };
  const saveQuizReactions = async (settings: ReactionSettings, files: { correct: File[]; wrong: File[] }) => {
    if (failed.current) throw Error("Resolve the save error before adding GIFs.");
    const nextAssets = new Map(assetsRef.current), additions = new Map<string, Blob>(), saved = { ...settings };
    for (const kind of ["correct", "wrong"] as const) {
      if (files[kind].length > 6) throw Error("Choose up to six GIFs for each outcome.");
      if (!files[kind].length) continue;
      saved[kind] = [];
      for (const file of files[kind]) {
        checkUploadFile(file);
        await validateReactionGif(file);
        const path = `media/quiz-${crypto.randomUUID()}.gif`, blob = new Blob([await file.arrayBuffer()], { type: "image/gif" });
        additions.set(path, blob);
        saved[kind].push({ path, label: file.name.replace(/\.gif$/i, "").slice(0, 100) });
      }
    }
    for (const [path, blob] of additions) nextAssets.set(path, blob);
    checkAttachmentBudget(nextAssets);
    for (const [path, blob] of additions) pendingAssets.current.set(path, blob);
    assetsRef.current = nextAssets;
    setAssets(nextAssets);
    const current = docRef.current!;
    commit({ ...current, web: { ...current.web, quizReactions: saved } });
    await flush();
    if (failed.current) throw Error("GIFs are in memory, but saving failed. Export a full backup to keep them.");
    setNotice("Quiz reactions saved. Full backups include your GIFs.");
  };
  const makeMcqNotebook = (id: string) => {
    const current = docRef.current!, now = Date.now();
    const next: Workspace = { ...current, web: { ...current.web, deckTypes: { ...current.web.deckTypes, [id]: "MCQ" } }, tables: { ...current.tables, decks: current.tables.decks.some(deck => deck.rootId === id) ? current.tables.decks : [...current.tables.decks, { rootId: id, createdAt: now, pinned: 0 }] } };
    commit(withNodes(enableStudyBranch(next,id), next.tables.bullets as Node[]));
    setMenu(null);
    setNotice("MCQ notebook linked. Add MCQs inside this branch to study them together.");
  };
  const openEmojiPicker = (id: string) => {
    id=sourceId(docRef.current!.tables.bullets,id);
    const node = docRef.current!.tables.bullets.find(n => n.id === id);
    if (!node || unsupportedFormatting(node as Node)) return;
    const selection = editing === id ? editor.current?.state.selection : null;
    emojiTarget.current = { id, start: selection ? selection.from - 1 : node.text.length, end: selection ? selection.to - 1 : node.text.length };
    setMenu(null); setDialog('emoji');
  };
  const importEmojiFiles = async (files: File[]) => {
    if (working || failed.current) throw Error('Wait for saving to finish before importing.');
    if (files.length > 20) throw Error('Import up to 20 emoji files at a time.');
    setWorking(true);
    try {
      const added = [], nextAssets = new Map(assetsRef.current);
      for (const file of files) {
        checkUploadFile(file);
        if (!/\.(json|tgs)$/i.test(file.name)) throw Error('Choose Lottie .json or Telegram .tgs files.');
        await decodeAnimation(file);
        const id = crypto.randomUUID(), extension = file.name.toLowerCase().endsWith('.tgs') ? 'tgs' : 'json',
          fileName = id + '.' + extension,
          blob = new Blob([await file.arrayBuffer()], { type: extension === 'tgs' ? 'application/gzip' : 'application/json' });
        nextAssets.set('emoji/' + fileName, blob);
        added.push({ token: ':remo_' + id + ':', fileName, label: file.name.replace(/\.(json|tgs)$/i, '').slice(0, 100) || 'Emoji' });
      }
      const current = docRef.current!;
      if (current.tables.emojis.filter(item => !isCatalogEmoji(item)).length + added.length > 500) throw Error('This workspace supports up to 500 custom emojis. Built-in catalog emojis do not use this allowance.');
      checkAttachmentBudget(nextAssets);
      if (failed.current) throw Error('Saving is paused. Return to Settings to recover your draft.');
      for (const item of added) pendingAssets.current.set('emoji/' + item.fileName, nextAssets.get('emoji/' + item.fileName)!);
      assetsRef.current = nextAssets; setAssets(nextAssets);
      commit({ ...current, tables: { ...current.tables, emojis: [...current.tables.emojis, ...added] } });
      setNotice(`${added.length} animated emoji${added.length === 1 ? '' : 's'} imported. Choose one to insert.`);
    } finally { setWorking(false); }
  };
  const chooseEmoji = async (item: Record<string, any>, inline = false) => {
    if (working || failed.current || !emojiTarget.current || emojiDownload.current) return;
    const target = emojiTarget.current, { id, start, end } = target, controller = new AbortController();
    const originalText = docRef.current!.tables.bullets.find(n => n.id === id)?.text;
    const insertionEditor = editor.current;
    emojiDownload.current = controller;
    const added = new Map<string, Blob>();
    try {
      const {getCatalogEmoji,downloadCatalogEmoji}=await import('./emoji-catalog.mjs');
      const known=getCatalogEmoji(item.token);
      let record = docRef.current!.tables.emojis.find(e => e.token === item.token);
      if (known) {
        if (catalogAssetPaths(known).some(path => !assetsRef.current.has(path))) {
          setWorking(true);
          for (const [path, blob] of cachedEmojiPreview(known.token) || await downloadCatalogEmoji(known, controller.signal)) added.set(path, blob);
        }
        record = { token: known.token, fileName: known.fileName, label: known.label };
      } else if (!record && item.data) {
        record = { token: item.token, fileName: item.token.replace(/:/g, '') + '.json', label: item.label };
        added.set('emoji/' + record.fileName, new Blob([JSON.stringify(item.data)], { type: 'application/json' }));
      }
      if (controller.signal.aborted || emojiTarget.current !== target || !record) return;
      if (failed.current) throw Error('Saving is paused. Export your draft before trying again.');
      const current = docRef.current!, node = current.tables.bullets.find(n => n.id === id);
      if (!node || unsupportedFormatting(node as Node)) return;
      if (node.text !== originalText) throw Error('This bullet changed while downloading. Choose the emoji again.');
      const nextAssets = new Map(assetsRef.current);
      for (const [path, blob] of added) {checkUploadFile(blob);nextAssets.set(path, blob);}
      checkAttachmentBudget(nextAssets);
      const updated = insertEmoji(node, item.token, start, end), registered = current.tables.emojis.some(e => e.token === item.token),
        next = { ...current, tables: { ...current.tables, emojis: registered ? current.tables.emojis.map(existing => existing.token === record!.token ? record! : existing) : [...current.tables.emojis, record] } };
      for (const [path, blob] of added) pendingAssets.current.set(path, blob);
      assetsRef.current = nextAssets; setAssets(nextAssets);
      commit(withNodes(next, current.tables.bullets.map(n => n.id === id ? updated : n) as Node[]));
      emojiTarget.current = null;
      if (inline && editing === id && editor.current === insertionEditor && editor.current && !editor.current.isDestroyed) {
        editor.current.commands.setContent(toEditor(updated as Node), { emitUpdate: false });
        editor.current.commands.setTextSelection(start + item.token.length + 1);
      } else if (!inline) setEditing(null);
      setDialog(null); setNotice('Emoji inserted and saved for offline use. Undo removes it.');
    } finally { if (emojiDownload.current === controller) { emojiDownload.current = null; setWorking(false); } }
  };
  const toggleStar = (id: string) => {
    const current = docRef.current!,
      starred: string[] = Array.isArray(current.web.starredNodes) ? current.web.starredNodes : [];
    commit({ ...current, web: { ...current.web, starredNodes: starred.includes(id) ? starred.filter(value => value !== id) : [...starred, id] } });
  };
  const toggleSearchStar = () => {
    const current = docRef.current!,
      saved: string[] = Array.isArray(current.web.starredSearches) ? current.web.starredSearches : [];
    if (!search.trim()) return;
    commit({ ...current, web: { ...current.web, starredSearches: saved.includes(search.trim()) ? saved.filter(value => value !== search.trim()) : [...saved, search.trim()] } });
  };
  const outlineRows=useRef(new Map<string,readonly string[]>());
  const reportOutlineRows=(key:string,ids:readonly string[]|null)=>{if(ids)outlineRows.current.set(key,ids);else outlineRows.current.delete(key);};
  const newPageFocus = useRef<string|null>(null);
  const [pageSource, setPageSource] = useState<ReturnType<typeof readPageCardSource>>(null);
  const createPage = (paneId: string, parentId: string|null) => {
    if (disabled || failed.current) return;
    try {
      const current = docRef.current!;
      const nodes = current.tables.bullets as Node[];
      const page = makePage(nodes, snapshotIndex(nodes), parentId);
      commit(withNodes(current, page.nodes));
      newPageFocus.current = page.id;
      views.setActivePane(paneId);
      views.navigate(paneId, page.id);
      setEditing(null);
    } catch (error) { showError(error); }
  };
  const add = (customParent?: any) => {
    const mirrorParent=typeof customParent==="string"?docRef.current!.tables.bullets.find(n=>n.id===customParent):null;
    const mirrorContext=mirrorParent?.mirrorRootId||docRef.current!.tables.bullets.find(n=>n.id===editing)?.mirrorRootId;
    const parentId = typeof customParent === "string" || customParent === null ? customParent : undefined;
    const id = crypto.randomUUID();
    mutate((ns) => {
      const idx = index(ns),
        displayNode=idx.byId.get(editing),
        n = displayNode?.mirrorSourceId&&displayNode.mirrorRootId!==displayNode.id?idx.byId.get(displayNode.mirrorSourceId):displayNode,
        parent = parentId !== undefined ? (typeof parentId==="string"?sourceId(ns,parentId):parentId) : (n ? n.parentId : scope),
        at = n && parentId === undefined
          ? (idx.children.get(parent) || []).findIndex(
              (b: Node) => b.id === n.id,
            ) + 1
          : (idx.children.get(parent) || []).length;
      return move([...ns, bullet(id)], id, parent, at);
    });
    focus(mirrorContext?(docRef.current!.tables.bullets.find(n=>n.mirrorRootId===mirrorContext&&n.mirrorSourceId===id)?.id||id):id, 0);
  };
  const addCalendarBullet = (date: string, text = "", edit = true) => {
    const bulletId = crypto.randomUUID();
    mutate((ns) => {
      const { nodes: updatedNodes, dayId } = ensureCalendarHierarchy(ns, date);
      const child = bullet(bulletId, {
        parentId: dayId,
        text,
      });
      return move([...updatedNodes, child], bulletId, dayId, (index(updatedNodes).children.get(dayId) || []).length);
    });
    if(edit)focus(bulletId, text.length);
    return bulletId;
  };
  const reminderOpen=useRef<(date:string)=>Promise<void>>(async()=>{});
  reminderOpen.current=async date=>{if(!validEventDate(date))return;if(activeEditor?.view.composing){setNotice('A reminder is due. Finish your current word, then open Calendar.');return;}await flush();if(failed.current){setNotice('Save your current edit before opening the reminder.');return;}setTab('calendar');setCalendarDate(date);setEditing(null);};
  useEffect(()=>{const listener=(e:MessageEvent)=>{if(e.data?.type==='OPEN_REMINDER'&&validEventDate(e.data.date))void reminderOpen.current(e.data.date).catch(showError);};navigator.serviceWorker?.addEventListener('message',listener);const date=new URLSearchParams(window.location.search).get('reminderDate');if(date&&validEventDate(date)){void reminderOpen.current(date).catch(showError);const url=new URL(window.location.href);url.searchParams.delete('reminderDate');window.history.replaceState(null,'',url.href);}return()=>navigator.serviceWorker?.removeEventListener('message',listener);},[]);
  const openCalendarDate = (date:string) => {setCalendarDate(date);setEditing(null);};
  const remove = (id: string) => {
    removeMultiple([id]);
  };
  const removeMultiple = (idsToDelete: string[]) => {
    try {
      if (!idsToDelete.length) return;
      idsToDelete=idsToDelete.map(id=>{const n=docRef.current!.tables.bullets.find(n=>n.id===id);return n?.mirrorSourceId&&n.mirrorRootId!==id?n.mirrorSourceId:id;});
      const current = docRef.current!,
        ns = current.tables.bullets as Node[];
      const allIds = new Set<string>();
      for (const id of idsToDelete) {
        for (const d of descendants(ns, id)) {
          allIds.add(d);
        }
      }
      if (allIds.size === 0) return;
      const firstRoot = ns.find((n) => idsToDelete.includes(n.id));
      const entryTitle =
        idsToDelete.length === 1 && firstRoot
          ? firstRoot.text || "Empty bullet"
          : `${idsToDelete.length} bullets`;
      const entry = {
        id: crypto.randomUUID(),
        title: entryTitle,
        deletedAt: Date.now(),
        nodeCount: allIds.size,
        payload: JSON.stringify({
          nodes: ns.filter((n) => allIds.has(n.id)),
          media: current.tables.media.filter((m) => allIds.has(m.bulletId)),
          decks: current.tables.decks.filter((d) => allIds.has(d.rootId)),
        }),
      };
      const next = withNodes(
        current,
        ns.filter((n) => !allIds.has(n.id)),
      );
      next.tables.trash = [...current.tables.trash, entry];
      commit(next);
      if (editing && !next.tables.bullets.some(n=>n.id===editing)) setEditing(null);
      if (scope && !next.tables.bullets.some(n=>n.id===scope)) {
        const root = ns.find((n) => n.id === scope);
        setScope(root?.parentId || null);
      }
      setMenu(null);
      setNotice(
        idsToDelete.length === 1
          ? "Branch moved to Trash"
          : `${idsToDelete.length} bullets moved to Trash`,
      );
    } catch (e) {
      showError(e);
    }
  };
  const restoreBranch = (id: string) => {
    try {
      const current = docRef.current!,
        entry = current.tables.trash.find((t) => t.id === id)!,
        p = JSON.parse(entry.payload),
        ids = new Set(p.nodes.map((n: Node) => n.id)),
        ns = current.tables.bullets as Node[],
        existing = new Set(ns.map((n) => n.id));
      if (p.nodes.some((n: Node) => existing.has(n.id)))
        throw Error("This branch already exists in Notes");
      const incoming = p.nodes.map((n: Node) => ({
        ...n,
        parentId:
          ids.has(n.parentId) || existing.has(n.parentId || "")
            ? n.parentId
            : null,
      }));
      let combined = [...ns, ...incoming];
      const groups = new Map<any, Node[]>();
      for (const n of incoming.filter((n: Node) => !ids.has(n.parentId))) {
        const a = groups.get(n.parentId) || [];
        a.push(n);
        groups.set(n.parentId, a);
      }
      for (const [parent, added] of groups) {
        const old = (index(ns).children.get(parent) || []).slice(),
          sorted = added.sort((a, b) => a.position - b.position),
          ordered: Node[] = [];
        let i = 0,
          j = 0;
        while (i < old.length || j < sorted.length)
          ordered.push(
            j < sorted.length &&
              (i === old.length || sorted[j].position <= ordered.length)
              ? sorted[j++]
              : old[i++],
          );
        const changes = new Map(
          ordered.map((n, pos) => [n.id, { ...n, position: pos }]),
        );
        combined = combined.map((n) => changes.get(n.id) || n);
      }
      const next = withNodes(
        {
          ...current,
          web:{...current.web,deckFolders:{...current.web.deckFolders,...p.studyDeckFolders}},
          tables: {
            ...current.tables,
            media: [...current.tables.media, ...p.media],
            decks: [...current.tables.decks, ...p.decks],
            trash: current.tables.trash.filter((t) => t.id !== id),
          },
        },
        combined,
      );
      commit(next);
      setNotice("Branch restored with its original IDs");
    } catch (e) {
      showError(e);
    }
  };
  const mirrorHere = (at:string,source:string) => {
    try {const result=createMirror(docRef.current!.tables.bullets,at,source);mutate(()=>result.nodes);focus(result.id);setConnectionTarget(null);setMenu(null);setNotice('Mirror created. Edits update every location.');}catch(error){showError(error);}
  };
  const bulletTargets = (id: string, selectedIds?: string[]) => new Set((selectedIds?.includes(id) ? selectedIds : menu === id ? menuSelection.current : [id]).map(target => sourceId(docRef.current!.tables.bullets, target)));
  const command = (action: string, id: string, start: number, end: number, selectedIds?: string[], paneId=views.activePane) => {
    if(action==='block:question'||action==='question')setTimeout(()=>checkDuplicateCard(id),300);
    const renderedIds=outlineRows.current.get(tab+':'+paneId);
    const displayId=id;
    const targets = bulletTargets(id, selectedIds);
    // Leaving a zoomed page title that now holds #traits: same as leaving a bullet with it.
    if(action==='action:traits-tag'){if(superEnabled)void saveTraits(d=>{const next=applySupertags(d,[id]);return next===d?d:withNodes(next,next.tables.bullets);}).catch(showError);const n=docRef.current?.tables.bullets.find(x=>x.id===id);if(hasTraitsTag(n))void saveTraits(d=>hasTraitsTag(d.tables.bullets.find(x=>x.id===id))?addTraitsBlock(d,id).doc:d).catch(showError);return;}
    if(action.startsWith('view:')){commit(setBulletView(docRef.current!,id,action.slice(5)));setMenu(null);setEditing(null);navigateTo(id);return;}
    if (action.startsWith('list:')) {
      const listType = action.slice(5);
      if (['NONE','UNORDERED','ORDERED'].includes(listType)) mutate(ns => ns.map(node => targets.has(node.id) ? {...node,listType} : node));
      return;
    }
    if (action.startsWith('kind:')) {
      const kind = action.slice(5);
      if (['NOTE','QUESTION','ANSWER'].includes(kind)) mutate(ns => ns.map(node => targets.has(node.id) ? {...node,kind,autoHighlight:false} : node));
      return;
    }
    if (action === 'task:toggle') {
      mutate(ns => {
        const selected = ns.filter(n => targets.has(n.id));
        const allTasks = selected.length > 0 && selected.every(n => n.taskState === 'TODO' || n.taskState === 'DONE');
        return ns.map(n => targets.has(n.id) ? { ...n, taskState: allTasks ? 'NONE' : 'TODO' } : n);
      });
      return;
    }
    if(action==='action:ai-bulk'){void openBulletAi('answers',selectedIds||[id]);return;}
    if(action==='action:page'){setMenu(null);if(tab==='notes')createPage(paneId,id);return;}
    if(action==='action:media'){mediaTarget.current=id;setEmbedValue('');setMenu(null);setDialog('embed');return;}
    if(action==='action:emoji'){openEmojiPicker(id);return;}
    if(action==='action:template'){openPkm('templates',id);return;}
    if(action==='action:reminder'){
      const node=docRef.current!.tables.bullets.find(n=>n.id===id);
      setMenu(null);setReminderEditor({date:node?.dueDate||getLocalDateString(),kind:'other',title:node?.text.slice(0,160)||''});return;
    }
    if(action==='action:banner'){
      bannerTarget.current=sourceId(docRef.current!.tables.bullets,id);
      setMenu(null);setDialog('banner');return;
    }
    if(action==='action:color'){colorTarget.current=id;setDialog('bullet-color');return;}
    if(action==='action:pin'){
      const current=docRef.current!,index=snapshotIndex(current.tables.bullets);
      commit(setPinned(current,id,!isPinned(index.byId.get(sourceId(current.tables.bullets,id)))));
      setMenu(null);setEditing(null);return;
    }
    if(action==='action:photo'){if(!cloudUser){setNotice('Sign in to read photos with AI.');return;}setPhotoTarget({id:sourceId(docRef.current!.tables.bullets,id),account:storageAccountKey()});return;}
    if(action==='action:meeting'){if(!cloudUser&&!geminiKeyInUse()){setNotice('Sign in, or connect your own Gemini key, to take meeting notes with AI.');return;}setMeetingTarget({id:sourceId(docRef.current!.tables.bullets,id),account:storageAccountKey()});return;}
    if(action==='action:dictate'){if(!cloudUser){setNotice('Sign in to dictate.');return;}setDictateTarget({id,account:storageAccountKey()});return;}
    if(action==='action:ai-image'){void openBulletAi('image',[id]);return;}
    // Answer each child of this bullet as its own question (the slash command for bulk answers).
    if(action==='action:ai-answer-children'){const kids=(docRef.current?.tables.bullets||[]).filter(n=>n.parentId===sourceId(docRef.current!.tables.bullets,id)&&!n.deleted).sort((a,b)=>a.position-b.position).map(n=>n.id);if(!kids.length){setNotice('Add questions as child bullets first.');return;}void openBulletAi('answers',kids);return;}
    if(action.startsWith('action:ai-')){const operation=action.slice('action:ai-'.length) as AiDraft['operation'];if(['list','outline','mindmap','diagram','answer','summarize','explain','flashcards','mcqs'].includes(operation)){if(selectedIds?.length)menuSelection.current=selectedIds;void openAi(id,'general',operation);}return;}
    if(action==='action:diagram'){openDiagram({id});return;}
    if(action==='action:drawing'){openDrawing(id);return;}
    if(action==='action:pane'){openPane(id);return;}
    if(action==='action:countdown'){const n=docRef.current!.tables.bullets.find(n=>n.id===id);setReminderEditor({date:n?.dueDate||getLocalDateString(),kind:'target',title:n?.text.slice(0,160)||''});return;}
    if(action==='action:date'){const n=docRef.current!.tables.bullets.find(n=>n.id===id);setNodeDate({id,date:n?.dueDate||getLocalDateString()});setMenu(null);return;}
    if(action==='action:music'){const current=docRef.current!;commit({...current,web:{...current.web,musicNodes:{...current.web.musicNodes,[id]:!current.web.musicNodes?.[id]}}});setMenu(null);setEditing(null);return;}
    if(action==='action:gallery'){const current=docRef.current!;commit({...current,web:{...current.web,galleryNodes:{...current.web.galleryNodes,[id]:!current.web.galleryNodes?.[id]}}});setMenu(null);setEditing(null);return;}
    if(action==='action:mindmap'){const n=docRef.current!.tables.bullets.find(n=>n.id===id);mutate(ns=>ns.map(x=>x.id===id?{...x,mindmap:!x.mindmap}:x));setMenu(null);setNotice(n?.mindmap?'Mindmap removed.':'Mindmap created. Open it from the Mindmap tab or its icon.');return;}
    if(action==='action:table'){setTablePicker(id);setEditing(null);setMenu(null);return;}
    if(action==='action:image'){mediaTarget.current=id;imageInput.current?.click();return;}
    if(action==='action:complete'){command('complete',id,start,end);return;}
    if(action.startsWith('relation:')){setConnectionTarget({mode:action.slice(9),id,start,end});setMenu(null);return;}
    const actual=docRef.current!.tables.bullets.find(n=>n.id===id) as Node|undefined,instance=(actual?{...actual,collapsed:views.active.collapsed[id]??actual.collapsed}:actual) as Node|undefined,mirrorRoot=instance?.mirrorRootId;
    const commandFocus=(target:string,pos:number|null=null)=>{
      const all=docRef.current!.tables.bullets,local=mirrorRoot?all.find(n=>n.mirrorRootId===mirrorRoot&&n.mirrorSourceId===target):null;
      if(mirrorRoot&&!local&&!rows(all,tab==='calendar'?`journal-${calendarDate}`:scope).some((r:any)=>r.bullet.id===target)){
        setTab('notes');setScope(all.find(n=>n.id===target)?.parentId||null);setSearch('');
      }
      focus(local?.id||target,pos);
    };
    if(action==='action:divider'){
      const current = docRef.current!.tables.bullets as Node[], n = index(current).byId.get(id);
      if(!n) return;
      const at = (index(current).children.get(n.parentId) || []).findIndex((item: Node) => item.id === id);
      const dividerId = n.text || n.codeLanguage ? crypto.randomUUID() : id, nextId = crypto.randomUUID();
      mutate(ns => {
        const divided = dividerId === id ? ns.map(node => node.id === id ? { ...node, blockStyle: 'divider', listType: 'NONE', taskState: 'NONE', kind: 'NOTE' } : node) : move([...ns, bullet(dividerId, { blockStyle: 'divider' })], dividerId, n.parentId, at + 1);
        return move([...divided, bullet(nextId)], nextId, n.parentId, at + (dividerId === id ? 1 : 2));
      });
      commandFocus(dividerId === id ? dividerId : nextId, 0);
      return;
    }
    if(instance?.mirrorSourceId&&!['toggleCollapse','expandBranch','collapseBranch','zoomIn','zoomOut','stop','undo','redo','previous','next','moveUp','moveDown'].includes(action)){
      if(instance.id===mirrorRoot&&['merge','indent','outdent'].includes(action)&&!selectedIds){setNotice('Open the mirror source to change its parent or merge its root.');return;}
      const rootSplitHere=action==='enter'&&instance.id===mirrorRoot&&!(start===instance.text.length&&start===end&&!instance.collapsed&&(index(docRef.current!.tables.bullets).children.get(instance.id)||[]).length);
      if(!rootSplitHere)id=instance.mirrorSourceId;
    }

    const outlineScope = dedicatedOutline ? outlineScopes[tab]||null : tab === "calendar" ? `journal-${calendarDate}` : tab==='pinboard'?pinboardScope.current:scope;
    if (
      ["enter", "merge"].includes(action) &&
      unsupportedFormatting(
        docRef.current!.tables.bullets.find((n) => n.id === id) as Node,
      )
    ) {
      showError(
        Error(
          "This bullet contains unsupported formatting. Split/merge is paused to preserve it.",
        ),
      );
      return;
    }
    if (action.startsWith("dividerStyle:")) {
      const style = action.slice("dividerStyle:".length);
      mutate(ns => ns.map(n => n.id === id ? { ...n, dividerStyle: style } : n));
      return;
    }
    if (action.startsWith("dividerColor:")) {
      const color = action.slice("dividerColor:".length);
      mutate(ns => ns.map(n => n.id === id ? { ...n, dividerColor: color } : n));
      return;
    }
    if (action === "deleteDivider") {
      const current = docRef.current!,
        ns = current.tables.bullets as Node[],
        byId = index(ns).byId,
        rs = renderedIds ? renderedIds.map(key=>({bullet:byId.get(byId.get(key)?.mirrorSourceId||key)})).filter(row=>row.bullet) : rows(ns, outlineScope),
        at = rs.findIndex((r: any) => r.bullet.id === id);
      if (at < 0) return;
      const targetBullet = at > 0 ? rs[at - 1].bullet : rs[1]?.bullet;
      if (targetBullet) {
        const children = index(ns).children.get(id) || [];
        const parentId = at > 0 ? rs[at - 1].bullet.parentId : (rs[1]?.bullet.parentId ?? null);
        let nextNodes = ns.filter(node => node.id !== id);
        for (const child of children) {
          nextNodes = move(nextNodes, child.id, parentId, (index(nextNodes).children.get(parentId) || []).length);
        }
        commit(withNodes(current, nextNodes));
        commandFocus(targetBullet.id, at > 0 ? targetBullet.text.length : 0);
      } else {
        const nextNodes = ns.map(node => node.id === id ? { ...node, blockStyle: 'paragraph', text: '', formatting: '', dividerStyle: undefined, dividerColor: undefined } : node);
        commit(withNodes(current, nextNodes));
        commandFocus(id, 0);
      }
      return;
    }
    if (action.startsWith("block:") || action.startsWith("language:")) {
      const type = action.split(":")[1];
      if (action === "block:mcq") { setMcqEditing(id); return; }
      if (type === 'divider') {
        const current = docRef.current!.tables.bullets as Node[], n = index(current).byId.get(id);
        if (!n) return;
        const at = (index(current).children.get(n.parentId) || []).findIndex((item: Node) => item.id === id);
        if (!n.text && !n.codeLanguage) {
          const nextId = crypto.randomUUID();
          mutate(ns => {
            const divided = ns.map(node => node.id === id ? { ...node, blockStyle: 'divider', listType: 'NONE', taskState: 'NONE', kind: 'NOTE' } : node);
            return move([...divided, bullet(nextId)], nextId, n.parentId, at + 1);
          });
          commandFocus(id, 0);
        } else {
          mutate(ns => ns.map(node => node.id === id ? { ...node, blockStyle: 'divider', listType: 'NONE', taskState: 'NONE', kind: 'NOTE' } : node));
          commandFocus(id, n.text.length);
        }
        return;
      }
      mutate(ns => ns.map(n => {
        if (!targets.has(n.id)) return n;
        if (action.startsWith('language:')) return { ...n, codeLanguage: type };
        const normal = { ...n, blockStyle: 'paragraph', codeLanguage: '' };
        if (/^h[1-3]$/.test(type) || type === 'paragraph' || type === 'quote') return { ...normal, blockStyle: type, listType: 'NONE' };
        if (type === 'code') return { ...normal, codeLanguage: n.codeLanguage || 'javascript', listType: 'NONE' };
        if (type === 'plain') return { ...normal, listType: 'NONE', taskState: 'NONE', kind: 'NOTE' };
        if (type === 'numbered' || type === 'bulleted') return { ...normal, listType: type === 'numbered' ? 'ORDERED' : 'UNORDERED' };
        if (type === 'task') return { ...normal, taskState: 'TODO' };
        return { ...normal, kind: 'QUESTION' };
      }));
      return;
    }
    if (action === "exitCode") {
      const current = docRef.current!.tables.bullets, n = index(current).byId.get(id);
      const siblings = index(current).children.get(n.parentId) || [], newId = crypto.randomUUID();
      mutate(ns => move([...ns, bullet(newId)], newId, n.parentId, siblings.findIndex((item: Node) => item.id === id) + 1));
      commandFocus(newId, 0);
      return;
    }
    if (action === "stop") {
      setEditing(null);
      void flush();
      return;
    }
    if (action === "undo" || action === "redo") {
      undo(action === "redo");
      return;
    }
    if (action === "previous" || action === "next") {
      const all=docRef.current!.tables.bullets as Node[],byId=index(all).byId;
      const visible = renderedIds?renderedIds.map(key=>({bullet:byId.get(key)})).filter(row=>row.bullet):rows(all, outlineScope),
        at = visible.findIndex((row: any) => row.bullet.id === displayId),
        target = at < 0 ? null : visible[at + (action === "previous" ? -1 : 1)]?.bullet;
      if (target)
        focus(target.id, action === "previous" ? target.text.length : 0);
      return;
    }
    if (action === "moveUp" || action === "moveDown") {
      mutate((ns) => moveSibling(ns, id, action === "moveUp" ? -1 : 1));
      setNotice(action === "moveUp" ? "Branch moved up" : "Branch moved down");
      return;
    }
    if (action === "complete") {
      mutate((ns) =>
        ns.map((n) =>
          n.id === id
            ? {
                ...n,
                taskState: n.taskState === "DONE" ? "TODO" : "DONE",
              }
            : n,
        ),
      );
      return;
    }
    if (action === "toggleCollapse") {
      mutate((ns) => {
        const hasChildren = (index(ns).children.get(id) || []).length > 0;
        return hasChildren
          ? ns.map((n) =>
              n.id === id ? { ...n, collapsed: !n.collapsed } : n,
            )
          : ns;
      });
      return;
    }
    if (action === "expandBranch" || action === "collapseBranch") {
      mutate(ns => {
        const branch = descendants(ns, id);
        return ns.map(node => branch.has(node.id) ? { ...node, collapsed: action === "collapseBranch" } : node);
      });
      if (action === "collapseBranch") setEditing(null);
      return;
    }
    if (action === "zoomIn") {
      setTab("notes");
      setScope(id);
      setEditing(null);
      setSearch("");
      return;
    }
    if (action === "zoomOut") {
      if (outlineScope) {
        setTab("notes");
        setScope(
          index(docRef.current!.tables.bullets).byId.get(outlineScope)?.parentId ||
            null,
        );
      }
      setEditing(null);
      return;
    }
    if (action === "indent" || action === "outdent") {
      const byId=index(docRef.current!.tables.bullets).byId;
      const visibleSources=renderedIds?new Set(renderedIds.map(key=>byId.get(key)?.mirrorSourceId||key)):null;
      const roots = [...targets].filter(target => {
        const parent = index(docRef.current!.tables.bullets).byId.get(target)?.parentId;
        return parent === null || parent === undefined || !targets.has(parent);
      });
      mutate((ns) => {
        let out = ns;
        for (const target of roots) {
          const node = index(out).byId.get(target);
          if (!node || node.mirrorRootId) continue;
          if (action === "outdent" && tab === "calendar" && node.parentId === outlineScope) continue;
          out = action === "indent" ? indent(out,target,visibleSources) : outdent(out,target);
        }
        return out;
      });
      if (roots.some(target => index(docRef.current!.tables.bullets).byId.get(target)?.mirrorRootId)) setNotice('Mirror roots stay anchored — open the source to move them.');
      return;
    }
    if (action === "enter") {
      const calendarNode = index(docRef.current!.tables.bullets).byId.get(id);
      // Enter on an empty daily bullet must not move it beside its date.
      if (tab === "calendar" && calendarNode?.parentId === outlineScope && !calendarNode.text && !(index(docRef.current!.tables.bullets).children.get(id) || []).length) return;
      const newId = crypto.randomUUID();
      const atStart = start === 0 && end === 0 && !!docRef.current!.tables.bullets.find(n => n.id === id)?.text.length;
      mutate((ns) => {
        const source=ns.find(n=>n.id===id)!;
        const splitNodes=split(instance?ns.map(n=>n.id===id?{...n,collapsed:instance.collapsed}:n):ns,id,start,end,newId);
        return instance?splitNodes.map((n:Node)=>n.id===id?{...n,collapsed:source.collapsed}:n):splitNodes;
      });
      commandFocus(docRef.current!.tables.bullets.some(n => n.id === newId)
        ? (atStart ? id : newId) : id, 0);
    }
    if (action === "merge") {
      try {
        const current = docRef.current!,
          ns = current.tables.bullets as Node[];
        const targetBullet = ns.find(n => n.id === id);
        if (targetBullet?.blockStyle === 'divider' && !targetBullet.text.trim()) {
          command('deleteDivider', id, start, end);
          return;
        }
        const previousAt=renderedIds?.indexOf(displayId);
        const previousId=previousAt===undefined?undefined:previousAt>0?sourceId(ns,renderedIds![previousAt-1]):null;
        const firstVisible = previousAt === 0 || (previousAt === undefined && rows(ns, outlineScope)[0]?.bullet.id === id);
        if (firstVisible && targetBullet && !instance?.mirrorSourceId && !targetBullet.text.trim() &&
            targetBullet.kind === 'NOTE' && !targetBullet.mindmap && !targetBullet.journalDate &&
            !index(ns).children.get(id)?.length && !current.tables.media.some(m => m.bulletId === id) &&
            !current.tables.decks.some(d => d.rootId === id)) {
          remove(id);
          const nextId = renderedIds?.[1] ?? (renderedIds ? undefined : rows(ns, outlineScope)[1]?.bullet.id);
          if (nextId && !working) focus(nextId, 0);
          return;
        }
        const result = merge(ns, id, outlineScope, previousId);
        if (result) {
          const withMedia = {
            ...current,
            tables: {
              ...current.tables,
              media: current.tables.media.map((m) =>
                m.bulletId === id ? { ...m, bulletId: result.id } : m,
              ),
            },
          };
          commit(withNodes(withMedia, result.nodes));
          commandFocus(result.id, result.caret);
        }
      } catch (e) {
        showError(e);
      }
    }
  };
  const pasteAsOutline = (
    id: string,
    start: number,
    end: number,
    value: ClipboardInput,
  ) => {
    try {
      const instance=docRef.current!.tables.bullets.find(n=>n.id===id),mirrorRoot=instance?.mirrorRootId;
      id=sourceId(docRef.current!.tables.bullets,id);
      const { lines, format } = parseClipboard(value);
      const newIds = Array.from(
        { length: Math.max(0, lines.length - 1) },
        () => crypto.randomUUID(),
      );
      const pasted: { result: ReturnType<typeof pasteOutline> } = {
        result: null,
      };
      mutate((ns) => {
        pasted.result = pasteOutline(ns, id, start, end, lines, newIds);
        return pasted.result?.nodes || ns;
      });
      if (pasted.result) {
        if (pasted.result.lastId === id && editor.current && !editor.current.isDestroyed) {
          const updated = docRef.current!.tables.bullets.find(n => n.id === id) as Node;
          editor.current.commands.setContent(toEditor(updated), { emitUpdate: false });
          editor.current.commands.setTextSelection(pasted.result.caret + 1);
        }
        focus(mirrorRoot?(docRef.current!.tables.bullets.find(n=>n.mirrorRootId===mirrorRoot&&n.mirrorSourceId===pasted.result?.lastId)?.id||pasted.result.lastId):pasted.result.lastId, pasted.result.caret);
        setNotice(`${format} pasted · ${pasted.result.count} bullet${pasted.result.count === 1 ? "" : "s"}`);
      }
    } catch (e) {
      showError(e);
    }
  };
  const onMove = (id: string, target: string, zone: string) => {
    const ns=docRef.current!.tables.bullets,from=ns.find(n=>n.id===id),to=ns.find(n=>n.id===target);
    if(from?.mirrorSourceId&&from.mirrorRootId!==id)id=from.mirrorSourceId;
    if(to?.mirrorSourceId&&(zone==='inside'||to.mirrorRootId!==target))target=to.mirrorSourceId;
    const moved=mutate((ns) => {
      const idx = index(ns),
        t = idx.byId.get(target),
        parent = zone === "inside" ? target : t.parentId,
        siblings = (idx.children.get(parent) || []).filter(
          (n: Node) => n.id !== id,
        ),
        at =
          zone === "inside"
            ? siblings.length
            : siblings.findIndex((n: Node) => n.id === target) +
              (zone === "after" ? 1 : 0);
      return move(ns, id, parent, at).map((n: Node) =>
        n.id === parent ? { ...n, collapsed: false } : n,
      );
    });
    if(moved)setNotice("Branch moved");
  };
  const backup = async (android = false) => {
    setWorking(true);
    try {
      await flush();
      const blob = await archive(docRef.current!, assets, android);
      download(
        blob,
        `RemoNook-Web-W1-${android ? "Android" : "Full"}-${new Date().toISOString().slice(0, 10)}.remo.zip`,
      );
      setNotice("Backup downloaded");
    } catch (e) {
      showError(e);
    } finally {
      setWorking(false);
    }
  };
  const importBackup = async (file: File) => {
    setWorking(true);
    try {
      await flush();
      if (failed.current)
        throw Error("Save or export current edits before restoring");
      const prepared = await parseArchive(file);
      setRestore(prepared);
      setDialog("restore");
    } catch (e) {
      showError(e);
    } finally {
      setWorking(false);
    }
  };
  const applyRestore = async (prepared: NonNullable<typeof restore>) => {
    setWorking(true);
    try {
      await flush();
      if (failed.current) throw Error("Current changes could not be saved");
      const restoredAssets=new Map(prepared.assets);
      if(cloudUser&&[...restoredAssets.keys()].some(isBookPath))throw Error('This backup contains device-local book originals. Restore it in a device-only workspace, or add the originals to your account through Bookshelf.');
      for(const [path,blob]of restoredAssets)if(isBookPath(path)){if(!await restoreLocalBook(prepared.doc,storageAccountKey(),path,blob))throw Error("A book original in this backup has no matching bookshelf entry. The current notes were kept.");restoredAssets.delete(path);}
      for(const [path,blob]of prepared.assets){const match=path.match(/^articles\/([a-f0-9]{64})\.json$/);if(match){await cacheArticle(articleAccount(cloudUser?.uid),match[1],blob,!!cloudUser);restoredAssets.delete(path);}}
      if(cloudUser){if(!navigator.onLine)throw Error('Reconnect to restore saved webpages to your account. Your backup and current notes are unchanged.');await uploadCachedArticles(cloudUser,articleSnapshotHashes(prepared.doc));}
      const restoredDoc = {
        ...prepared.doc,
        web: { ...prepared.doc.web, deviceId: persisted.current!.web.deviceId },
      };
      const next = await save(
        persisted.current,
        restoredDoc,
        "restore",
        restoredAssets,
        true,
      );
      persisted.current = next;
      docRef.current = next;
      dirty.current = false;
      setDoc(next);
      setAssets(restoredAssets);
      assetsRef.current = restoredAssets;
      pendingAssets.current.clear();
      history.current = { undo: [], redo: [] };pageHistory.clear();
      setScope(null);
      setEditing(null);
      setRestore(null);
      setDialog(null);
      setStatus("Saved on this device");
      setNotice(
        "Backup restored. A pre-restore recovery snapshot is available.",
      );
    } catch (e) {
      showError(e);
    } finally {
      setWorking(false);
    }
  };
  const prefs = (key: string, value: any) => {
    const current = docRef.current!;
    commit({
      ...current,
      preferences: {
        ...current.preferences,
        appearance: { ...current.preferences.appearance, [key]: value },
      },
    });
  };
  const editorPrefs = (key: string, value: any) => {
    const current = docRef.current!;
    commit({
      ...current,
      preferences: {
        ...current.preferences,
        editor_tools: { ...current.preferences.editor_tools, [key]: value },
      },
    });
  };
  // Retire existing saved folder permissions, not the user's files or offline notes.
  useEffect(() => { void retireLegacyFolderSync(storageAccountKey()).catch(() => {
    // Legacy connection cleanup must never block loading or editing notes.
  }); }, []);
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) void flush();
    };
    const before = (e: BeforeUnloadEvent) => {
      if (dirty.current || deviceStatus.get() === "Saving…") {
        void flush();
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", before);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", before);
    };
  }, [deviceStatus]);
  useEffect(()=>{if(!doc)return;const ids=snapshotIndex(doc.tables.bullets).byId;for(const pane of views.panes)if(pane.scope&&!ids.has(pane.scope))views.update(pane.id,{scope:null,search:'',back:pane.back.filter(id=>id===null||ids.has(id)),forward:pane.forward.filter(id=>id===null||ids.has(id))});},[doc?.tables.bullets,views.panes]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const unbind=bindWorkspaceShortcuts(window,{
      command:()=>{if(viewTimer.current)publishView(true);setMenu(null);setViewMenu(false);setDialog(value=>value==='jump'?null:'jump');},
      save:()=>void flush(),sidebar:toggleSidebar,pane:()=>openPane(),
      panePrev:()=>{if(tab!=='notes'||editing)return;setEditing(null);views.switchPane(-1);},
      paneNext:()=>{if(tab!=='notes'||editing)return;setEditing(null);views.switchPane(1);},
      paneClose:()=>{if(tab!=='notes'||editing||views.panes.length<2)return;setEditing(null);views.close(views.activePane);},
    });
    const undoKey=(e:KeyboardEvent)=>{
      if(!shortcutAllowed(e)||dialog||overlayStore.getSnapshot().dialog||menu||editing||(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable="true"]')))return;
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='z'){e.preventDefault();undo(e.shiftKey);}
    };
    window.addEventListener('keydown',undoKey);
    return()=>{unbind();window.removeEventListener('keydown',undoKey);};
  }, [editing, dialog, menu, doc, views.panes, views.activePane, tab]);
  readerOpenHandler.current=(hash,unit,id,options)=>{void (async()=>{try{await flush();if(failed.current)throw Error('Save your changes before opening a book.');readerOrigin.current=document.activeElement as HTMLElement|null;setEditing(null);setDialog(null);setReaderTarget({hash,unit,id,...(options?.dailyOnly?{dailyOnly:true}:{})});}catch(e){showError(e);}})();};
  // Board bullets (under "Canvases") open their canvas from Notes.
  useEffect(()=>{if(tab==='notes'&&scope)remember('note',scope)},[tab,scope]);
  useEffect(()=>{if(readerTarget)remember('book',readerTarget.hash)},[readerTarget]);
  const [canvasOpen,setCanvasOpen]=React.useState<{id:string;n:number}|null>(null);
  const canvasRoots=React.useMemo(()=>new Map(Object.values(doc?.web.canvases||{}).filter((b:any)=>!b.removed).map((b:any)=>[b.rootId,b.id])),[doc?.web.canvases]);
  const readingSourceMap=React.useMemo(()=>doc?{...readingSources(doc),...Object.fromEntries(Object.entries(doc.web.bookmarkSources||{}).map(([id,s]:[string,any])=>[id,{kind:"web",bookmarkId:s.bookmarkId,highlightId:s.highlightId||"",url:s.url,snapshotHash:s.snapshotHash,label:s.title||"Web article"}])),
    // Each saved article's and book's own bullet opens it (Library, src/library-outline.mjs).
    ...Object.fromEntries(Object.entries(doc.web.bookmarkNoteRoots||{}).filter(([id])=>doc.web.bookmarks?.[id]&&!doc.web.bookmarks[id].deleted).map(([id,root]:[string,any])=>[root,{kind:"web",bookmarkId:id,highlightId:"",url:doc.web.bookmarks[id].url,label:"Article",chip:true}])),
    ...Object.fromEntries(Object.entries(doc.web.readingNoteRoots||{}).filter(([hash])=>readingBook(doc,hash)).map(([hash,root]:[string,any])=>[root,{hash,unit:readingPosition(doc,readingBook(doc,hash)),id:"",label:"Book",chip:true}]))}:{},[doc?.web.readingHighlights,doc?.tables.media,doc?.web.bookmarkSources,doc?.web.bookmarkNoteRoots,doc?.web.readingNoteRoots,doc?.web.bookmarks,doc?.web.readingBooks,doc?.web.readingProgress]);
  // Every bookmark and book gets its bullet (new ones under Library).
  const readingSourceValue=React.useMemo(()=>({sources:readingSourceMap,open:openReader,openWeb:(id:string,highlight:string,snapshotHash?:string)=>{setEditing(null);setBookmarkTarget({id,highlight,snapshotHash});setTab("bookmarks");}}),[readingSourceMap,openReader]);
  if (!doc)
    return (
      <div className="startup">
        <div className="brand">
          <RemoLogo/>RemoNook
        </div>
        <p>{fatal ? error : "Opening your notes…"}</p>
      </div>
    );
  const nodes = doc.tables.bullets as Node[],
    idx = snapshotIndex(nodes),
    calendarDay = idx.byId.get(`journal-${calendarDate}`),
    calendarMonth = idx.byId.get(calendarDay?.parentId),
    calendarYear = idx.byId.get(calendarMonth?.parentId),
    calendarRoot = idx.byId.get(calendarYear?.parentId),
    calendarReminders = tab==='calendar'?calendarEvents(doc):[],
    current = idx.byId.get(scope),
    ancestors: Node[] = [];
  let ancestor = current;
  while (ancestor) {
    ancestors.push(ancestor);
    ancestor = idx.byId.get(ancestor.parentId);
  }
  ancestors.reverse();
  const visibleAncestors = ancestors.length > 6 ? [ancestors[0], ...ancestors.slice(-5)] : ancestors;
  const selected = idx.byId.get(editing),
    menuNode = idx.byId.get(menu),
    ap = doc.preferences.appearance,
    showCompleted = doc.preferences.editor_tools?.showCompleted !== false,
    disabled = working || failed.current;
  const activePage=tab==='notes'&&!views.active.search?idx.byId.get(pageScope(idx,views.active.scope)):null;
  const tabLabel=(t:WorkspaceTab)=>{
    const pane=t.panes.find(p=>p.id===t.activePane)||t.panes[0],node=pane.scope?idx.byId.get(pane.scope):null;
    const extra=t.panes.length>1?` · ${t.panes.length} panes`:'';
    if(pane.search)return {title:`Search “${pane.search}”`,icon:'search',detail:'Search'+extra};
    if(!pane.scope)return {title:'Notes',icon:'home',detail:'Notes home'+extra};
    if(!node)return {title:'Removed note',icon:'trash',detail:'This note was deleted. Open the tab to return to Notes.'};
    const title=navigationTitle(node.text||'');
    const path:string[]=[];let at=node.parentId?idx.byId.get(node.parentId):undefined;const seen=new Set<string>();
    while(at&&!seen.has(at.id)&&path.length<3){seen.add(at.id);path.unshift(navigationTitle(at.text||''));at=at.parentId?idx.byId.get(at.parentId):undefined;}
    return {title,icon:isPage(node)?'page':'notes',detail:(path.length?path.join(' › '):'Notes')+extra};
  };
  const tabSwitch=async()=>{try{await flush();if(failed.current)throw Error('Saving needs attention before changing tabs.');}catch(e){showError(e);return false;}setEditing(null);return true;};
  const canUndo=isPage(activePage)?pageHistory.can(activePage.id):history.current.undo.length>0;
  const canRedo=isPage(activePage)?pageHistory.can(activePage.id,true):history.current.redo.length>0;
  const paneCompleted = tab === "notes" && views.panes.length > 1 ? (views.active.completed ?? showCompleted) : showCompleted;
  const menuTargets = menuNode ? [...bulletTargets(menuNode.id)].map(id => idx.byId.get(id)).filter(Boolean) : [];
  const menuListStyle = new Set(menuTargets.map(node => node.listType)).size > 1 ? '' : menuNode?.listType;
  const menuBulletKind = new Set(menuTargets.map(node => node.kind)).size > 1 ? '' : menuNode?.kind;
  const starred: string[] = Array.isArray(doc.web.starredNodes) ? doc.web.starredNodes : [],
    savedSearches: string[] = Array.isArray(doc.web.starredSearches) ? doc.web.starredSearches : [];
  // Adding at the top of a view's outline: a flashcard in Study Desk, a mindmap in Mindmaps, an entry
  // for the shown day in Calendar; Bookmarks and Bookshelf add through their own libraries.
  const addInView = () => {
    if(tab==='calendar'){const id=addCalendarBullet(calendarDate);const parent=docRef.current!.tables.bullets.find(n=>n.id===id)?.parentId;setOutlineScopes(value=>({...value,calendar:parent||null}));return;}
    if(tab==='study'||tab==='mindmap'){const id=crypto.randomUUID();mutate(ns=>[...ns,bullet(id,{kind:tab==='study'?'QUESTION':'NOTE',mindmap:tab==='mindmap',position:Math.max(-1,...ns.filter(n=>!n.parentId).map(n=>n.position))+1})]);focus(id,0);return;}
    setViewOutlines(value=>({...value,[tab]:false}));setNotice(tab==='bookmarks'?'Add a link in the bookmark library.':'Add a PDF or EPUB in the bookshelf.');
  };
  // Opens a bullet on its page in the view it belongs to, with the cursor in it.
  const revealBullet = (id: string) => {
    const current=docRef.current!,n=current.tables.bullets.find(x=>x.id===id);if(!n)return;
    if (isPage(n) || isPageBody(n)) {
      navigateTo(pageScope(snapshotIndex(current.tables.bullets), id));
      return;
    }
    const to=outlineDestination(current,id),parent=n.parentId||null;
    setDialog(null);setSearch('');setTab(to);
    if(to==='notes')setScope(parent);
    else{setViewOutlines(value=>({...value,[to]:true}));setOutlineScopes(value=>({...value,[to]:parent&&outlineDestination(current,parent)===to?parent:null}));}
    setTimeout(()=>focus(id,0),80);
  };
  const navigateTo = (id: string | null) => {
    const current=docRef.current!;
    if (id) id=pageScope(snapshotIndex(current.tables.bullets),id);
    const destination=id?outlineDestination(current,id):'notes';
    if(destination==='notes'&&id){
      const background=Date.now()-newTabClick.current<1000;newTabClick.current=0;
      if(background){
        const title=navigationTitle(snapshotIndex(current.tables.bullets).byId.get(id)?.text||'');
        const text=emojiPlainText(title,new Map(current.tables.emojis.map(e=>[e.token,e])));
        views.tabs.open(id,true);setTabNotice({id:Date.now(),text:`Opened “${text}” in a new tab`});setDialog(null);return;
      }
      const open=views.tabs.find(id),here=views.tab;
      if(open&&open.id!==here.id){
        // A note that is already open jumps to its tab; an untouched new tab is not kept.
        const blank=!here.pinned&&here.panes.length===1&&here.panes[0].scope===null&&!here.panes[0].search&&!here.panes[0].back.length;
        views.tabs.select(open.id);if(blank)views.tabs.discard(here.id);
        setTab('notes');setEditing(null);setDialog(null);return;
      }
      if(here.pinned&&scope!==id){views.tabs.open(id);setTab('notes');setEditing(null);setDialog(null);return;}
    }
    setTab(destination);
    if(destination==='notes')setScope(id);
    else{setViewOutlines(value=>({...value,[destination]:true}));setOutlineScopes(value=>({...value,[destination]:id}));}
    setEditing(null);setSearch('');setDialog(null);
  };
  const openStudySource = (id: string|null) => {
    const source = id ? readPageCardSource(readCurrentNode(id)?.pageCardSource) : null;
    if (source && isPage(readCurrentNode(source.pageId))) {
      navigateTo(source.pageId);
      setPageSource(source);
    } else {
      navigateTo(id);
    }
  };
  const menuCollection = menuNode ? childCollectionView(doc,menuNode.id) : null;
  const theme = resolveWorkspaceTheme(ap.theme, systemDark);
  const style: React.CSSProperties = {
    "--workspace-accent": resolveWorkspaceAccent(ap.accent, theme, ap.accentCustom as string|undefined),
    "--reading-size": `${ap.size || 16}px`,
    "--outline-line-height": `${(ap.size || 16) * (ap.density === "compact" ? 1.38 : 1.5)}px`,
    "--reading-font": resolveReadingFont(ap.font).family,
  } as React.CSSProperties;
  const openDiagram=(target:DiagramTarget)=>{if(disabled)return;setMenu(null);setEditing(null);setDiagramTarget({...target,id:sourceId(docRef.current!.tables.bullets,target.id)});};
  const openDrawing=(id:string,mediaId?:string)=>{if(disabled)return;setMenu(null);setEditing(null);setDrawingTarget({id:sourceId(docRef.current!.tables.bullets,id),mediaId,account:storageAccountKey()});};
  const saveDrawing=(blob:Blob,title:string)=>{
    const target=drawingTarget,current=docRef.current;
    if(!target||target.account!==storageAccountKey()||!current||disabled||failed.current)throw Error('Saving is unavailable. Your drawing is still open; retry when saving is available.');
    if(!current.tables.bullets.some(n=>n.id===target.id))throw Error('The destination note was removed. Your drawing is still open.');
    if(blob.size>2*1024*1024)throw Error('Drawings must fit within 2 MB.');
    const id=crypto.randomUUID(),fileName=id+'.png',nextAssets=new Map(assetsRef.current);nextAssets.set('media/'+fileName,blob);checkAttachmentBudget(nextAssets);
    const item={id,bulletId:target.id,fileName,mimeType:'image/png',sourceUrl:'',credit:title+'.excalidraw.png',licenseUrl:''};
    pendingAssets.current.set('media/'+fileName,blob);assetsRef.current=nextAssets;setAssets(nextAssets);
    commit(withNodes({...current,tables:{...current.tables,media:[...current.tables.media,item]}},current.tables.bullets as Node[]));setDrawingTarget(null);setNotice('Drawing added to your note.');
  };
  /** Crop: the cropped picture becomes a new file, and the same attachment row points at it (one undoable step; the original stays for undo). */
  const cropMedia=(mediaId:string,blob:Blob)=>{
    const current=docRef.current;if(!current||disabled||failed.current)throw Error('Saving is unavailable. Try again when saving is available.');
    if(blob.size>2*1024*1024)throw Error('The cropped picture is larger than 2 MB. Choose a smaller area.');
    const mimeType=blob.type==='image/jpeg'?'image/jpeg':'image/png',fileName=crypto.randomUUID()+'.'+extensionFor(mimeType),next=replaceMediaFile(current,mediaId,{fileName,mimeType});
    const nextAssets=new Map(assetsRef.current);nextAssets.set('media/'+fileName,blob);checkAttachmentBudget(nextAssets);
    pendingAssets.current.set('media/'+fileName,blob);assetsRef.current=nextAssets;setAssets(nextAssets);
    commit(withNodes(next,current.tables.bullets as Node[]));setNotice('Picture cropped. Undo brings back the original.');
  };
  const insertNotation = (id: string, diagram: boolean) => {
    const node = docRef.current!.tables.bullets.find(node => node.id === id);
    if (!node || unsupportedFormatting(node as Node)) return;
    const source = diagram ? "```mermaid\nflowchart LR\n  A[Start] --> B[Finish]\n```" : "$E = mc^2$";
    const prefix = node.text ? `${node.text}\n` : "";
    mutate(ns => ns.map(node => node.id === id ? { ...node, text: prefix + source } : node));
    setMenu(null);
    focus(id, prefix.length);
  };
  const renderSidebar=(mobile=false)=>(
      <aside
        className={`sidebar ${mobile ? "mobile-sidebar-content" : sidebarShown ? "" : "collapsed"}`}
        onClickCapture={e=>{newTabClick.current=!mobile&&(e.ctrlKey||e.metaKey)?Date.now():0;}}
        onMouseDown={e=>{if(e.button===1&&(e.target as HTMLElement).closest('button,a'))e.preventDefault();}}
        onAuxClick={e=>{const el=(e.target as HTMLElement).closest<HTMLElement>('button,a');if(mobile||e.button!==1||!el)return;e.preventDefault();el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true}));}}
        aria-hidden={!mobile&&!sidebarShown}
        inert={!mobile&&!sidebarShown}
      >
        <div className="sidebar-inner">
          <div className="sidebar-header sidebar-workspace-row">
            <WorkspaceSwitcher/>
            <button
              className="icon-button sidebar-toggle-btn"
              aria-label={mobile?"Close navigation":"Collapse sidebar"}
              title="Collapse sidebar (Ctrl+\)"
              onClick={()=>mobile?setMobileSidebar(false):toggleSidebar()}
            >
              <Icon name="sidebarCollapse" />
            </button>
          </div>
          <nav aria-label="Main navigation" className="sidebar-nav">
            {([
              ["dashboard", "Dashboard", "dashboard"],
              ["notes", "Notes", "notes"],
              ["pinboard", "Pinboard", "pin"],
              ["inbox", "Inbox", "inbox"],
              ["tasks", "Tasks", "tasks"],
              ["calendar", "Calendar", "calendar"],
              ["habits", "Habits", "sprout"],
              ["study", "Study Desk", "study"],
              ...(libraryShortcuts.length ? [["library"], ...libraryShortcuts] : []),
            ] as string[][]).filter(showShortcut).map(([id, label, icon]) => id === "library" ? <div key={id} className="nav-group-label">Library</div> : (
              <button
                key={id}
                className={tab === id ? "nav-active" : ""}
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  if(id==='pages'){setPagesOpen(true);return;}
                  if(id==='mindmap')setMindmapTarget(null);
                  if(id==='notes'&&tab==='notes'){setScope(null);setSearch('');}
                  if(id==='calendar'||id==='dashboard')startTransition(()=>{setTab(id);setEditing(null);});else{setTab(id);setEditing(null);}
                  void flush();
                }}
              >
                <Icon name={icon} />
                <span>{label}</span>
                {id === "inbox" && (idx.children.get(INBOX_ID)||[]).length>0 && <span className="nav-badge">{(idx.children.get(INBOX_ID)||[]).length}</span>}
                {id === "calendar" && sidebarCounts.reminders > 0 && <span className="nav-badge is-due" title={`${sidebarCounts.reminders} reminders due`}>{sidebarCounts.reminders} due</span>}
                {id === "study" && sidebarCounts.cards > 0 && <span className="nav-badge" title={`${sidebarCounts.cards} cards due`}>{sidebarCounts.cards} {sidebarCounts.cards === 1 ? "card" : "cards"}</span>}
              </button>
            ))}
          </nav>
          <OutlineSidebar pinboard={doc.web.pinboard} onPinboard={()=>{setEditing(null);setTab("pinboard");}} nodes={nodes} scope={scope} starred={starred} savedSearches={savedSearches} search={search} tagSettings={tagSettings} onEditTag={setTagEditor} disabled={disabled} onNavigate={navigateTo} onSearch={query => { navigateTo(null);  setSearch(query); }} onAdd={parent => { setTab("notes"); setScope(parent); setSearch(""); add(parent); }} />
          {features.now !== false && features.calendar !== false && doc&&<NowBar placement="sidebar" doc={doc} disabled={disabled} onChange={update=>{const current=docRef.current!,next=update(current);if(next!==current)commit(next,undefined,false);}} onManage={()=>{setTab('calendar');setEditing(null);setSearch('');}} onOpen={(id,date)=>{setTab('calendar');setCalendarDate(date);setEditing(null);setSearch('');setReminderEditor({id,date});}}/>}
          <SidebarFooter signal={cloud.signal} signedIn={!!cloudUser} failed={failed.current} trashCount={doc.tables.trash.length} onSync={()=>cloud.sync()} onTrash={()=>setDialog("trash")} onSettings={()=>setDialog("settings")} onHelp={()=>setDialog("help")} onShortcuts={()=>setDialog("shortcuts")} onHome={async()=>{await flush();if(failed.current){showError(Error('Save or export your changes before returning home.'));return;}window.location.hash='home';}}/>
        </div>
      </aside>
  );
  return (
    <FeatureProvider value={features}><ViewMemoryContext.Provider value={viewMemory}><NoteMetadataContext.Provider value={{doc,disabled,save:saveTraits,saveAssets:saveTraitsAssets,getAssets:()=>assetsRef.current,scope:storageAccountKey(),studying:tab==='study',openNote:id=>navigateTo(id),trash:ids=>removeMultiple(ids),undo:()=>undo(),properties:id=>openPkm('properties',id),templates:id=>openPkm('templates',id)}}><GoogleTasksProvider key={cloudUser?.uid||'guest'} user={cloudUser} onSignIn={()=>accountAction()}><ReadingSources.Provider value={readingSourceValue}><MusicProvider assets={assets}><GalleryContext.Provider value={{doc,onPreviewDetails:disabled?undefined:async(id,url,details)=>{if(failed.current)throw Error('Saving needs attention. Your details remain in this form.');const next=saveCardDetails(docRef.current!,id,url,details);if(next!==docRef.current)commit(next);await flush();if(failed.current)throw Error('Could not save on this device. Your details remain in this form.');},onAdd:disabled?undefined:id=>{mediaTarget.current=id;imageInput.current?.click();}}}><TableContext.Provider value={disabled?null:(id,text)=>mutate(ns=>ns.map(n=>n.id===id?{...n,text}:n))}><SearchContext.Provider value={{times:doc.web.noteTimes||{}}}><VisualToolsContext.Provider value={disabled?{}:{diagram:openDiagram,drawing:openDrawing,ocr:extractImageText,crop:cropMedia}}>
    <TagSettingsContext.Provider value={tagSettings}><ConnectionContext.Provider value={{nodes,onOpenPane:openPane,onNavigate:id=>navigateTo(id),onTag:tag=>{navigateTo(null);setSearch(tag);},onMirror:mirrorHere,onPinTag:(key,pinned)=>saveTagSetting(key,{pinned:pinned||null})}}>
    <CommandAccess.Provider value={{signedIn:!!cloudUser,meeting:!!cloudUser||!!geminiKeyInUse(),pages:tab==='notes',aiReady:!!research.state}}>
    <EmojiProvider emojis={doc.tables.emojis} assets={assets} animate={doc.preferences.appearance.animateEmojis !== false} onInsert={async (item, id, start, end) => {
      emojiTarget.current = { id, start, end };
      await chooseEmoji(item, true);
    }}>
    <div className="app" data-theme={theme} data-mode={workspaceThemes.find(option=>option.id===theme)?.mode||"light"} data-area-colors={ap.areaColors==="off"?"off":"on"} data-density={ap.density==="compact"?"compact":"comfortable"} data-buttons={ap.buttons==="ink"?"ink":"accent"} data-headings={ap.headings==="sans"?"sans":"serif"} data-contrast={ap.contrast==="high"?"high":"standard"} data-page={tab} data-outline={dedicatedOutline} data-editing={!!selected && (tab==='notes'||tab==='calendar'||tab==='pinboard'||dedicatedOutline)} style={style}>
      <SharedTasks key={storageAccountKey()} user={activeLocalWorkspace()?null:cloudUser} Dialog={Dialog}>
      {renderSidebar()}
      {pagesOpen&&<Dialog title="Pages" className="pages-dialog" onClose={()=>setPagesOpen(false)}>
        <PageDirectory doc={doc} disabled={disabled||failed.current}
          open={id=>{setPagesOpen(false);setTab('notes');setEditing(null);setSearch('');views.navigate(views.activePane,id);}}
          create={()=>{setPagesOpen(false);setTab('notes');createPage(views.activePane,null);}}/>
      </Dialog>}
      {mobileSidebar&&<Dialog title="Navigation" className="mobile-sidebar-dialog" onClose={()=>setMobileSidebar(false)}><div onClick={event=>{if((event.target as HTMLElement).closest('.sidebar-nav button,.outline-sidebar>button,.outline-sidebar .sidebar-tag,.outline-sidebar .sidebar-tag-more,.sidebar-footer [aria-label="Settings"],.sidebar-footer [aria-label^="Trash"],.sidebar-help-menu [role="menuitem"]'))setMobileSidebar(false);}}>{renderSidebar(true)}</div></Dialog>}

      {isDesktop()&&<DesktopUpdate flush={flush}/>}
      {isMobileApp()&&<AndroidUpdate/>}
      {doc&&<BreakOverlay doc={doc} storageKey={storageAccountKey()} disabled={disabled} onChange={update=>{const current=docRef.current!,next=update(current);if(next!==current)commit(next,undefined,false);}}/>}
      {isApp()&&<LocalSyncPairing/>}
      <main ref={sidebarMotion.mainRef}>
        <header className={`topbar${scope ? " has-scope" : ""}${tab==='notes'&&views.tabs.list.length>1 ? " has-tabs" : ""}`}>
<button className="icon-button mobile-sidebar-trigger" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={mobileSidebar} onClick={()=>{setEditing(null);setMobileSidebar(true);}}><Icon name="sidebar" size={18}/></button>
          <button
            className={`icon-button sidebar-toggle-btn topbar-sidebar-toggle ${sidebarShown ? "is-open" : "is-collapsed"}`}
            aria-label={sidebarShown ? "Collapse sidebar" : "Expand sidebar"}
            title={sidebarShown ? "Collapse sidebar (Ctrl+\\)" : "Expand sidebar (Ctrl+\\)"}
            onClick={toggleSidebar}
          >
            <Icon name={sidebarShown ? "sidebarCollapse" : "menu"} />
          </button>
          {/* Phones have no sidebar: the workspace switcher sits at the start of the top bar. */}
          <div className="mobile-workspace"><WorkspaceSwitcher/></div>
          {dedicatedOutline&&outlineScopes[tab]&&<button className="icon-button outline-back" aria-label="Go to parent" title="Go to parent" onClick={()=>{const parent=idx.byId.get(outlineScopes[tab]!)?.parentId;setOutlineScopes(value=>({...value,[tab]:parent&&outlineDestination(docRef.current!,parent)===tab?parent:null}));setEditing(null);}}><Icon name="back" size={16}/></button>}
          {tab === "notes" && scope && <button className="icon-button outline-back" aria-label="Go to parent" title="Go to parent" onClick={() => navigateTo(current?.parentId || null)}><Icon name="back" size={16} /></button>}
          {tab === "notes" && views.panes.length > 1 && <><button className="icon-button" aria-label="Pane back" title="Pane back" disabled={!views.active.back.length} onClick={() => { views.history(views.activePane); setEditing(null); }}><Icon name="back" size={16} /></button><button className="icon-button" aria-label="Pane forward" title="Pane forward" disabled={!views.active.forward.length} onClick={() => { views.history(views.activePane, true); setEditing(null); }}><Icon name="forward" size={16} /></button></>}
          <div className="breadcrumbs" ref={breadcrumbs}>
            {dedicatedOutline && outlineScopes[tab] ? (()=>{
              // Zoomed into a view's outline: the view, then the path down to this bullet.
              const path:any[]=[];let at=idx.byId.get(outlineScopes[tab]!);const seen=new Set<string>();
              while(at&&!seen.has(at.id)){seen.add(at.id);path.unshift(at);at=at.parentId?idx.byId.get(at.parentId):undefined;}
              const label=({study:'Study Desk',calendar:'Calendar',mindmap:'Mindmaps',bookmarks:'Bookmarks',bookshelf:'Bookshelf'} as Record<string,string>)[tab];
              const plain=(t:string)=>String(t||'').replace(/<[^>]*>/g,'').replace(/\[\[([^\]|]*)\|[^\]]+\]\]/g,'$1').trim()||'Untitled';
              return <>
                <button onClick={()=>{setOutlineScopes(value=>({...value,[tab]:null}));setEditing(null);}}><Icon name="notes" size={14}/><span>{label} outline</span></button>
                {path.map((n,i)=><React.Fragment key={n.id}><Icon name="chevron" size={12}/><button aria-current={i===path.length-1?'page':undefined} onClick={()=>{setOutlineScopes(value=>({...value,[tab]:n.id}));setEditing(null);}}><EmojiText text={plain(n.text).slice(0,40)}/></button></React.Fragment>)}
              </>;
            })() : tab === "pinboard" ? <button onClick={()=>setTab("pinboard")}><Icon name="pin" size={16}/>Pinboard</button> : tab === "tasks" ? <button onClick={()=>setTab("tasks")}><Icon name="tasks" size={16}/>Tasks</button> : tab === "inbox" ? <button onClick={()=>setTab("inbox")}><Icon name="inbox" size={16}/>Inbox</button> : tab === "canvas" && canvasEnabled ? <button onClick={()=>setTab("canvas")}><Icon name="canvas" size={16}/>Canvas</button> : tab === "feeds" ? <span><Icon name="feeds" size={16}/> Feeds</span> : tab === "bookmarks" ? <button onClick={()=>setTab("bookmarks")}><Icon name="bookmarks" size={16}/>Bookmarks</button> : tab === "bookshelf" ? <button onClick={()=>setTab('bookshelf')}><Icon name="bookshelf" size={16}/>Bookshelf</button> : tab === "dashboard" ? <button onClick={()=>setTab('dashboard')}><Icon name="dashboard" size={15}/>Dashboard</button> : tab === "habits" ? <button onClick={()=>setTab('habits')}><Icon name="sprout" size={15}/>Habits</button> : tab === "study" ? <button onClick={() => setTab("study")}><Icon name="study" size={16} />Study Desk</button> : tab === "mindmap" ? <button onClick={() => setTab("mindmap")}><Icon name="mindmap" size={16}/>Mindmap</button> : tab === "calendar" ? (
              <>
                <button onClick={() => navigateTo(calendarRoot?.id || null)}>
                  <Icon name="calendar" size={14} />
                  <span>Calendar</span>
                </button>
                <Icon name="chevron" size={12} />
                <button onClick={() => navigateTo(calendarYear?.id || null)}>
                  {parseLocalDate(calendarDate).getFullYear()}
                </button>
                <Icon name="chevron" size={12} />
                <button onClick={() => navigateTo(calendarMonth?.id || null)}>
                  {parseLocalDate(calendarDate).toLocaleDateString("en-US", { month: "short" })}
                </button>
                <Icon name="chevron" size={12} />
                <button>{formatDatePill(calendarDate)}</button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setScope(null);
                    setEditing(null);
                  }}
                >
                  <Icon name="home" size={16} />
                  Notes
                </button>
                {visibleAncestors.map((n, i) => (
                  <React.Fragment key={n.id}>
                    {ancestors.length > 6 && i === 1 && <><Icon name="chevron" size={12} /><button aria-label="Find an ancestor page" title={`${ancestors.length - 6} ancestor pages omitted. Search to navigate to any page.`} onClick={() => setDialog("jump")}>…</button></>}
                    <Icon name="chevron" size={12} />
                    <button
                      onClick={() => {
                        setScope(n.id);
                        setEditing(null);
                      }}
                    >
                      <EmojiText text={n.text || "Untitled"} />
                    </button>
                  </React.Fragment>
                ))}
              </>
            )}
          </div>
          {/* Tabs sit in the top bar (docs/TABS.md); with two or more they stand in for the breadcrumbs. */}
          <WorkspaceTabs tabs={views.tabs} label={tabLabel} visible={tab==='notes'} beforeSwitch={tabSwitch} notice={tabNotice}
            onShowNotes={()=>{setTab('notes');setMenu(null);setDialog(null);}} onNewTab={()=>setDialog('jump')}/>
          <div className="topbar-right">
            <BackgroundReminders key={'push:'+storageAccountKey()} signedIn={!!cloudUser&&!activeLocalWorkspace()} controls={tab==='calendar'}/><ReminderDelivery key={storageAccountKey()} doc={doc} controls={tab==='calendar'}/><FocusPill doc={doc} disabled={disabled} onChange={update=>{const current=docRef.current!,next=update(current);if(next!==current)commit(next,undefined,false);}} onOpen={()=>{setTab('dashboard');setEditing(null);}}/>
            {(dedicatedOutline||(tab !== "feeds" && tab !== "bookmarks" && tab !== "canvas" && tab !== "tasks" && tab !== "pinboard")) && <SearchBox value={search} onChange={q=>{setSearch(q);setEditing(null);}} nodes={nodes} renderExtra={draft=><><button className="library-search-launch" onClick={()=>{setEditing(null);setLibrarySearch(true);}}>Search local library</button><MeaningSearch meaning={meaning} query={draft} onOpen={revealBullet}/></>} global={views.active.global} onGlobal={all=>{views.update(views.activePane,{global:all});if(all)setTab('notes');}}/>}
            {tab === "notes" && (scope || search.trim()) && <button className={`icon-button star-page ${(search.trim() ? savedSearches.includes(search.trim()) : starred.includes(scope!)) ? "is-starred" : ""}`} aria-label={search.trim() ? (savedSearches.includes(search.trim()) ? "Unstar search" : "Star search") : (starred.includes(scope!) ? "Unstar page" : "Star page")} title={search.trim() ? "Star this search" : "Star this page"} disabled={disabled} onClick={() => search.trim() ? toggleSearchStar() : toggleStar(scope!)}><Icon name="star" size={17} /></button>}
            <button
              className={`icon-button completed-toggle ${paneCompleted ? "is-active" : ""}`}
              title={paneCompleted ? "Hide completed bullets" : "Show completed bullets"}
              aria-label={paneCompleted ? "Hide completed bullets" : "Show completed bullets"}
              aria-pressed={paneCompleted}
              disabled={disabled}
              onClick={() => tab === "notes" && views.panes.length > 1 ? views.update(views.activePane, { completed: !paneCompleted }) : editorPrefs("showCompleted", !paneCompleted)}
            >
              <Icon name="check" />
            </button>
            <button
              className="icon-button"
              title="Undo"
              aria-label="Undo"
              disabled={!canUndo || disabled}
              onClick={() => undo()}
            >
              <Icon name="undo" />
            </button>
            <button
              className="icon-button"
              title="Redo"
              aria-label="Redo"
              disabled={!canRedo || disabled}
              onClick={() => undo(true)}
            >
              <Icon name="redo" />
            </button>
            <button className="icon-button" aria-label="Commands & notes" title={`Commands & notes (${modLabel()} K)`} onClick={()=>{if(viewTimer.current)publishView(true);setMenu(null);setViewMenu(false);setDialog("jump");}}><Icon name="commands" size={17}/></button>
            {dedicatedKind&&<button className={`icon-button outline-view-toggle ${dedicatedOutline?'is-active':''}`} aria-pressed={dedicatedOutline} aria-label="Outline view" title={dedicatedOutline?'Back to the page view':'Show as outline'} onClick={()=>void toggleOutlineView()}><Icon name="notes" size={17}/></button>}
            {doc&&<ViewStats doc={doc} tab={tab} scope={scope} scopeTitle={String(current?.text||'').replace(/<[^>]*>/g,'').trim()} calendarDate={calendarDate} counts={notesFilterCounts} kinds={NOTE_FILTERS as any}/>}
            <button data-guide-help className="icon-button" aria-label="Show me how" title="Show me how" onClick={()=>{setViewMenu(false);setMenu(null);setDialog("help");}}><Icon name="help" size={17}/></button>
            <CloudDeviceSaveIndicator signal={deviceStatus} isPending={()=>!!cloudUser&&(dirty.current||persisted.current?.revision!==cloud.acknowledgedRevision)} cloudSignal={cloud.signal} connected={!!cloudUser} onOpen={()=>{setSettingsPanel('account');setSettingsList(false);setDialog('settings');}}/>
            <WorkspaceOverlaySurface store={overlayStore}>{({viewMenu})=><button className="icon-button" aria-label="Outline options" aria-expanded={viewMenu} title="Outline options" onClick={event => { viewAnchor.current = event.currentTarget; setViewMenu(value => !value); setMenu(null); }}><Icon name="more" /></button>}</WorkspaceOverlaySurface>
            {tab==='notes'&&views.panes.length>1&&<button className="icon-button" aria-label="Close pane" title="Close pane · Alt+W" onClick={()=>{views.close(views.activePane);setEditing(null);}}><Icon name="close" size={16}/></button>}
            {tab==='notes'&&<button className="icon-button" aria-label="New pane" title="New pane · Alt+R" onClick={()=>openPane()}><Icon name="pane" size={17}/></button>}
            <ProfileMenu user={cloudUser} environment={APP_ENV} signal={cloud.signal} onSync={()=>cloud.sync()} onSettings={panel=>{setSettingsPanel(panel);setSettingsList(false);setDialog('settings');}} onSignIn={()=>void accountAction()} onSignOut={()=>void accountAction(true)}/>
          </div>
        </header>
        <IncomingAndroidShare accountLabel={cloudUser?.email||'On this device'} ready={!!doc&&!working&&!failed.current} onSave={async(entry,text,kind,owner)=>{
          if(fatal)throw Error('Saving needs attention before capturing this share.');
          if(failed.current){failed.current=false;setError(null);}
          await flush();if(failed.current||storageAccountKey()!==owner)throw Error('Saving or the destination workspace needs attention.');
          const result=incomingShare(docRef.current!,entry,text,kind);
          if(result.doc!==docRef.current)commit(result.doc);
          await flush();if(failed.current)throw Object.assign(Error('Your share is in the editor but could not be saved. Retry saving; its original remains on this device.'),{captureApplied:true});
          setNotice(kind==='bookmark'?'Saved to Bookmarks. Find it in Library → Bookmarks.':'Saved to Inbox in Notes.');
        }}/>
        {viewHint&&<div className="view-dots" role="status" aria-live="polite">{SWIPE_VIEWS.map(v=><span key={v} className={v===viewHint.view?'is-current':''}>{v===viewHint.view?SWIPE_LABELS[v]:''}</span>)}</div>}
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            {failed.current && !fatal && (
              <button
                onClick={() => {
                  failed.current = false;
                  setError(null);
                  void flush();
                }}
              >
                Retry saving
              </button>
            )}
            <button
              className="icon-button"
              aria-label="Dismiss error"
              onClick={() => setError(null)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        <React.Suspense fallback={<section className="secondary-page" role="status">Opening view…</section>}>
        {tab === "notes" || dedicatedOutline ? (
          <>
            <section className="page-heading page-heading-hidden" aria-hidden="true"><h1>{current?.text||"Notes"}</h1><button className="primary" disabled={disabled} onClick={()=>add()}>Add bullet</button></section>
            {isTagQuery(search)&&!(superEnabled&&superRegistry(doc).byKey.has(tagKey(search.trim())))&&<TagHeader nodes={nodes} tag={search.trim()} settings={tagSettings} disabled={disabled} onEdit={setTagEditor} onFlashcards={ids=>{const set=new Set(ids);if(mutate(ns=>ns.map(n=>set.has(n.id)&&n.kind==='NOTE'?{...n,kind:'QUESTION'}:n)))setNotice(`Made ${ids.length} flashcard${ids.length===1?'':'s'}. Answers are the bullets under each question.`);}} onTag={tag=>{setSearch(tag);}} onClose={()=>setSearch('')}/>}
            {superEnabled&&isTagQuery(search)&&superRegistry(doc).byKey.has(tagKey(search.trim()))?<SupertagPage key={tagKey(search.trim())} tag={search.trim()} assets={assets} onConfigure={id=>setSuperEditor({id})} onOpen={id=>navigateTo(id)}/>:<div className={`notes-panes ${outlinePanes.length===1?'is-single':''}`} aria-label={tab==='notes'?'Notes outline':`${tab} outline`}>
            {outlinePanes.map((pane,i)=>{
              const scoped = idx.byId.get(pageScope(idx, pane.scope));
              const page = tab==='notes'&&!pane.search&&isPage(scoped) ? scoped : null;
              const pageBody = page&&(idx.children.get(page.id)||[]).find(isPageBody);
              return <React.Fragment key={pane.id}><section className={`note-pane ${views.activePane===pane.id?'is-active':''}`} data-pane-id={pane.id} aria-label={`Note pane ${i+1}`} style={{flex:`0 0 ${pane.width}px`}} onPointerDownCapture={()=>{if(views.activePane!==pane.id){views.setActivePane(pane.id);setEditing(null);}}}>
            {tab==='notes'&&views.panes.length>1&&<div className="pane-bar">
             <PaneSearchBar value={pane.search} onChange={q=>views.update(pane.id,{search:q})} label={`Search pane ${i+1}`} onFocus={()=>{if(views.activePane!==pane.id){views.setActivePane(pane.id);setEditing(null);}}}/>
             <button className="icon-button pane-close" aria-label={`Close pane ${i+1}`} title="Close pane" onClick={()=>views.close(pane.id)}><Icon name="close" size={14}/></button>
            </div>}
            {pane.scope===INBOX_ID&&<div className="canvas-open-banner"><span>Decide what comes next for your captures.</span><button onClick={()=>{setEditing(null);setTab('inbox');}}>Process Inbox</button></div>}
            {canvasEnabled&&pane.scope&&canvasRoots.get(pane.scope)&&<div className="canvas-open-banner"><span>This page is a canvas.</span><button onClick={()=>{setCanvasOpen({id:canvasRoots.get(pane.scope!)!,n:Date.now()});setEditing(null);setTab('canvas');}}><Icon name="canvas" size={14}/>Open canvas</button></div>}
            {page && pageBody ? <PageEditor
              key={storageAccountKey()+':'+page.id}
              page={page} body={pageBody} disabled={disabled||failed.current} focusTitle={newPageFocus.current===page.id}
              onTitleFocused={()=>{if(newPageFocus.current===page.id)newPageFocus.current=null;}}
              fontSize={resolvePageFontSize(ap.pageSizes?.[page.id]??ap.pageFontSize)}
              defaultSize={resolvePageFontSize(ap.pageFontSize)}
              onFontSize={size=>{
                const sizes={...docRef.current!.preferences.appearance.pageSizes};
                if(size)sizes[page.id]=size;else delete sizes[page.id];
                prefs("pageSizes",sizes);
              }}
              readBody={()=>readCurrentNode(pageBody.id)?.text}
              onTitle={text=>{try{editPageText(page.id,page.id,text);}catch(error){showError(error);}}}
              onBody={text=>{try{editPageText(page.id,pageBody.id,text);}catch(error){showError(error);}}}
              onImages={files=>{void attachImages(page.id,files);}}
              sourcePassage={pageSource&&pageSource.pageId===page.id&&views.activePane===pane.id?pageSource:undefined}
              onSourceOpened={()=>setPageSource(null)}
              onFlashcard={async(id,question,passage)=>{
                await saveTraits(current=>{
                  const nodes=current.tables.bullets as Node[];
                  const next=pageFlashcard(nodes,snapshotIndex(nodes),page.id,id,question,passage) as Node[];
                  return next===nodes?current:withNodes(current,next);
                });
                setNotice('Flashcard added to Study Desk.');
              }}
              canUndo={pageHistory.can(page.id)} canRedo={pageHistory.can(page.id,true)}
              onUndo={redo=>undoPage(page.id,redo)}
              tools={<details className="page-popover"><summary>Details</summary><div className="page-popover-menu">
                <button type="button" disabled={disabled} onClick={()=>openPkm('properties',page.id)}>Properties</button>
                <button type="button" disabled={disabled} onClick={()=>openPkm('save-template',page.id)}>Save as template</button>
                <CitationTools id={page.id}/>
                <button type="button" disabled={disabled} onClick={()=>toggleStar(page.id)}>{doc.web.starredNodes?.includes(page.id)?'Unstar page':'Star page'}</button>
                {(idx.children.get(page.id)||[]).filter((child:Node)=>!isPageBody(child)).map((child:Node)=>
                  <button type="button" key={child.id} onClick={()=>{views.navigate(pane.id,child.id);setEditing(null);}}>{child.text.trim()||'Untitled note'}</button>)}
              </div></details>}
              attachments={<MediaContent nodeId={page.id} text="" media={doc.tables.media} assets={assets}
                onRemove={disabled?undefined:removeMedia} onResize={disabled?undefined:resizeMedia} onOcclude={disabled?undefined:setOcclusionImage}/>}
            /> : page ? <section className="secondary-page" role="status">The page body is unavailable.</section>
            : dedicatedOutline&&!pane.scope&&notesFilterRoots&&!notesFilterRoots[pane.id]?.length?<div className="notes-filter-empty"><p>No {({study:'study notes',notes:'notes',calendar:'calendar entries',flashcards:'flashcards',mcqs:'MCQs',mindmaps:'mindmaps',bookmarks:'bookmark notes',docs:'PDF or EPUB notes'} as Record<string,string>)[notesFilter]} yet.</p>{!disabled&&<button className="primary" onClick={addInView}>{({study:'Add a flashcard',calendar:"Add an entry for this day",mindmap:'Add a mindmap',bookmarks:'Open the bookmark library',bookshelf:'Open the bookshelf'} as Record<string,string>)[tab]}</button>}</div>:<OutlineView
              onVisibleRows={ids=>reportOutlineRows(tab+':'+pane.id,ids)}
              rootIds={notesFilterRoots?.[pane.id]||null}
              excludedIds={notesFilter==='notes'&&!pane.scope&&!pane.search?ordinaryProjection?.excluded:undefined}
              nodes={pane.id==='main'?nodes:paneSnapshot(nodes,pane.collapsed)}
              positionKey={tab+":"+pane.id}
              scope={pane.global&&pane.search?null:pane.scope}
              search={pane.search}
              showCompleted={pane.completed??showCompleted}
              readingSize={ap.size || 16}
              onImages={(id, files) => { void attachImages(id, files); }}
              onImageDrop={(id, image) => { void attachImages(id, image); }}
              onRemoveMedia={removeMedia}
              onResizeMedia={resizeMedia}
              onOccludeMedia={setOcclusionImage}
              editing={views.activePane===pane.id?editing:null}
              caret={caret}
              disabled={disabled}
              assets={assets}
              media={doc.tables.media}
              onCreatePage={tab==='notes'?parentId=>createPage(pane.id,parentId):undefined}
              onAdd={(parentId) => {
                const target=parentId===undefined?pane.scope:parentId;
                if(!dedicatedOutline||target){add(target);return;}
                addInView();
              }}
              onEdit={(id) => {
                views.setActivePane(pane.id);
                const target=id&&idx.byId.get(id);
                if(id&&(isPage(target)||isPageBody(target))){
                  views.navigate(pane.id,pageScope(idx,id));setEditing(null);
                }else if (id) focus(id);
                else setEditing(null);
              }}
              onZoom={(id) => {
                views.setActivePane(pane.id);if(dedicatedOutline)setOutlineScopes(value=>({...value,[tab]:id}));else views.navigate(pane.id,pageScope(idx,id));setEditing(null);
              }}
              onMindmap={(id)=>{setViewOutlines(value=>({...value,mindmap:false}));setMindmapTarget(id);setTab('mindmap');setEditing(null);}}
              onOpenPane={openPane}
              onToggle={id=>{if(pane.id==='main')mutate(ns=>ns.map(n=>n.id===id?{...n,collapsed:!n.collapsed}:n));else views.update(pane.id,{collapsed:{...pane.collapsed,[id]:!(pane.collapsed[id]??idx.byId.get(id)?.collapsed)}});}}
              onChange={changeBulletContent}
              onEditorChange={changeEditorContent}
              readCurrentNode={readCurrentNode}
              onCommand={(action,id,start,end,selectedIds)=>{if(pane.id!=='main'&&['toggleCollapse','expandBranch','collapseBranch'].includes(action)){const ids=action==='toggleCollapse'?new Set([id]):descendants(nodes,id),collapsed={...pane.collapsed};for(const key of ids)collapsed[key]=action==='toggleCollapse'?!(collapsed[key]??idx.byId.get(key)?.collapsed):action==='collapseBranch';views.update(pane.id,{collapsed});return;}views.setActivePane(pane.id);command(action,id,start,end,selectedIds,pane.id);}}
              onOutlinePaste={pasteAsOutline}
              onReady={(e) => {
                if(views.activePane===pane.id){editor.current=e;setActiveEditor(e);}
              }}
              onMove={onMove}
              onTask={(id) =>
                mutate((ns) =>
                  ns.map((n) =>
                    n.id === id
                      ? {
                          ...n,
                          taskState: n.taskState === "DONE" ? "TODO" : "DONE",
                        }
                      : n,
                  ),
                )
              }
              onMenu={openBulletMenu}
              onDeleteNodes={removeMultiple}
              setNotice={setNotice}
            />}
              {features.connections !== false && <ConnectionPanel id={pane.scope||(views.activePane===pane.id?editing:null)}/>}
            </section>{tab==='notes'&&i<views.panes.length-1&&<PaneDivider onResize={delta=>views.resize(pane.id,views.panes[i+1].id,delta)}/>}</React.Fragment>;})}
            </div>}
            {selected&&<SelectionFormatting editor={activeEditor} disabled={disabled||unsupportedFormatting(selected)} blockStyle={selected.blockStyle||'paragraph'} onBlock={type=>command('block:'+type,selected.id,0,0)} dividerStyle={selected.dividerStyle} dividerColor={selected.dividerColor} onDividerStyle={style=>command('dividerStyle:'+style,selected.id,0,0)} onDividerColor={color=>command('dividerColor:'+color,selected.id,0,0)}/>}
          </>
        ) : tab === "tasks" ? (
          <React.Suspense fallback={<section className="secondary-page" role="status">Opening Tasks…</section>}><TasksView key={storageAccountKey()} storageKey={accountLocalKey('tasks-google-list')} doc={doc} disabled={disabled||failed.current} canUndo={history.current.undo.length>0} canRedo={history.current.redo.length>0} onUndo={redo=>{undo(redo);setEditing(null);}} onOpen={id=>navigateTo(id)} onInbox={()=>{setEditing(null);setTab('inbox');}} onNew={()=>{
            if(disabled||failed.current)throw Error('Saving needs attention before adding a task.');
            const result=startTask(docRef.current!,crypto.randomUUID());commit(result.doc);setTab('notes');setScope(INBOX_ID);setSearch('');focus(result.id,0);
          }} onChange={update=>{
            if(disabled||failed.current)throw Error('Saving needs attention. Your task is unchanged.');
            const current=docRef.current!,next=update(current);if(next!==current)commit(next);
          }}/></React.Suspense>
        ) : tab === "inbox" ? (
          <React.Suspense fallback={<section className="secondary-page" role="status">Opening Inbox…</section>}><InboxView key={storageAccountKey()} user={cloudUser} doc={doc} disabled={disabled||failed.current} canUndo={history.current.undo.length>0} canRedo={history.current.redo.length>0} onUndo={redo=>{undo(redo);setEditing(null);}} onOpen={id=>navigateTo(id)} onCapture={()=>{
            if(disabled||failed.current)throw Error('Resolve the saving error before adding a capture.');
            const result=startInboxCapture(docRef.current!);commit(result.doc);setTab('notes');setScope(INBOX_ID);setSearch('');focus(result.id,0);
          }} onChange={update=>{
            if(disabled||failed.current)throw Error('Saving needs attention. Your capture stays in Inbox.');
            const current=docRef.current!,next=update(current);if(next!==current)commit(next);
          }} onTrash={id=>{
            if(disabled||failed.current)throw Error('Saving needs attention. Your capture stays in Inbox.');
            if(docRef.current!.tables.bullets.find(n=>n.id===id)?.parentId!==INBOX_ID)throw Error('This capture moved or was removed.');
            remove(id);
          }}/></React.Suspense>
        ) : tab === "pinboard" ? (
          <React.Suspense fallback={<section role="status">Opening Pinboard…</section>}><Pinboard key={storageAccountKey()} doc={doc} assets={assets} owner={{methods:ownerMethods(),email:ownerEmail(),confirm:confirmAccountOwner}} saveError={failed.current?error||"Saving needs attention.":undefined} disabled={disabled||failed.current}
            onChange={update=>{if(failed.current)throw Error('Saving needs attention. Your note is kept.');const next=update(docRef.current!);if(next!==docRef.current)commit(next);}}
            onOpen={id=>navigateTo(id)} onEditEnd={()=>setEditing(null)}
            onToggle={id=>commit(togglePinCheck(docRef.current!,id))}
            canUndo={history.current.undo.length>0} canRedo={history.current.redo.length>0} onUndo={undo}
            onImages={(id,files)=>{void attachImages(id,files);}} onDrawing={openDrawing} onDelete={ids=>{removeMultiple(ids);}}
            onVoice={()=>{if(!cloudUser){setNotice('Sign in to record a voice note.');return;}if(failed.current){setNotice('Saving needs attention first.');return;}const id=crypto.randomUUID(),child=crypto.randomUUID(),stamp=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date());const r=createPinnedNote(docRef.current!,{id,title:'Voice note · '+stamp,body:'',checklist:false,pinned:true});commit(withNodes(r.doc,[...r.doc.tables.bullets,bullet(child,{parentId:id,position:0}) as Node]));setDictateTarget({id:child,account:storageAccountKey()});}} onSchedule={id=>command('action:date',id,0,0)}
            onFocusBody={id=>{let cursor=editingRef.current;const ns=docRef.current!.tables.bullets;while(cursor){if(cursor===id)return;cursor=ns.find(n=>n.id===cursor)?.parentId||null;}const child=ns.filter(n=>n.parentId===id).sort((a,b)=>a.position-b.position)[0];if(child)focus(child.id);else add(id);}}
            renderFormat={()=> <React.Suspense fallback={null}><PinboardFormatTools editor={activeEditor} disabled={disabled||!selected||unsupportedFormatting(selected)}/></React.Suspense>}
            onCreate={async(draft,files)=>{
              const owner=storageAccountKey();await flush();if(failed.current||owner!==storageAccountKey())throw Error('Saving needs attention. Your draft is kept.');
              const payload={...draft,title:draft.title||(!draft.body.trim()&&files.length?'Image note':'')};
              createPinnedNote(docRef.current!,payload); // Validate retries before staging any new files.
              let attempt=pinUploadAttempts.current.get(draft.id);
              if(!attempt){attempt={files:[],media:[]};pinUploadAttempts.current.set(draft.id,attempt);}
              const pending=files.filter(file=>!attempt!.files.includes(file));
              if(pending.length){attempt.media.push(...await storeImages(pending));attempt.files.push(...pending);}
              const added=attempt.media.filter(item=>!docRef.current!.tables.media.some(m=>m.id===item.id));
              if(owner!==storageAccountKey())throw Error('The workspace changed. Reopen this draft in its original workspace.');
              const current=docRef.current!,result=createPinnedNote(current,payload);
              const next=added.length?withNodes({...result.doc,tables:{...result.doc.tables,media:[...result.doc.tables.media,...added.map(item=>({...item,bulletId:result.id}))]}},result.doc.tables.bullets as Node[]):result.doc;
              if(next!==current)commit(next);await flush();
              if(failed.current||owner!==storageAccountKey())throw Error('The note could not be saved. Your draft is kept.');
              pinUploadAttempts.current.delete(draft.id);return result.id;
            }}
            renderEditor={id=>{pinboardScope.current=id;return <><OutlineView forceOutline fitContent positionKey="pinboard-editor" nodes={nodes} scope={id} search="" showCompleted readingSize={ap.size||16} editing={editing} caret={caret} disabled={disabled} assets={assets} media={doc.tables.media}
              onEdit={value=>value?focus(value):setEditing(null)} onZoom={navigateTo} onToggle={id=>mutate(ns=>ns.map(n=>n.id===id?{...n,collapsed:!n.collapsed}:n))}
              onChange={changeBulletContent} onEditorChange={changeEditorContent} readCurrentNode={readCurrentNode} onCommand={command} onOutlinePaste={pasteAsOutline}
              onReady={e=>{editor.current=e;setActiveEditor(e);}} onMove={onMove} onTask={id=>mutate(ns=>ns.map(n=>n.id===id?{...n,taskState:n.taskState==='DONE'?'TODO':'DONE'}:n))}
              onMenu={(id,anchor,selected)=>{setMenu(id);menuAnchor.current=anchor||null;menuSelection.current=selected||[id];}} onAdd={parent=>add(parent===undefined?id:parent)} onDeleteNodes={removeMultiple}
              onImages={(id,files)=>{void attachImages(id,files);}} onImageDrop={(id,input)=>{void attachImages(id,input);}} onRemoveMedia={removeMedia} onResizeMedia={resizeMedia} onOccludeMedia={setOcclusionImage}
              onVisibleRows={ids=>{if(ids)outlineRows.current.set('pinboard:'+views.activePane,ids);else outlineRows.current.delete('pinboard:'+views.activePane);}}
            />
              {selected&&<SelectionFormatting editor={activeEditor} disabled={disabled||unsupportedFormatting(selected)} blockStyle={selected.blockStyle||'paragraph'} onBlock={type=>command('block:'+type,selected.id,0,0)}/>}
            </>;}}
          /></React.Suspense>
        ) : tab === "dashboard" ? (
          <Dashboard onFeeds={showFeeds?kind=>{setFeedTarget(kind);setTab('feeds')}:undefined} canvas={canvasEnabled} open={(kind,id)=>{
             setEditing(null);
             switch(kind){
              case 'note': navigateTo(id);break;
              case 'search': navigateTo(null);setSearch(id);break;
              case 'book': openReader(id);break;
              case 'bookmark': setBookmarkTarget({id});setTab('bookmarks');break;
              case 'canvas': if(canvasEnabled){setCanvasOpen({id,n:Date.now()});setTab('canvas')}break;
              case 'mindmap': setViewOutlines(v=>({...v,mindmap:false}));setMindmapTarget(id);setTab('mindmap');break;
              case 'pinboard': setTab('pinboard');break;
              default:
               if(kind!=='study'&&!disabled)(window as any).remoWidgetStudy={resume:kind==='resume',deck:kind==='mcqs'?'__all_mcqs__':'__all_flashcards__',spaced:true};
               setTab('study');
             }
          }} doc={doc} user={cloudUser} weekStart={calendarWeekStart} disabled={disabled||failed.current} onRead={openReader} onLibrary={()=>{setTab('bookshelf');setEditing(null);}}
            onChange={update=>{if(failed.current)throw Error('Saving needs attention.');const current=docRef.current!,next=update(current);commit(next,undefined,next.tables!==current.tables||next.web.calendarEvents!==current.web.calendarEvents);}}
            onAttach={attachImages} onNote={id=>navigateTo(id||null)} onStudy={()=>{setTab('study');setEditing(null);}} onCalendar={date=>{setCalendarMode('day');setTab('calendar');setCalendarDate(date);setEditing(null);}} onTask={id=>mutate(ns=>ns.map(node=>node.id===id?{...node,taskState:'DONE'}:node))}/>
        ) : tab === "habits" ? (
          <React.Suspense fallback={<p role="status">Loading habits…</p>}><HabitsView doc={doc} disabled={disabled||failed.current} weekStart={calendarWeekStart} onChange={update=>{if(failed.current)throw Error('Saving needs attention.');const current=docRef.current!,next=update(current);commit(next,undefined,next.web.calendarEvents!==current.web.calendarEvents);}}/></React.Suspense>
        ) : showFeeds && tab === "feeds" ? (
          <React.Suspense fallback={<p role="status">Loading feeds…</p>}>
            <Feeds initial={feedTarget} consumed={setFeedTarget} user={cloudUser} onNotes={navigateTo} key={storageAccountKey()} owner={storageAccountKey()} doc={doc} disabled={disabled||failed.current}
              onChange={update=>{
                if(failed.current)throw Error('Saving needs attention.');
                const current=docRef.current!,next=update(current);
                if(next===current)return;
                commit(next.tables.bullets===current.tables.bullets?next:withNodes(next,next.tables.bullets as Node[]));
                // Feed actions are discrete. Start the durable write before navigation or reload.
                void flush();
              }}
              onOpen={id=>{setBookmarkTarget({id});setTab('bookmarks');}}/>
          </React.Suspense>
        ) : tab === "bookmarks" ? (
          <React.Suspense fallback={<p role="status">Loading bookmarks…</p>}><Bookmarks onSaveSocialNote={async(bookmarkId,text,id)=>{
            const owner=storageAccountKey();if(failed.current)throw Error('Saving needs attention. Your draft is kept.');
            await flush();if(failed.current||owner!==storageAccountKey())throw Error('The workspace changed or saving needs attention. Your draft is kept.');
            const current=docRef.current!,bookmark=current.web.bookmarks?.[bookmarkId];if(!bookmark||bookmark.deleted)throw Error('This bookmark was removed. Your draft is kept.');
            const prior=current.tables.bullets.find(n=>n.id===id);if(prior&&prior.text!==text)throw Error('An earlier version is in your notes. Your draft is kept.');
            if(!prior){const next=bookmarkNote(current,bookmark,text,id);commit(withNodes(next,next.tables.bullets as Node[]));}
            await flush();if(failed.current||owner!==storageAccountKey()||!persisted.current?.tables.bullets.some(n=>n.id===id))throw Object.assign(Error('The note could not finish saving. Your draft is kept; retry after saving recovers.'),{captureApplied:true});
          }} onReaderChange={setReaderFocus} readCurrentNote={readCurrentNode} onUndo={undo} onText={changeEditorContent} target={bookmarkTarget} user={cloudUser} doc={doc} assets={assets} disabled={disabled||failed.current} onNotes={navigateTo} onChange={(update,added)=>{if(failed.current)throw Error("Saving needs attention.");if(added){checkNewAssets(assetsRef.current,added);const files=new Map(assetsRef.current);for(const [path,blob] of added){files.set(path,blob);pendingAssets.current.set(path,blob);}assetsRef.current=files;setAssets(files);}const next=update(docRef.current!);commit(withNodes(next,next.tables.bullets as Node[]));}}/></React.Suspense>
        ) : tab === "bookshelf" ? (
          <React.Suspense fallback={<section className="secondary-page" role="status">Loading bookshelf…</section>}><Bookshelf key={cloudUser?.uid||'guest'} user={cloudUser} doc={doc} disabled={disabled} onRead={openReader} onNotes={id=>navigateTo(id)} onSignIn={()=>accountAction()} onChange={async update=>{const current=docRef.current!,next=update(current);if(next!==current){commit(next,undefined,false);await flush();if(failed.current)throw Error('Book metadata could not be saved. The original remains on this device; try adding it again.');}}}/></React.Suspense>
        ) : tab === "study" ? (
          <StudyDesk doc={doc} assets={assets} disabled={disabled} onChange={next => commit(next, undefined, false)} onLibraryChange={next=>commit(next)} onSaveFolder={saveFolderDesign} onSource={id => openStudySource(id || null)} onSaveDesign={saveDeckDesign} onSaveReactions={saveQuizReactions} onDuplicates={cloudUser?()=>setDuplicatesOpen(true):undefined} user={cloudUser} />
        ) : tab === "canvas" && canvasEnabled ? (
          <React.Suspense fallback={<section role="status">Loading canvas…</section>}><CanvasStudio doc={doc} disabled={disabled||failed.current} onChange={update=>{if(disabled||failed.current)throw Error('Saving needs attention before editing this canvas.');const next=update(docRef.current!);validateCanvases(next.web.canvases);commit(next);}} onText={changeEditorContent} readCurrentNode={readCurrentNode} onUndo={undo} onOpenNote={id=>navigateAiResult(id)} assets={assets} onStoreImages={storeImages} open={canvasOpen} user={cloudUser}/></React.Suspense>
        ) : tab === "mindmap" ? (
          <React.Suspense fallback={<section className="secondary-page" role="status">Loading mindmap…</section>}><MindmapView styles={doc.web.mindmapStyles||{}} onStyle={(id,patch,branch)=>commit(patchMindmapStyle(docRef.current!,sourceId(nodes,id),patch,branch))} nodes={nodes} scope={mindmapTarget} disabled={disabled} onOpen={id=>navigateTo(id)} onConvert={id=>{if(!disabled)mutate(ns=>ns.map(n=>n.id===id?{...n,mindmap:true}:n));}} onNotes={()=>{setTab('notes');setEditing(null);}} onToggleCollapse={id=>command('toggleCollapse',sourceId(nodes,id),0,0)} onExpandBranch={id=>command('expandBranch',sourceId(nodes,id),0,0)} onCollapseBranch={id=>command('collapseBranch',sourceId(nodes,id),0,0)} onAddChild={(parentId,newId)=>{const pid=sourceId(nodes,parentId);mutate(ns=>{const kids=index(ns).children.get(pid)||[];return move([...ns.map(n=>n.id===pid?{...n,collapsed:false}:n),bullet(newId)],newId,pid,kids.length);});}} onAddSibling={(id,newId)=>{const sid=sourceId(nodes,id);mutate(ns=>{const n=ns.find(x=>x.id===sid);if(!n)return ns;const sibs=(index(ns).children.get(n.parentId)||[]) as Node[];return move([...ns,bullet(newId)],newId,n.parentId,sibs.findIndex(x=>x.id===sid)+1);});}} onRename={(id,text)=>{const sid=sourceId(nodes,id);mutate(ns=>renameMindmapBullet(ns,sid,text));}} onDelete={id=>remove(sourceId(nodes,id))} onReorder={(id,at)=>{const sid=sourceId(nodes,id);mutate(ns=>{const n=ns.find(x=>x.id===sid);if(!n)return ns;return move(ns,sid,n.parentId,at);});}}/></React.Suspense>
        ) : (
          <>
          {(()=>{
            const pickDate=calendarPick,openDay=(date:string)=>{pickDate(date);setCalendarMode('day');};
            const trackersEl=(hideRow:boolean)=><CalendarTrackers hideRow={hideRow} workModeInHeader workspaceOpen={workdaysOpen} workspaceTab={workdaysTab} onWorkspace={open=>{setWorkdaysOpen(open);if(!open)setWorkdaysTab(undefined);}} settingsOpen={trackerSettings} onSettings={setTrackerSettings} weekStart={calendarWeekStart} onNewTracker={()=>{setTrackerSettings(false);setTrackerEditor({});}} onEditTracker={id=>{setTrackerSettings(false);setTrackerEditor({id});}} onDate={pickDate} doc={doc} date={calendarDate} disabled={disabled} onChange={update=>commit(update(docRef.current!))}/>;
            const bar=calendarBar;
            if(calendarMode==='week')return <section className="cal3-page" aria-label="Calendar week">
              {bar({title:periodLabel(calendarDate,'week',calendarWeekStart),onPrev:()=>pickDate(shiftPeriod(calendarDate,'week',-1)),onNext:()=>pickDate(shiftPeriod(calendarDate,'week',1)),prevLabel:'Previous week',nextLabel:'Next week'})}
              <CalendarWeek doc={doc} date={calendarDate} today={calendarToday} weekStart={calendarWeekStart} workdays={!!calendarWorkdays.enabled} onOpenDay={openDay}/>
              {trackersEl(true)}
            </section>;
            if(calendarMode==='month')return <section className="cal3-page" aria-label="Calendar month">
              {bar({title:parseLocalDate(calendarDate).toLocaleDateString(undefined,{month:'long',year:'numeric'}),onPrev:()=>pickDate(shiftPeriod(calendarDate,'month',-1)),onNext:()=>pickDate(shiftPeriod(calendarDate,'month',1)),prevLabel:'Previous month',nextLabel:'Next month'})}
              <CalendarMonth key={calendarDate.slice(0,7)} doc={doc} date={calendarDate} today={calendarToday} weekStart={calendarWeekStart} workdays={!!calendarWorkdays.enabled} onOpenDay={openDay}/>
              {trackersEl(true)}
            </section>;
            if(calendarMode==='stats')return <section className="cal3-page" aria-label="Calendar stats">
              {bar()}
              <React.Suspense fallback={<p role="status">Loading stats…</p>}><CalendarStats doc={doc} anchor={calendarDate} today={calendarToday} weekStart={calendarWeekStart} onAnchor={pickDate} onManageWorkdays={()=>{setWorkdaysTab('plan');setWorkdaysOpen(true);}} onManageTrackers={()=>setTrackerSettings(true)} onNewTracker={()=>setTrackerEditor({})} onEditTracker={id=>setTrackerEditor({id})} onChange={update=>{if(disabled)throw Error('Saving needs attention.');commit(update(docRef.current!));}} onOpenDay={openDay}/></React.Suspense>
              {trackersEl(true)}
            </section>;
            return null;
          })()}
          {calendarMode==='day'&&<CalendarView
            topBar={calendarBar()}
            weekStartsOn={calendarWeekStart}
            dayPlan={<CalendarTasks doc={doc} date={calendarDate} disabled={disabled||failed.current} onOpen={id=>navigateTo(id)} onEditReminder={setReminderEditor} onChange={update=>{if(disabled||failed.current)throw Error('Saving needs attention.');const current=docRef.current!,next=update(current);if(next!==current)commit(next);}}/>}
            autoOpen={false}
            workdayMarker={calendarWorkdays.enabled?date=><WorkdayMarker w={calendarWorkdays} date={date}/>:undefined}
            trackers={<CalendarTrackers workModeInHeader workspaceOpen={workdaysOpen} workspaceTab={workdaysTab} onWorkspace={open=>{setWorkdaysOpen(open);if(!open)setWorkdaysTab(undefined);}} settingsOpen={trackerSettings} onSettings={setTrackerSettings} weekStart={calendarWeekStart} onNewTracker={()=>{setTrackerSettings(false);setTrackerEditor({});}} onEditTracker={id=>{setTrackerSettings(false);setTrackerEditor({id});}} onDate={date=>{setCalendarDate(date);setEditing(null);}} doc={doc} date={calendarDate} disabled={disabled} onChange={update=>commit(update(docRef.current!))}/>}
            headerExtra={calendarWorkdays.enabled?<WorkMode compact doc={doc} date={calendarDate} disabled={disabled} onChange={update=>commit(update(docRef.current!))}/>:null}
            aside={<>
              <MiniMonth doc={doc} date={calendarDate} today={calendarToday} weekStart={calendarWeekStart} workdays={!!calendarWorkdays.enabled} onSelectDate={date=>{setCalendarDate(date);setEditing(null);}}/>
              <ThisMonthCard doc={doc} date={calendarDate} today={calendarToday} weekStart={calendarWeekStart} onOpenStats={()=>setCalendarMode('stats')}/>
              <CalendarAgenda comingUp doc={doc} date={calendarDate} disabled={disabled} onChange={next=>commit(next)} onEdit={setReminderEditor} onSelectDate={date=>{setCalendarDate(date);setEditing(null);}}/>
            </>}
            onCreateNote={(date,value,id)=>mutate(ns=>{const prepared=ensureCalendarHierarchy(ns,date);return move([...prepared.nodes,bullet(id,{parentId:prepared.dayId,...value})],id,prepared.dayId,(index(prepared.nodes).children.get(prepared.dayId)||[]).length);})}
            monthView={false}
            hasReminder={date=>eventsOnDate(calendarReminders,date).length>0}
            nodes={nodes}
            selectedDate={calendarDate}
            onSelectDate={date=>{setCalendarDate(date);setEditing(null);}}
            onAddBullet={addCalendarBullet}
            onOpenDate={openCalendarDate}
            onEdit={(id) => {
              if (search) setSearch("");
              if (id) focus(id);
              else setEditing(null);
            }}
            onZoom={id=>navigateTo(id)}
            onMindmap={(id) => {
              setViewOutlines(value=>({...value,mindmap:false}));
              setMindmapTarget(id);
              setTab("mindmap");
              setEditing(null);
              setSearch("");
            }}
            onToggle={(id) =>
              mutate((ns) =>
                ns.map((n) =>
                  n.id === id ? { ...n, collapsed: !n.collapsed } : n,
                ),
              )
            }
            onChange={changeBulletContent}
            onEditorChange={changeEditorContent}
            readCurrentNode={readCurrentNode}
            onVisibleRows={ids=>reportOutlineRows(tab+':'+views.activePane,ids)}
            onCommand={command}
            onOutlinePaste={pasteAsOutline}
            onReady={(e) => {
              editor.current = e;
              setActiveEditor(e);
            }}
            onMove={onMove}
            onTask={(id) =>
              mutate((ns) =>
                ns.map((n) =>
                  n.id === id
                    ? {
                        ...n,
                        taskState: n.taskState === "DONE" ? "TODO" : "DONE",
                      }
                    : n,
                ),
              )
            }
            onMenu={openBulletMenu}
            editing={editing}
            caret={caret}
            disabled={disabled}
            assets={assets}
            media={doc.tables.media}
            search={search}
            showCompleted={showCompleted}
            readingSize={ap.size || 16}
            onImages={(id, files) => { void attachImages(id, files); }}
              onImageDrop={(id, image) => { void attachImages(id, image); }}
            onRemoveMedia={removeMedia}
              onResizeMedia={resizeMedia}
              onOccludeMedia={setOcclusionImage}
            onDeleteNodes={removeMultiple}
            setNotice={setNotice}
          />}
          {selected && <SelectionFormatting editor={activeEditor} disabled={disabled || unsupportedFormatting(selected)} blockStyle={selected.blockStyle || 'paragraph'} onBlock={type => command('block:' + type, selected.id, 0, 0)} dividerStyle={selected.dividerStyle} dividerColor={selected.dividerColor} onDividerStyle={style => command('dividerStyle:' + style, selected.id, 0, 0)} onDividerColor={color => command('dividerColor:' + color, selected.id, 0, 0)} />}
          </>
        )}
        </React.Suspense>
        <WorkspaceOverlaySurface store={overlayStore}>{({dialog: isolatedDialog}) => selected && (dedicatedOutline||(tab!=="pinboard" && tab!=="study" && tab!=="dashboard" && tab!=="bookshelf" && tab!=="bookmarks" && tab!=="mindmap" && tab!=="canvas")) && !dialog && !isolatedDialog && !mcqEditing && !bulkMcqEditing && <MobileEditToolbar editor={activeEditor} disabled={disabled} formattingDisabled={unsupportedFormatting(selected)||!!selected.codeLanguage} blockStyle={selected.blockStyle||'paragraph'} dividerStyle={selected.dividerStyle} dividerColor={selected.dividerColor} onCommand={action=>command(action,selected.id,0,0)} onDone={()=>{if(activeEditor&&!activeEditor.isDestroyed)activeEditor.commands.blur();command('stop',selected.id,0,0);}} onImages={files=>{void attachImages(selected.id,files);}}/>}</WorkspaceOverlaySurface>
        {features.now !== false && features.calendar !== false && doc&&<NowBar placement="phone" doc={doc} disabled={disabled} onChange={update=>{const current=docRef.current!,next=update(current);if(next!==current)commit(next,undefined,false);}} onManage={()=>{setTab('calendar');setEditing(null);setSearch('');}} onOpen={(id,date)=>{setTab('calendar');setCalendarDate(date);setEditing(null);setSearch('');setReminderEditor({id,date});}}/>}
        <MobileNav onPages={()=>setPagesOpen(true)} feeds={showFeeds} canvas={canvasEnabled} tab={tab} onTab={id=>{if(id==='mindmap')setMindmapTarget(null);if(id==='calendar'||id==='dashboard')startTransition(()=>{setTab(id);setEditing(null);});else{setTab(id);setEditing(null);}}}/>
      </main>
      {superEditor&&<Dialog title="Supertags" className="supertag-dialog" onClose={()=>setSuperEditor(null)}><React.Suspense fallback={<p role="status">Loading supertags…</p>}><SupertagConfig initialId={superEditor.id} initialKey={superEditor.key} sourceId={superEditor.source} onClose={()=>setSuperEditor(null)} onNavigate={tag=>{setSuperEditor(null);setDialog(null);navigateTo(null);setSearch(tag);}}/></React.Suspense></Dialog>}
      {tagEditor&&<Dialog title={`Tag settings · #${tagEditor}`} onClose={()=>setTagEditor(null)}><TagSettingsForm key={tagEditor} nodes={nodes} tag={tagEditor} settings={tagSettings} disabled={disabled} onSave={saveTagSetting} onRename={renameTag} onSupertag={superEnabled?()=>{const id=superRegistry(doc).byKey.get(tagKey(tagEditor))?.id;const key=tagKey(tagEditor);setTagEditor(null);setSuperEditor({id,key});}:undefined} onClose={()=>setTagEditor(null)}/></Dialog>}
      {nodeDate&&<Dialog title="Bullet date" onClose={()=>setNodeDate(null)}><form onSubmit={e=>{e.preventDefault();mutate(ns=>ns.map(n=>n.id===nodeDate.id?{...n,dueDate:nodeDate.date}:n));setNodeDate(null);}}><label className="field-label">Date<input data-autofocus type="date" aria-label="Bullet date" value={nodeDate.date} onChange={e=>setNodeDate({...nodeDate,date:e.target.value})}/></label><button type="submit" className="study-primary">Save date</button></form></Dialog>}
      {connectionTarget&&<Dialog title={connectionTarget.mode==='mirror'?'Mirror a bullet':connectionTarget.mode==='link'?'Link to a bullet':'Backlinks & mirrors'} onClose={()=>setConnectionTarget(null)}><ConnectionChooser key={connectionTarget.mode+connectionTarget.id} mode={connectionTarget.mode} at={connectionTarget.id} onChoose={n=>{const target=connectionTarget;if(target.mode==='mirror'){mirrorHere(target.id,n.id);}else if(target.mode==='link'){pasteAsOutline(target.id,target.start,target.end,{text:internalLink(n)});setConnectionTarget(null);}else{setConnectionTarget(null);navigateTo(n.id);}}}/></Dialog>}
      {bulkMcqEditing && <BulkMCQEditor doc={doc} id={bulkMcqEditing} onClose={() => setBulkMcqEditing(null)} onSave={() => {
        try {
          const current = docRef.current!, plan = bulkMcqPlan(current, bulkMcqEditing), next: Workspace = configureMcqBranch(current, bulkMcqEditing);
          commit(withNodes(next, next.tables.bullets as Node[]));
          setBulkMcqEditing(null);
          setNotice(`${plan.ready.length} MCQs linked to this notebook. ${plan.skipped.length} skipped; mark one option with @Answer to include them next time.`);
        } catch (error) { showError(error); }
      }} />}
      {mcqEditing && <MCQEditor doc={doc} id={mcqEditing} onClose={() => setMcqEditing(null)} onSave={value => {
        try {
          let next: Workspace = configureMcq(docRef.current!, mcqEditing, value);
          if (value.notebook) next = { ...next, web: { ...next.web, deckTypes: { ...next.web.deckTypes, [mcqEditing]: "MCQ" } }, tables: { ...next.tables, decks: next.tables.decks.some(deck => deck.rootId === mcqEditing) ? next.tables.decks : [...next.tables.decks, { rootId: mcqEditing, createdAt: Date.now(), pinned: 0 }] } };
          commit(withNodes(next, next.tables.bullets as Node[]));
          setMcqEditing(null);
          setNotice("MCQ saved. Study it in Study Desk, or make an MCQ notebook from its parent branch.");
        } catch (error) { showError(error); }
      }} />}
      {photoTarget&&photoTarget.account===storageAccountKey()&&cloudUser&&doc&&<React.Suspense fallback={null}><PhotoNotes user={cloudUser} targetTitle={doc.tables.bullets.find(n=>n.id===photoTarget.id)?.text||''} disabled={disabled||failed.current} onClose={()=>setPhotoTarget(null)} onSave={async result=>{await flush();if(failed.current||photoTarget.account!==storageAccountKey())throw Error('Saving needs attention first.');const current=docRef.current!,next=insertPhotoResult(current,photoTarget.id,result,crypto.randomUUID());commit(next,undefined,true);setNotice(result.cards?`${result.cards.length} flashcard${result.cards.length===1?'':'s'} added. Undo removes them together.`:'Notes added. Undo removes them together.');}}/></React.Suspense>}
      {pkm&&pkm.account===storageAccountKey()&&doc&&<React.Suspense fallback={null}>
        {pkm.kind==='properties'&&pkm.id&&<PropertiesDialog doc={doc} id={pkm.id} disabled={disabled} onClose={()=>setPkm(null)} onSave={values=>pkmSave(d=>setPropertyValues(d,pkm.id!,values))} onUpdate={(kind,value)=>pkmSave(d=>kind==='create'?(()=>{return createProperty(d,value).doc;})():kind==='option'?addPropertyOption(d,value.id,value.label):renameProperty(d,value.id,value.name,value.archived||false))}/>}
        {pkm.kind==='templates'&&<TemplatesDialog doc={doc} parent={pkm.id} disabled={disabled} onClose={()=>setPkm(null)} onArchive={(id,archived)=>pkmSave(d=>archiveNoteTemplate(d,id,archived))} onUse={async(id,variables)=>{let created='';await pkmSave(d=>{const result=instantiateNoteTemplate(d,id,pkm.id,variables);created=result.id;return result.doc;});setTab('notes');setSearch('');setScope(created);setEditing(null);setNotice('Template added as independent notes. Undo removes this insertion.');}}/>}
        {pkm.kind==='save-template'&&pkm.id&&<SaveTemplateDialog title={doc.tables.bullets.find(n=>n.id===pkm.id)?.text||'My template'} templates={noteTemplates(doc)} onClose={()=>setPkm(null)} onSave={(name,replace)=>pkmSave(d=>saveNoteTemplate(d,pkm.id!,name,()=>crypto.randomUUID(),replace).doc)}/>}
      </React.Suspense>}
      {relatedTarget&&doc&&<RelatedNotes meaning={meaning} id={relatedTarget} onOpen={id=>{setRelatedTarget(null);revealBullet(id);}} onClose={()=>setRelatedTarget(null)}/>}
      {duplicatesOpen&&doc&&<DuplicateCards meaning={meaning} questionIds={doc.tables.bullets.filter(n=>n.kind==='QUESTION').map(n=>n.id)} onOpen={id=>{setDuplicatesOpen(false);revealBullet(id);}} onClose={()=>setDuplicatesOpen(false)}/>}
      {meetingTarget&&meetingTarget.account===storageAccountKey()&&doc&&<React.Suspense fallback={null}><MeetingNotes user={cloudUser||null} account={meetingTarget.account} target={meetingTarget.id} targetTitle={doc.tables.bullets.find(n=>n.id===meetingTarget.id)?.text||''} disabled={disabled||failed.current} onClose={()=>setMeetingTarget(null)} onSave={async v=>{await flush();if(failed.current||meetingTarget.account!==storageAccountKey())throw Error('Saving needs attention first.');let current=docRef.current!;if(meetingTarget.id===INBOX_ID)current=ensureInbox(current);const next=insertMeeting(current,meetingTarget.id,v.result,v.transcript,crypto.randomUUID(),{date:v.date,duration:v.duration,keepTranscript:v.keepTranscript});commit(withNodes(next,next.tables.bullets as Node[]),undefined,true);const tasks=v.result.actions.length;setNotice(`Meeting notes added${tasks?` with ${tasks} task${tasks===1?'':'s'}`:''}. Undo removes them together.`);}}/></React.Suspense>}
      {dictateTarget&&dictateTarget.account===storageAccountKey()&&<React.Suspense fallback={null}><DictationPill key={dictateTarget.id} user={cloudUser} onText={text=>insertDictation(dictateTarget.id,text)} onClose={()=>setDictateTarget(null)}/></React.Suspense>}
      {aiBulletTarget&&aiBulletTarget.account===storageAccountKey()&&<React.Suspense fallback={null}>
        {aiBulletTarget.mode==='image'
          ?<AiBulletDialog mode="image" target={aiBulletTarget.target} user={cloudUser} disabled={disabled||failed.current} onClose={()=>setAiBulletTarget(null)} onSave={saveAiImage}/>
          :<AiBulletDialog mode="answers" targets={aiBulletTarget.targets} user={cloudUser} disabled={disabled||failed.current} onClose={()=>setAiBulletTarget(null)} onSave={saveBulkAnswers}
            isCurrent={target=>docRef.current?.tables.bullets.find(node=>node.id===target.id)?.text===target.question}/>}
      </React.Suspense>}
      {researchTarget!==null&&research.state?.drafts[researchTarget]?.ai&&<AiAssistBoundary key={researchTarget+storageAccountKey()} onClose={closeResearch}><React.Suspense fallback={<div className="research-panel" role="status">Opening AI assist…</div>}><AiAssist key={researchTarget+storageAccountKey()} draft={research.state.drafts[researchTarget]} doc={doc} user={cloudUser} disabled={disabled||failed.current} error={research.error} onEdit={draft=>research.put(draft,draft.id)} onInsert={insertAiDraft} onClose={closeResearch} onDiscard={async()=>{await research.put(null,researchTarget);setResearchTarget(null);}}/></React.Suspense></AiAssistBoundary>}
      {researchTarget===''&&<React.Suspense fallback={null}><AiDraftList drafts={Object.values(research.state?.drafts||{})} onChoose={setResearchTarget} onClose={closeResearch}/></React.Suspense>}
      {menuNode && (
        <OutlinePopover className="bullet-actions-menu" key={menuNode.id} title="Bullet actions" anchor={menuAnchor.current} onClose={() => setMenu(null)}>
<BulletMenuBody>
<div className="bullet-shortcuts" role="group" aria-label="Quick actions">
            <button title={menuNode.taskState === "DONE" ? "Uncomplete" : "Complete"} data-command="complete" disabled={disabled} onClick={() => { command("complete", menuNode.id, 0, 0); setMenu(null); }}><Icon name="check" size={16} /><span>{menuNode.taskState === "DONE" ? "Uncomplete" : "Complete"}</span><small aria-hidden="true">{menuNode.taskState === "DONE" ? "Reopen" : "Done"}</small><kbd>{commandKeys('complete').replace('Ctrl',modLabel())}</kbd></button>
            {!menuNode.codeLanguage&&<button title={isPinned(idx.byId.get(menuNode.mirrorSourceId||menuNode.id))?'Unpin from Pinboard':'Pin to Pinboard'} data-command="pin" disabled={disabled} onClick={()=>command('action:pin',menuNode.id,0,0)}><Icon name="pin" size={16}/><span>{isPinned(idx.byId.get(menuNode.mirrorSourceId||menuNode.id))?'Unpin from Pinboard':'Pin to Pinboard'}</span><small aria-hidden="true">{isPinned(idx.byId.get(menuNode.mirrorSourceId||menuNode.id))?'Unpin':'Pin'}</small></button>}
            <button disabled={disabled} onClick={() => { toggleStar(menuNode.id); setMenu(null); }}><Icon name="star" size={16} /><span>{starred.includes(menuNode.id) ? "Unstar" : "Star"}</span></button>
            <button title={'Open in pane'} data-command="pane" onClick={()=>openPane(menuNode.id)}><Icon name="pane" size={16}/><span>{'Open in pane'}</span><small aria-hidden="true">Pane</small><kbd>{commandKeys('pane').replace('Ctrl',modLabel())}</kbd></button>
</div>
<div className="popover-quick-actions">
            <button disabled={!research.state} onClick={()=>void openAi(menuNode.id)}><Icon name="star" size={16}/><span>Ask AI</span>{!cloudUser&&<kbd>Sign in to generate</kbd>}</button>
            {superEnabled&&!menuNode.codeLanguage&&!isTraitsBlock(menuNode)&&<button disabled={disabled} onClick={()=>{setMenu(null);setSuperEditor({source:menuNode.id});}}><Icon name="tags" size={16}/><span>Save as supertag…</span></button>}
            {menuNode.blockStyle!=='divider'&&!menuNode.codeLanguage&&!isTraitsBlock(menuNode)&&!hasTag(String(menuNode.text||''),'views')&&<button disabled={disabled} onClick={()=>{setMenu(null);let row='';void saveTraits(d=>{const r=addTraitsBlock(d,menuNode.id);row=r.row;return r.doc;}).then(()=>{if(row)focus(row);}).catch(showError);}}><Icon name="sliders" size={16}/><span>{traitsBlocks(doc,menuNode.id).length?'Show traits':'Add traits'}</span></button>}
            <button data-command="template" disabled={disabled} onClick={()=>openPkm('templates',menuNode.id)}><Icon name="template" size={16}/><span>Use note template…</span></button>
            <button disabled={disabled} onClick={()=>openPkm('save-template',menuNode.id)}><Icon name="template" size={16}/><span>Save as note template…</span></button>
            {cloudUser&&menuNode.blockStyle!=='divider'&&!menuNode.codeLanguage&&<button data-command="dictate" disabled={disabled} onClick={()=>{setMenu(null);command('action:dictate',menuNode.id,0,0);}}><Icon name="mic" size={16}/><span>Dictate</span></button>}
            {cloudUser&&menuNode.blockStyle!=='divider'&&!menuNode.codeLanguage&&<button data-command="photo" disabled={disabled} onClick={()=>{setMenu(null);command('action:photo',menuNode.id,0,0);}}><Icon name="camera" size={16}/><span>Photo to notes…</span></button>}
            {(cloudUser||geminiKeyInUse())&&menuNode.blockStyle!=='divider'&&!menuNode.codeLanguage&&<button data-command="meeting" disabled={disabled} onClick={()=>{setMenu(null);command('action:meeting',menuNode.id,0,0);}}><Icon name="mic" size={16}/><span>Meeting notes…</span></button>}
            {cloudUser&&<button onClick={()=>{setMenu(null);setRelatedTarget(sourceId(docRef.current!.tables.bullets,menuNode.id));}}><Icon name="link" size={16}/><span>Related notes</span></button>}
            {menuSelection.current.length>1&&<button disabled={disabled} onClick={()=>void openBulletAi('answers',[...menuSelection.current])}><Icon name="study" size={16}/><span>Answer selected bullets…</span></button>}
            {menuNode.blockStyle!=='divider'&&<button data-command="ai-image" disabled={disabled} onClick={()=>void openBulletAi('image',[menuNode.id])}><Icon name="image" size={16}/><span>Generate image…</span>{!cloudUser&&<kbd>Sign in to generate</kbd>}</button>}
            <button data-command="mindmap" disabled={disabled} onClick={()=>command('action:mindmap',menuNode.id,0,0)}><Icon name="mindmap" size={16}/><span>{menuNode.mindmap?'Remove mindmap':'Mindmap'}</span></button>
            {menuNode.blockStyle!=='divider'&&!menuNode.codeLanguage&&<button data-command="banner" disabled={disabled} onClick={()=>command('action:banner',menuNode.id,0,0)}><Icon name="image" size={16}/><span>{menuNode.banner?'Edit banner':'Turn into banner'}</span></button>}
            <button data-command="date" disabled={disabled} onClick={()=>command('action:date',menuNode.id,0,0)}><Icon name="calendar" size={16}/><span>Add date…</span></button>
            {(idx.children.get(menuNode.id) || []).length > 0 && <button disabled={disabled} onClick={() => { command("toggleCollapse", menuNode.id, 0, 0); setMenu(null); }}><Icon name={menuNode.collapsed ? "expand" : "collapse"} size={16} /><span>{menuNode.collapsed ? "Expand" : "Collapse"}</span><kbd>{modLabel()} Space</kbd></button>}
</div>{menuNode.blockStyle !== 'divider' && <BulletColorPicker data-command="color" value={menuNode.bulletColor} disabled={disabled} onChange={color => mutate(ns => ns.map(n => n.id === menuNode.id ? { ...n, bulletColor: color } : n))}/>}<details data-tour="format-category" className="bullet-action-section"><summary><Icon name="format" size={16}/><span>Format & type</span><Icon name="chevron" size={13}/></summary><div className="bullet-section-content">            <label className="field-label">Text style<select aria-label="Bullet text style" disabled={disabled} value={['h1','h2','h3','quote','divider'].includes(menuNode.blockStyle) ? menuNode.blockStyle : 'paragraph'} onChange={event => command('block:' + event.target.value, menuNode.id, 0, 0)}><option value="paragraph">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="quote">Quote</option><option value="divider">Divider</option></select></label>
            {menuNode.blockStyle === 'divider' && (
              <>
                <label className="field-label">Divider line style
                  <select aria-label="Divider line style" disabled={disabled} value={menuNode.dividerStyle || 'straight'} onChange={e => { mutate(ns => ns.map(n => n.id === menuNode.id ? { ...n, dividerStyle: e.target.value } : n)); }}>
                    <option value="straight">Straight line</option>
                    <option value="squiggly">Squiggly line</option>
                    <option value="dotted">Dotted line</option>
                  </select>
                </label>
                <label className="field-label">Divider color
                  <select aria-label="Divider color" disabled={disabled} value={menuNode.dividerColor || ''} onChange={e => { mutate(ns => ns.map(n => n.id === menuNode.id ? { ...n, dividerColor: e.target.value } : n)); }}>
                    <option value="">Default color</option>
                    {textColors.map(([name, hex]) => <option key={hex} value={'#' + hex}>{name}</option>)}
                  </select>
                </label>
              </>
            )}
            <button data-command="divider" disabled={disabled} onClick={() => { command('action:divider', menuNode.id, 0, 0); setMenu(null); }}><Icon name="divider" size={16}/><span>Insert horizontal divider</span></button>
            <button data-command="code" disabled={disabled} onClick={() => { command("block:code", menuNode.id, 0, 0); focus(menuNode.id); setMenu(null); }}><Icon name="code" size={16}/><span>Turn into code block</span><kbd>{commandKeys('code').replace('Ctrl',modLabel())}</kbd></button>
            <button data-command="task" disabled={disabled} onClick={() => { mutate(ns => ns.map(node => node.id === menuNode.id ? { ...node, taskState: node.taskState === "NONE" ? "TODO" : "NONE", dueDate: "" } : node)); setMenu(null); }}><Icon name="check" size={16} /><span>{menuNode.taskState === "NONE" ? "Turn into task" : "Remove task checkbox"}</span></button>
            <button data-command="question" disabled={disabled} onClick={() => { mutate(ns => ns.map(node => node.id === menuNode.id ? { ...node, kind: node.kind === "QUESTION" ? "NOTE" : "QUESTION" } : node)); setMenu(null); setNotice(menuNode.kind === "QUESTION" ? "Question unmarked" : "Question marked. Its children are the answer."); }}><Icon name="study" size={16} /><span>{menuNode.kind === "QUESTION" ? "Remove flashcard question" : "Turn into flashcard question"}</span></button>
          <label className="field-label">
            List style
            <select
              disabled={disabled}
              aria-label="List style"
              value={menuListStyle}
              onChange={e => command('list:' + e.target.value, menuNode.id, 0, 0)}
            >
              <option value="" disabled>Mixed</option>
              <option value="NONE">None</option>
              <option value="UNORDERED">Bulleted</option>
              <option value="ORDERED">Numbered</option>
            </select>
          </label>
          <label className="field-label">
            Bullet type
            <select
              disabled={disabled}
              aria-label="Bullet type"
              value={menuBulletKind}
              onChange={e => command('kind:' + e.target.value, menuNode.id, 0, 0)}
            >
              <option value="" disabled>Mixed</option>
              <option value="NOTE">Note</option>
              <option value="QUESTION">Question</option>
              <option value="ANSWER">Answer</option>
            </select>
          </label>
</div></details><details data-tour="insert-category" className="bullet-action-section"><summary><Icon name="insert" size={16}/><span>Insert</span><Icon name="chevron" size={13}/></summary><div className="bullet-section-content"><button data-command="music" disabled={disabled} onClick={()=>command('action:music',menuNode.id,0,0)}><Icon name="music" size={16}/><span>{doc.web.musicNodes?.[menuNode.id]?"Turn off music gallery":"Music gallery"}</span></button><button data-command="gallery" disabled={disabled} onClick={()=>command('action:gallery',menuNode.id,0,0)}><Icon name="image" size={16}/><span>{doc.web.galleryNodes?.[menuNode.id]?"Turn off gallery":"Show as gallery"}</span></button><button data-command="table" disabled={disabled} onClick={()=>command('action:table',menuNode.id,0,0)}><Icon name="table" size={16}/><span>Insert table</span></button>            <button disabled={disabled || unsupportedFormatting(menuNode as Node)} onClick={() => insertNotation(menuNode.id, false)}><Icon name="equation" size={16}/><span>Insert LaTeX equation</span></button>
            <button data-command="diagram" disabled={disabled || unsupportedFormatting(menuNode as Node)} data-tour="create-diagram" data-keywords="diagram flowchart mindmap chart sequence" onClick={() => openDiagram({id:menuNode.id})}><Icon name="diagram" size={16}/><span>Create diagram…</span></button><button data-command="drawing" disabled={disabled} data-tour="create-drawing" data-keywords="drawing sketch excalidraw canvas whiteboard" onClick={()=>openDrawing(menuNode.id)}><Icon name="sketch" size={16}/><span>Draw with Excalidraw…</span></button>
            <button data-command="reminder" disabled={disabled} onClick={()=>command('action:reminder',menuNode.id,0,0)}><Icon name="calendar" size={16}/><span>Add reminder…</span></button>
            {tab==='notes'&&<button data-command="page" disabled={disabled} onClick={()=>command('action:page',menuNode.id,0,0)}><Icon name="page" size={16}/><span>New child page</span></button>}
            <button data-command="image"  data-tour="insert-image" disabled={disabled} onClick={() => { mediaTarget.current = menuNode.id; imageInput.current?.click(); }}><Icon name="image" size={16} /><span>Add images…</span></button>
            <button data-command="emoji" disabled={disabled || unsupportedFormatting(menuNode as Node)} onClick={() => openEmojiPicker(menuNode.id)}><Icon name="emoji" size={16} /><span>Insert emoji…</span></button>
            <button data-command="media" disabled={disabled} onClick={()=>command('action:media',menuNode.id,0,0)}><Icon name="play" size={16} /><span>Insert media link…</span></button>
</div></details><details className="bullet-action-section"><summary><Icon name="connections" size={16}/><span>Connections</span><Icon name="chevron" size={13}/></summary><div className="bullet-section-content">            <button data-command="link" disabled={disabled} onClick={()=>command('relation:link',menuNode.id,menuNode.text.length,menuNode.text.length)}><Icon name="link" size={16}/><span>Link to a bullet…</span><kbd>[[</kbd></button>
            <button data-command="mirror" disabled={disabled} onClick={()=>command('relation:mirror',menuNode.id,menuNode.text.length,menuNode.text.length)}><Icon name="mirror" size={16}/><span>Mirror a bullet here…</span><kbd>((</kbd></button>
            <button data-command="backlinks" onClick={()=>command('relation:backlinks',menuNode.id,0,0)}><Icon name="backlinks" size={16}/><span>Backlinks & mirrors…</span></button>
            {menuNode.mirrorSourceId&&<button onClick={()=>{navigateTo(menuNode.mirrorSourceId);setMenu(null);}}><Icon name="mirror" size={16}/><span>Open mirror source</span></button>}
            {menuNode.mirrorSourceId&&<button disabled={disabled} onClick={()=>{mutate(ns=>detachMirror(ns,menuNode.id));setMenu(null);setNotice('Mirror detached. This branch is now independent.');}}><Icon name="mirror" size={16}/><span>Detach mirror</span></button>}

</div></details><details className="bullet-action-section"><summary><Icon name="organize" size={16}/><span>Organize branch</span><Icon name="chevron" size={13}/></summary><div className="bullet-section-content">{menuCollection?.enabled?<div className="bullet-view-menu"><span>View child notes</span><BulletViewSwitch value={menuCollection.mode} showTier={menuCollection.tierAvailable} disabled={disabled} onChange={view=>command('view:'+view,menuNode.id,0,0)}/></div>:<p className="bullet-view-hint">Add <code>#views</code> to this bullet to show its children as a grid, compact list or table.</p>}
          {copyTargets().map(target => <button key={target.key} className="wide action" disabled={disabled} onClick={async () => {
            setMenu(null);
            try { await flush(); const count = await copyBranch(docRef.current!, menuNode.id, target); setNotice(`Copied ${count} bullet${count === 1 ? "" : "s"} to “${target.name}”.${target.synced ? " It syncs the next time you open that workspace." : ""} Images and attachments are not copied.`); }
            catch (e) { setNotice(e instanceof Error ? e.message : String(e)); }
          }}><Icon name="upload" />Copy to “{target.name}”</button>)}
          <div className="action-grid">
            {(idx.children.get(menuNode.id) || []).length > 0 && <>
              <button disabled={disabled} onClick={() => { command("expandBranch", menuNode.id, 0, 0); setMenu(null); }}><Icon name="expand" size={16} />Expand entire branch</button>
              <button disabled={disabled} onClick={() => { command("collapseBranch", menuNode.id, 0, 0); setMenu(null); }}><Icon name="collapse" size={16} />Collapse entire branch</button>
            </>}
            <button
              onClick={() => {
                setScope(menuNode.id);
                setEditing(null);
                setMenu(null);
              }}
            >
              <Icon name="link" />
              Zoom into branch
            </button>
            <button
              disabled={disabled}
              onClick={() => {
                command("indent", menuNode.id, 0, 0);
                setMenu(null);
              }}
            >
              <Icon name="indent" />
              Indent
            </button>
            <button
              disabled={disabled}
              onClick={() => {
                mutate((ns) => outdent(ns, menuNode.id));
                setMenu(null);
              }}
            >
              <Icon name="outdent" />
              Outdent
            </button>
          </div>
</div></details>{menuNode.blockStyle !== 'divider' && <details data-tour="study-category" className="bullet-action-section"><summary><Icon name="learn" size={16}/><span>Study</span><Icon name="chevron" size={13}/></summary><div className="bullet-section-content">            <button data-command="mcq" disabled={disabled} onClick={() => { setMcqEditing(menuNode.id); setMenu(null); }}><span aria-hidden="true">Ⓐ</span><span>{doc.web.mcqs?.[menuNode.id] ? "Edit MCQ…" : "Turn into MCQ…"}</span></button>
          <button
            className="wide action"
            disabled={disabled}
            onClick={() => {
              const now = Date.now(),
                id = menuNode.id;
              const ns = nodes;
              const current = docRef.current!,
                layout = inferDeckLayout(ns, id),
                decks = current.tables.decks.some((d) => d.rootId === id)
                  ? current.tables.decks.map(deck => deck.rootId === id ? { ...deck, layout } : deck)
                  : [
                      ...current.tables.decks,
                      { rootId: id, createdAt: now, pinned: 0, layout },
                    ];
              commit(
                withNodes(
                  enableStudyBranch({ ...current, tables: { ...current.tables, decks } },id),
                  ns,
                ),
              );
              setMenu(null);
              setNotice("Deck linked. Open Study Desk to start learning.");
            }}
          >
            <Icon name="study" />
            Make Q&A deck
          </button>
          <button className="wide action" disabled={disabled} onClick={() => {
            const plan = bulkMcqPlan(docRef.current!, menuNode.id);
            if (plan.ready.some(item => item.id !== menuNode.id) || plan.skipped.some(item => item.id !== menuNode.id)) { setBulkMcqEditing(menuNode.id); setMenu(null); }
            else if ((idx.children.get(menuNode.id) || []).length === 4 && !doc.web.mcqs?.[menuNode.id]) { setMcqEditing(menuNode.id); setMenu(null); }
            else makeMcqNotebook(menuNode.id);
          }}><Icon name="study" />Make MCQ notebook</button>
          <button className="wide action" disabled={disabled} onClick={() => { setBulkMcqEditing(menuNode.id); setMenu(null); }}><Icon name="study" />Bulk convert branch to MCQs…</button>
          {doc.web.mcqs?.[menuNode.id] && <button className="wide action" disabled={disabled} onClick={() => {
            const current = docRef.current!, mcqs = { ...current.web.mcqs }, deckTypes = { ...current.web.deckTypes };
            delete mcqs[menuNode.id]; delete deckTypes[menuNode.id];
            commit({ ...current, web: { ...current.web, mcqs, deckTypes } }); setMenu(null);
          }}>Convert MCQ to regular flashcard</button>}
          <p className="deck-preview">{generatedCards(nodes, [{ rootId: menuNode.id }], doc.tables.media).length} cards · nested question/answer pairs are included. A single pair uses this bullet as the question.</p>
</div></details>}</BulletMenuBody><div className="bullet-menu-danger">          <button
            className="wide danger action"
            disabled={disabled}
            onClick={() => remove(menuNode.id)}
          >
            <Icon name="trash" />
            Move branch to Trash
          </button>
</div>        </OutlinePopover>
      )}
      <input ref={imageInput} type="file" className="media-file-input" aria-label="Choose images for bullet" accept="image/*,audio/*,video/mp4,video/webm,video/ogg,.heic,.heif,.tif,.tiff,.jxl,.psd,.raw" multiple onChange={event => { const files = [...(event.target.files || [])]; event.target.value = ""; if (mediaTarget.current) void attachImages(mediaTarget.current, files); }} />
      {dialog==='banner'&&<Dialog title="Banner" className="image-dialog banner-dialog" onClose={()=>setDialog(null)}>
        <BannerPicker title={idx.byId.get(bannerTarget.current||'')?.text||''}
          value={idx.byId.get(bannerTarget.current||'')?.banner} assets={assets} disabled={disabled}
          save={(value,file)=>{
            const id=bannerTarget.current;
            setDialog(null);
            if(!id||!idx.byId.has(id))return;
            if(file)void attachImages(id,[file],true);
            else applyBanner(id,value);
          }}/>
      </Dialog>}
      {dialog==='bullet-color'&&<Dialog title="Bullet color" onClose={()=>setDialog(null)}>
       <BulletColorPicker value={idx.byId.get(colorTarget.current||'')?.bulletColor} disabled={disabled} onChange={color=>{
        const target=colorTarget.current;
        mutate(ns=>ns.map(n=>n.id===target?{...n,bulletColor:color}:n));setDialog(null);
       }}/>
      </Dialog>}
      {dialog === 'emoji' && <Dialog title="Emojis" onClose={() => { emojiDownload.current?.abort(); emojiTarget.current = null; setDialog(null); }}><React.Suspense fallback={<p role="status">Loading emojis…</p>}><EmojiPicker emojis={doc.tables.emojis} assets={assets} disabled={disabled} onChoose={chooseEmoji} onImport={importEmojiFiles} /></React.Suspense></Dialog>}
      {dialog === "embed" && <Dialog title="Insert media link" onClose={() => setDialog(null)}><form onSubmit={event => {
        event.preventDefault();
        const raw = embedValue.trim(), iframeSource = raw.match(/<iframe[^>]+src\s*=\s*["']([^"']+)["']/i)?.[1],
          item = mediaLink(iframeSource || raw), id = mediaTarget.current;
        if (!item || !id) { showError(Error("Enter a valid image, YouTube, Instagram, Vimeo, or web link.")); return; }
        mutate(ns => ns.map(node => node.id === id ? { ...node, text: node.text + (node.text ? "\n" : "") + (iframeSource || raw) } : node));
        setDialog(null);
        setNotice("Link added to the bullet");
      }}><label className="field-label">Share URL or embed code<input data-autofocus aria-label="Media share URL" placeholder="Paste a YouTube, Instagram or image link" value={embedValue} onChange={event => setEmbedValue(event.target.value)} /></label><p className="dialog-muted">Supported share links become players in your notes and flashcards. Players load when you choose to open them.</p><button className="study-primary" type="submit" disabled={disabled || !embedValue.trim()}>Insert link</button></form></Dialog>}
      <WorkspaceOverlaySurface store={overlayStore}>{({viewMenu})=><>
      {viewMenu && <OutlinePopover title="Outline options" anchor={viewAnchor.current} onClose={() => setViewMenu(false)}>
        <div className="popover-quick-actions">
          <button className="menu-history" aria-label="Undo last change" disabled={!canUndo||disabled} onClick={()=>{setViewMenu(false);undo();}}><Icon name="undo" size={16}/><span>Undo</span></button>
          <button className="menu-history" aria-label="Redo last change" disabled={!canRedo||disabled} onClick={()=>{setViewMenu(false);undo(true);}}><Icon name="redo" size={16}/><span>Redo</span></button>
          {dedicatedKind&&<button className="menu-outline-toggle" onClick={()=>{setViewMenu(false);void toggleOutlineView();}}><Icon name="notes" size={16}/><span>{dedicatedOutline?'Back to the page view':'Show as outline'}</span></button>}
          {tab==='notes'&&<button type="button" disabled={disabled} onClick={()=>{setViewMenu(false);createPage(views.activePane,scope);}}>
            <Icon name="page" size={16}/><span>New page</span></button>}
          <button disabled={!research.state} onClick={()=>{setViewMenu(false);setResearchTarget('');}}>AI drafts</button>
          <button disabled={disabled} onClick={() => editorPrefs("showCompleted", !showCompleted)}><Icon name="check" size={16} /><span>{showCompleted ? "Hide completed" : "Show completed"}</span></button>
          {[false, true].map(collapsed => <button key={String(collapsed)} disabled={disabled} onClick={() => { mutate(ns => { const ids = new Set(rows(ns, scope, true).map((row: any) => row.bullet.id)); return ns.map(n => ids.has(n.id) ? { ...n, collapsed } : n); }); setViewMenu(false); }}><Icon name={collapsed ? "collapse" : "expand"} size={16} /><span>{collapsed ? "Collapse all" : "Expand all"}</span></button>)}
          <button onClick={() => { toggleSidebar(); setViewMenu(false); }}><Icon name="sidebar" size={16} /><span>{sidebarShown ? "Hide sidebar" : "Show sidebar"}</span><kbd>Ctrl \</kbd></button>
          <button onClick={() => { setDialog("settings"); setViewMenu(false); }}><Icon name="settings" size={16}/><span>Settings & backups</span></button>
          {cloudUser && <button onClick={() => { setViewMenu(false); void accountAction(true); }}><Icon name="logout" size={16}/><span>Sign out</span></button>}
          <button onClick={()=>{setViewMenu(false);window.dispatchEvent(new Event("remo-open-stats"));}}><Icon name="info" size={16}/><span>Statistics</span></button>
          <button onClick={()=>{setDialog("help");setViewMenu(false);}}><Icon name="learn" size={16}/><span>Show me how</span></button>
          <button onClick={() => { setDialog("shortcuts"); setViewMenu(false); }}><Icon name="keyboard" size={16} /><span>Keyboard shortcuts</span></button>
          <a className="feature-guide-link" href="/guides" target="_blank" rel="noopener noreferrer"><Icon name="learn" size={16}/><span>Guides & tutorials</span><Icon name="forward" size={12}/></a>
        </div>
      </OutlinePopover>}
      </>}</WorkspaceOverlaySurface>
      <GuidedTours area={tab} supertags={dialog==='help'&&supertagsAvailable()} onDestination={id=>{
        if(id==='shortcuts'){setDialog('shortcuts');return;}
        setSettingsPanel(id);setSettingsList(false);setDialog('settings');
      }} key={cloudUser?.uid||'guest'} open={dialog==='help'} account={storageAccountKey()} signedIn={!!cloudUser} onOpenChange={open=>setDialog(open?'help':null)} onCloseMenus={()=>{setMenu(null);setViewMenu(false);}} onNavigate={async nextTab=>{await flush();if(failed.current)throw Error('Saving needs attention before changing views.');if(readerTarget)closeReader();setMenu(null);setViewMenu(false);setEditing(null);setTab(nextTab);if(nextTab==='notes'){setScope(null);setSearch('');}}} onBulletMenu={()=>{document.querySelector('[data-tour-active-bullet]')?.removeAttribute('data-tour-active-bullet');const row=[...document.querySelectorAll<HTMLElement>('.outline-row[data-node-id]')].find(el=>el.getClientRects().length>0&&docRef.current?.tables.bullets.some(n=>n.id===el.dataset.nodeId&&n.blockStyle!=='divider')),button=row&&[...row.querySelectorAll<HTMLButtonElement>('[aria-label="Bullet actions"]')].find(el=>el.getClientRects().length>0);if(!button)return false;button.setAttribute('data-tour-active-bullet','');return true;}}/>
      {librarySearch&&doc&&<React.Suspense fallback={null}><LibrarySearch key={storageAccountKey()} doc={doc} owner={storageAccountKey()} uid={cloudUser?.uid} assets={assets} onClose={()=>setLibrarySearch(false)} onBook={openReader} onArticle={(id,snapshotHash,quote)=>{setEditing(null);setBookmarkTarget({id,snapshotHash,quote});setTab('bookmarks');}}/></React.Suspense>}
      {readerTarget&&<ReaderBoundary key={`${readerTarget.hash}:${readerTarget.dailyOnly?`daily-${readerTarget.unit??0}`:'full'}`} onClose={closeReader}><React.Suspense fallback={<ReaderStartup onClose={closeReader}/>}><BookReader onHelp={()=>setDialog("help")} user={cloudUser} doc={doc} target={readerTarget} disabled={disabled||failed.current} onClose={closeReader} onAi={openReaderAi} onNote={id=>navigateTo(id)} renderNotes={()=> <React.Suspense fallback={<p role="status">Loading book notes…</p>}><ReaderBookNotes onCommit={()=>{if(viewTimer.current)publishView(true);}} doc={doc} hash={readerTarget.hash} assets={assets} disabled={disabled||failed.current} onText={changeEditorContent} readCurrentNode={readCurrentNode} onUndo={undo} canUndo={history.current.undo.length>0} canRedo={history.current.redo.length>0} onFullNotes={id=>{closeReader();navigateTo(id);}} onAdd={()=>{if(failed.current)throw Error('Saving is paused. Open Account settings to retry.');const current=docRef.current!,book=readingBook(current,readerTarget.hash),id=crypto.randomUUID();const next=addReadingNote(current,book,id);commit(withNodes(next,next.tables.bullets as Node[]));return id;}}/></React.Suspense>} onScreenshot={async(unit,blob)=>{
        if(cloudUser&&authenticatedUid()!==cloudUser.uid)throw Error('Your account changed. Open the book again to capture a page.');
        if(failed.current||working||!readerTarget)throw Error('Wait for saving to finish, then try again.');
        const current=docRef.current!,book=readingBook(current,readerTarget.hash);if(!book)throw Error('The original book is no longer available.');
        const id=crypto.randomUUID(),fileName=id+(blob.type==='image/png'?'.png':'.webp'),path='media/'+fileName;
        const result=captureReadingImage(current,book,unit,{id,fileName,mimeType:blob.type}),added=new Map([[path,blob]]);checkNewAssets(assetsRef.current,added);
        const nextAssets=new Map(assetsRef.current);nextAssets.set(path,blob);pendingAssets.current.set(path,blob);assetsRef.current=nextAssets;setAssets(nextAssets);
        commit(withNodes(result.doc,result.doc.tables.bullets as Node[]));await flush();if(failed.current)throw Error('The capture is in your notes, but saving needs attention. Open Account settings to retry.');
      }} onChange={(update,undo=false)=>{if(failed.current)throw Error('Saving has stopped. Your existing notes are safe; reopen Account settings to retry.');const current=docRef.current!,next=update(current);if(next!==current){validateReading(next.web);commit(next.tables.bullets!==current.tables.bullets?withNodes(next,next.tables.bullets as Node[]):next,undefined,undo);}}}/></React.Suspense></ReaderBoundary>}
      <WorkspaceOverlaySurface store={overlayStore}>{({dialog,settingsPanel,settingsList})=><>
      {dialog === "jump" && <CommandPalette nodes={nodes} onClose={()=>setDialog(value=>value==='jump'?null:value)} onChoose={async id=>{await flush();if(failed.current)throw Error('Saving needs attention before changing views.');navigateTo(id);}} actions={[
        ...[['pinboard','Open Pinboard','pin'],['notes','Open notes','notes'],['inbox','Open Inbox','inbox'],['tasks','Open Tasks','tasks'],['dashboard','Open dashboard','dashboard'],['bookmarks','Open Bookmarks','bookmarks'],...(showFeeds?[['feeds','Open Feeds','feeds']]:[]),['bookshelf','Open bookshelf','bookshelf'],['study','Open Study Desk','study'],['calendar','Open calendar','calendar'],['habits','Open Habits','sprout'],['mindmap','Open Mindmaps','mindmap']].filter(showShortcut).map(([id,label,icon])=>({id,label,icon,keywords:id==='habits'?['streak','tracker','check-in','routine']:id==='feeds'?['rss','atom','subscriptions']:id==='study'?['review','cards','learn']:id==='bookshelf'?['pdf','epub','reader','books']:[],run:async()=>{await flush();if(failed.current)throw Error('Saving needs attention before changing views.');setEditing(null);if(id==='mindmap')setMindmapTarget(null);setTab(id);setSearch('');if(id==='notes')setScope(null);}})),
        {id:'meeting-notes',commandId:'meeting',disabledReason:!cloudUser&&!geminiKeyInUse()?'Sign in or connect Gemini':undefined,label:'Record a meeting',icon:'mic',keywords:['meeting','notes','record','transcribe','minutes','voice','summary'],disabled:disabled||(!cloudUser&&!geminiKeyInUse()),run:()=>setMeetingTarget({id:INBOX_ID,account:storageAccountKey()})},
        {id:'note-templates',commandId:'template',label:'New note from template',icon:'template',keywords:['template','meeting','project','daily review'],disabled,run:()=>openPkm('templates',null)},
        {id:'new-note',label:'Create a new note',icon:'plus',keywords:['add','bullet'],disabled,run:async()=>{await flush();if(failed.current)throw Error('Saving needs attention before adding a note.');setTab('notes');setScope(null);setSearch('');add(null);}},
        {id:'sidebar',label:'Toggle sidebar',icon:'pane',run:toggleSidebar},
        {id:'settings',label:'Open settings & backups',icon:'settings',run:()=>setDialog('settings')},
        {id:'help',label:'Show me how',icon:'help',keywords:['help','tour','walkthrough','guide','answers'],run:()=>setDialog('help')},
        {id:'shortcuts',label:'Keyboard shortcuts',icon:'keyboard',run:()=>setDialog('shortcuts')},
      ]}/>}
      {dialog === "shortcuts" && <Dialog title="Keyboard shortcuts" className="shortcuts-dialog" onClose={() => setDialog(null)}><KeyboardShortcuts/></Dialog>}
      {dialog === "settings" && (
        <Dialog title="Settings" className="settings-dialog" onClose={() => setDialog(null)}>
          <SettingsLayout panel={settingsPanel} list={settingsList} onPanel={setSettingsPanel} onList={setSettingsList}
            native={isApp()} mobile={isMobileApp()} supertags={supertagsAvailable()} connectedProjects={connectedProjectsAvailable()}>
          {settingsPanel==="features" && <FeatureSettings {...featureSettings} feeds={showFeeds} canvas={canvasEnabled}/>}
          {settingsPanel==="supertags"&&<React.Suspense fallback={<p role="status">Loading supertags…</p>}><SupertagConfig key={storageAccountKey()} onNavigate={tag=>{setDialog(null);navigateTo(null);setSearch(tag);}}/></React.Suspense>}
          {settingsPanel==="study" && <section aria-label="Study"><div className="settings-section-heading"><h3>Study</h3><p>How Study Desk schedules your flashcards and multiple-choice questions.</p></div><NativeStudyWidgetSettings widget={nativeWidget}/><FsrsPreferences open doc={doc} disabled={disabled} onChange={next=>commit(next,undefined,false)}/></section>}
          {settingsPanel==="shortcuts" && <section aria-label="Keyboard shortcuts"><KeyboardShortcuts/></section>}
          {settingsPanel==="appearance" && <section aria-label="Appearance"><div className="settings-section-heading"><h3>Appearance</h3><p>Choose how your workspace looks and reads.</p></div>
          <fieldset className="appearance-group"><legend>Colour</legend>
          <WorkspaceThemePicker accent={ap.accent} custom={ap.accentCustom as string|undefined} value={ap.theme} systemDark={systemDark} disabled={disabled} onChange={value => prefs("theme", value)} />
          <WorkspaceAccentPicker value={ap.accent} theme={theme} custom={ap.accentCustom as string|undefined} disabled={disabled} onChange={value=>prefs("accent", value)} onCustom={hex=>prefs("accentCustom", hex)} />
          <AppearanceChoice name="area-colors" label="Area colours" hint="With Theme default: Notes, Calendar and Tasks, Study and Library each keep their own colour." value={ap.areaColors==="off"?"off":"on"} options={[["on","Per area"],["off","One colour"]]} disabled={disabled} onChange={value=>prefs("areaColors", value)}/>
          </fieldset>
          <fieldset className="appearance-group" data-setting="text"><legend>Text</legend>
          <label className="field-label reading-font-choice">
            Reading font
            <select value={resolveReadingFont(ap.font).name} disabled={disabled}
              onChange={event => prefs("font", event.target.value)}>
              {(['Sans-serif', 'Serif', 'Writing & Mono'] as const).map(group =>
                <optgroup key={group} label={group}>
                  {readingFonts.filter(font => font.group === group).map(({name}) => <option key={name} value={name}>{name}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <p className="reading-font-sample" aria-hidden="true">
            <strong>Field notes</strong> · 10:45<br/>
            A little light falls across the open book.
          </p>
          <label className="field-label">
            Reading size · {ap.size || 16}px
            <input
              type="range"
              min="14"
              max="26"
              value={ap.size || 16}
              disabled={disabled}
              onChange={(e) => prefs("size", Number(e.target.value))}
            />
          </label>
          <label className="field-label">Default page font size
            <select value={resolvePageFontSize(ap.pageFontSize)} disabled={disabled} onChange={event=>prefs('pageFontSize',Number(event.target.value))}>
              {pageFontSizes.map(size=><option key={size} value={size}>{size} px</option>)}
            </select>
          </label>
          <AppearanceChoice name="headings" label="Page titles" hint="Serif display face or the interface sans." value={ap.headings==="sans"?"sans":"serif"} options={[["serif","Serif"],["sans","Sans"]]} disabled={disabled} onChange={value=>prefs("headings", value)}/>
          </fieldset>
          <fieldset className="appearance-group" data-setting="layout"><legend>Layout</legend>
          <AppearanceChoice name="density" label="Density" hint="Compact fits more rows, cards and calendar days on screen." value={ap.density==="compact"?"compact":"comfortable"} options={[["comfortable","Comfortable"],["compact","Compact"]]} disabled={disabled} onChange={value=>prefs("density", value)}/>
          <AppearanceChoice name="buttons" label="Main buttons" hint="Filled with your accent, or in ink (the text colour)." value={ap.buttons==="ink"?"ink":"accent"} options={[["accent","Accent"],["ink","Ink"]]} disabled={disabled} onChange={value=>prefs("buttons", value)}/>
          <AppearanceChoice name="contrast" label="Contrast" hint="High darkens secondary text and lines, and widens focus rings." value={ap.contrast==="high"?"high":"standard"} options={[["standard","Standard"],["high","High"]]} disabled={disabled} onChange={value=>prefs("contrast", value)}/>
          </fieldset>
          <SystemTagToggle/>
          <label className="emoji-setting"><input type="checkbox" checked={ap.animateEmojis !== false} disabled={disabled} onChange={event => prefs('animateEmojis', event.target.checked)} />Animate emojis</label>
          <p className="dialog-muted">Motion follows your device’s reduced-motion preference.</p>
          </section>}
          {settingsPanel==="account" && <section aria-label="Account">
          <section className="cloud-account">
            <div className="cloud-account-heading"><div><h3>{cloudUser ? 'Your account' : 'Account and sync'}</h3><p>{cloudUser?.email || 'Sign in to keep a private workspace.'}</p></div><CloudAccountStatus signal={cloud.signal}/></div>
            {cloudUser ? <><AccountSecurity user={cloudUser}/><div className="cloud-account-actions"><button className="action" onClick={()=>void accountAction(true)}>Sign out</button></div><p className="dialog-muted">Edits save securely in this browser first, including while offline. Your signed-in workspace syncs to the cloud and your other devices when connected.</p><details className="settings-disclosure"><summary>Sync details & limits</summary><button className="action" onClick={async()=>{try{const entries=await syncOperation('recovery-export');if(!entries.length){setNotice('No sync recovery entries on this device.');return;}download(new Blob([JSON.stringify({format:'remonook-sync-recovery-v1',entries},null,2)],{type:'application/json'}),'remonook-sync-recovery.json');}catch(e){showError(e);}}}>Download device sync recovery</button><p className="dialog-muted">Your changes save on this device first and update across devices automatically when connected. RemoNook keeps recovery copies in the background. Note attachments: 2 MiB each · 20 MiB total. Books: 25 MiB each. Combined cloud storage: 100 MiB. Notes: 900 KiB per workspace.</p></details>

            {!doc.tables.bullets.length&&<button className="wide action" disabled={disabled} onClick={async()=>{try{await flush();const guest=await load('remo-web'),guestAssets=await getAssets('remo-web');if(!guest)throw Error('No device-only notes found.');if(!confirm('Copy device-only notes into this account? They will upload to your private cloud workspace.'))return;const next=await save(persisted.current,{...guest,web:{...guest.web,deviceId:docRef.current!.web.deviceId}},'copy device notes',guestAssets,true);persisted.current=next;docRef.current=next;assetsRef.current=guestAssets;setDoc(next);setAssets(guestAssets);}catch(e){showError(e);}}}>Import existing device-only notes…</button>}
</> : <><button className="wide action cloud-google" disabled={disabled} onClick={()=>void accountAction()}>Sign in or create account</button><p className="dialog-muted">Your current notes stay in the device-only workspace. After signing in, you can choose to import them. Sign out to return to these notes.</p></>}
            <CloudAccountStatus signal={cloud.signal} error/>
          </section>
          <section className="upload-storage-status"><h3>Attachment storage</h3><p className="dialog-muted">{(attachmentBytes(assets)/1024/1024).toFixed(1)} MB / 20 MB used · 2 MB per file</p><progress aria-label="Attachment storage used" max={MAX_ATTACHMENT_BYTES} value={Math.min(attachmentBytes(assets),MAX_ATTACHMENT_BYTES)}/><p className="dialog-muted">Note attachments in this workspace. Books have separate on-demand storage in Settings → Storage. Embedded links use no space.</p></section>
          </section>}
          {settingsPanel==="connections"&&<><div className="settings-section-heading"><h3>Connections</h3><p>Connect Google Tasks or add your own provider keys.</p></div><GoogleTasksConnection/><AiKeyConnections/><MovieConnections/><LookupConnections/></>}
          {settingsPanel==="ai"&&<AiApps user={cloudUser}/>}
          {settingsPanel==="connected-projects"&&connectedProjectsAvailable()&&<React.Suspense fallback={<p role="status">Loading Connected Projects…</p>}><ConnectedProjects nodes={doc?.tables.bullets??null}/></React.Suspense>}
          {settingsPanel==="desktop"&&isDesktop()&&<DesktopSettings/>}
          {settingsPanel==="about"&&<About/>}
          {settingsPanel==="desktop"&&isMobileApp()&&<section className="ai-apps" aria-label="This device"><LocalSyncSettings/></section>}
          {settingsPanel==="storage"&&<BookStorage key={cloudUser?.uid||'guest'} user={cloudUser} doc={doc} disabled={disabled} onRead={openReader} onSignIn={()=>accountAction()} onChange={async update=>{const current=docRef.current!,next=update(current);if(next!==current){commit(next,undefined,false);await flush();if(failed.current)throw Error('Book metadata could not be saved. The original remains on this device; try adding it again.');}}}/>}
          {settingsPanel==="backups" && <section aria-label="Backups"><div className="settings-section-heading"><h3>Backups</h3><p>A full backup includes notes, media, decks and study progress.</p></div><div className="settings-backup-actions">
          <button
            className="wide action"
            disabled={working}
            onClick={() => backup()}
          >
            <Icon name="download" />
            Download full backup
          </button>
          <button
            className="wide action"
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            <Icon name="upload" />
            Restore from backup…
          </button>
          </div><p className="dialog-muted">Automatic folder syncing has been retired. Existing RemoNook folder ZIPs were not deleted; use “Restore from backup…” to import a copy when needed.</p><PortabilityTools/>
          <details className="settings-disclosure settings-advanced-disclosure"><summary><Icon name="history" size={16}/>Recovery & more</summary><div className="settings-advanced">
          <button
            className="wide action"
            disabled={working || androidBlockers(doc).length > 0}
            title={androidBlockers(doc).join("; ")}
            onClick={() => backup(true)}
          >
            <Icon name="download" />
            Download Android-compatible backup
          </button>
          {androidBlockers(doc).length > 0 && (
            <p className="dialog-muted">
              Android export is blocked because this data contains extensions.
              Full backup preserves them.
            </p>
          )}
          <button
            className="wide action"
            disabled={disabled}
            onClick={async () => {
              try {
                const r = await recovery();
                if (!r) throw Error("No pre-restore recovery snapshot yet");
                setRestore({
                  doc: r.document,
                  assets: new Map(r.assets),
                  warnings: [],
                });
                setDialog("restore");
              } catch (e) {
                showError(e);
              }
            }}
          >
            <Icon name="undo" />
            Recover pre-restore notes…
          </button>
          <button className="wide action" onClick={() => setDialog("trash")}>
            <Icon name="trash" />
            Open Trash
          </button>
          <button
            className="wide action"
            disabled={working}
            onClick={async () => {
              try {
                const ok = await navigator.storage?.persist?.();
                setNotice(
                  ok
                    ? "Persistent storage granted"
                    : "Browser did not grant persistent storage. Keep downloadable backups.",
                );
              } catch (e) {
                showError(e);
              }
            }}
          >
            <Icon name="check" />
            Request persistent browser storage
          </button>
          </div></details><p className="settings-footnote">Notes save automatically in this browser. Keep a backup somewhere safe.</p></section>}
          </SettingsLayout>
        </Dialog>
      )}
      </>}</WorkspaceOverlaySurface>
      {dialog === "restore" && restore && (
        <Dialog
          title="Restore backup?"
          onClose={() => {
            setDialog(null);
            setRestore(null);
          }}
        >
          <p>
            This will replace this browser’s notes and settings. A recovery
            snapshot of the current data will be saved first.
          </p>
          <div className="preview-counts">
            <span>
              <b>{restore.doc.tables.bullets.length}</b> bullets
            </span>
            <span>
              <b>{restore.doc.tables.cards.length}</b> cards
            </span>
            <span>
              <b>{restore.assets.size}</b> attachments
            </span>
          </div>
          {restore.warnings.length > 0 && (
            <p className="dialog-muted">
              Additional fields are preserved. Android export will remain
              blocked until compatible: {restore.warnings.join("; ")}
            </p>
          )}
          <div className="dialog-buttons">
            <button
              onClick={() => {
                setDialog(null);
                setRestore(null);
              }}
            >
              Cancel
            </button>
            <button
              className="primary"
              disabled={disabled}
              onClick={() => applyRestore(restore)}
            >
              Replace and restore
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "trash" && (
        <Dialog title="Trash" onClose={() => setDialog(null)}>
          <p className="dialog-muted">
            Deleted branches keep their original IDs and attachments.
          </p>
          {!!doc.tables.trash.length&&<div className="trash-summary"><span>{doc.tables.trash.length} deleted {doc.tables.trash.length===1?'item':'items'} · {doc.tables.trash.reduce((n,t)=>n+t.nodeCount,0)} bullets</span><button className="danger" disabled={disabled} onClick={()=>{setEmptyTrashIds(docRef.current!.tables.trash.map(t=>t.id));setDialog('purge:all');}}>Empty trash</button></div>}
          {!doc.tables.trash.length ? (
            <p className="dialog-muted">Trash is empty.</p>
          ) : (
            doc.tables.trash.map((t) => (
              <div className="trash-item" key={t.id}>
                <div>
                  <strong>{t.title}</strong>
                  <span>
                    {t.nodeCount} bullets ·{" "}
                    {new Date(t.deletedAt).toLocaleDateString()}
                  </span>
                </div>
                <button disabled={disabled} onClick={() => restoreBranch(t.id)}>
                  Restore
                </button>
                <button
                  className="icon-button danger"
                  aria-label={"Permanently delete " + t.title}
                  disabled={disabled}
                  onClick={() => {
                    setMenu(null);
                    setDialog("purge:" + t.id);
                  }}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))
          )}
        </Dialog>
      )}
      {dialog?.startsWith("purge:") && (
        <Dialog
          title={dialog==='purge:all'?"Empty trash?":"Permanently delete branch?"}
          onClose={() => setDialog("trash")}
        >
          <p>
            {dialog==='purge:all'?`Permanently delete ${emptyTrashIds.length} selected deleted ${emptyTrashIds.length===1?'item':'items'} and their unused attachments? This cannot be undone.`:'Permanently delete this branch and its unused attachments? This cannot be undone.'} Live notes and existing backups are kept.
          </p>
          <div className="dialog-buttons">
            <button onClick={() => setDialog("trash")}>Cancel</button>
            <button
              className="danger"
              disabled={disabled}
              onClick={async () => {
                setWorking(true);
                try {
                  await flush();
                  if (failed.current)
                    throw Error("Current edits could not be saved");
                  const ids=dialog==='purge:all'?emptyTrashIds:[dialog.slice(6)],current=docRef.current!,purged=planTrashPurge(current,ids),next=purged.next,removed=purged.removed;
                  if(!purged.count){setDialog('trash');setNotice('These items are no longer in Trash.');return;}
                  const written = await save(
                    persisted.current,
                    next,
                    "purge",
                    undefined,
                    false,
                    removed,
                  );
                  persisted.current = written;
                  docRef.current = written;
                  setDoc(written);
                  history.current = { undo: [], redo: [] };pageHistory.clear();
                  setHistoryTick((x) => x + 1);
                  const nextAssets=new Map([...assetsRef.current].filter(([path])=>!removed.includes(path)));assetsRef.current=nextAssets;setAssets(nextAssets);for(const path of removed)pendingAssets.current.delete(path);
                  setDialog("trash");
                  setNotice(purged.count===1?"Item permanently deleted":`${purged.count} items permanently deleted`);
                } catch (e) {
                  showError(e);
                } finally {
                  setWorking(false);
                }
              }}
            >
              {working?'Deleting…':dialog==='purge:all'?'Empty Trash':'Delete permanently'}
            </button>
          </div>
        </Dialog>
      )}
      <input
        ref={input}
        type="file"
        accept=".zip,.remo.zip"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void importBackup(file);
          e.target.value = "";
        }}
      />
      {tablePicker&&<TablePicker onClose={()=>setTablePicker(null)} onPick={grid=>insertTable(tablePicker,grid)}/>}
      {trackerEditor&&doc&&<TrackerEditor key={trackerEditor.id||'new'} doc={doc} id={trackerEditor.id} disabled={disabled} weekStart={calendarWeekStart} onChange={update=>{if(disabled)throw Error('Saving needs attention.');commit(update(docRef.current!));}} onClose={()=>setTrackerEditor(null)}/>}
      {reminderEditor&&<ReminderEditor key={`${reminderEditor.id||'new'}:${reminderEditor.date}`} doc={doc} target={reminderEditor} disabled={disabled} onChange={next=>commit(next)} onClose={()=>setReminderEditor(null)}/>}
      {diagramTarget&&<VisualToolLoader title="Diagram workspace" onClose={()=>setDiagramTarget(null)}><DiagramEditor source={diagramTarget.source} editing={!!diagramTarget.original} disabled={disabled} onClose={()=>setDiagramTarget(null)} onSave={source=>{if(disabled)throw Error('Saving is unavailable.');const next=saveDiagram(docRef.current!.tables.bullets,diagramTarget,source);commit(withNodes(docRef.current!,next));setDiagramTarget(null);setNotice('Diagram saved to your note.');}}/></VisualToolLoader>}
      {imageTextTarget&&<ImageTextDialog source={imageTextTarget} onClose={()=>setImageTextTarget(null)} onInsert={insertImageText}/>}
      {drawingTarget&&<VisualToolLoader title="Drawing workspace" onClose={()=>setDrawingTarget(null)}><DrawingEditor blob={drawingTarget.mediaId?assets.get('media/'+doc.tables.media.find(m=>m.id===drawingTarget.mediaId)?.fileName):undefined} title={drawingTarget.mediaId?doc.tables.media.find(m=>m.id===drawingTarget.mediaId)?.credit:undefined} theme={themeMode(theme)} disabled={disabled} onClose={()=>setDrawingTarget(null)} onSave={saveDrawing}/></VisualToolLoader>}
      {occlusionImage && doc.tables.media.some(item=>item.id===occlusionImage) && <OcclusionEditor groupId={(Object.values(doc.web.occlusions||{}) as any[]).find(config=>config.mediaId===occlusionImage)?.groupId} doc={doc} item={doc.tables.media.find(item=>item.id===occlusionImage)!} assets={assets} disabled={disabled} onSave={next=>{commit(next);setNotice('Image occlusion cards saved to Study Desk.');}} onClose={()=>setOcclusionImage(null)}/>}
      <ReleaseUpdate enabled={import.meta.env.PROD} onApply={async()=>{
        if(working||cloudApplying.current||activeEditor?.view.composing||document.querySelector('dialog[open],[role="dialog"],[data-composing="true"]'))throw Error('Finish the open editor or dialog before updating.');
        await flush();
        if(failed.current||dirty.current||pendingAssets.current.size||cloudApplying.current||docRef.current!==persisted.current)throw Error('Your latest changes need to finish saving before updating.');
        location.reload();
      }}/>
      {moved && (
        <div className="toast toast-moved" role="status">
          <Icon name="forward" size={16} />
          <span>“{moved.text.slice(0,40)}” moved to {({notes:'Notes',study:'Study Desk',calendar:'Calendar',mindmap:'Mindmaps',bookmarks:'Bookmarks',bookshelf:'Bookshelf'} as Record<string,string>)[moved.to]||'Notes'}</span>
          <button onClick={()=>{const id=moved.id;setMoved(null);revealBullet(id);}}>Show</button>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <Icon name={/^(Sign in|Saving needs|Open the original|Finish |Select a |This |A similar )/i.test(notice)?'info':'check'} size={16} />
          {notice}
        </div>
      )}
    </SharedTasks>
    </div>
    </EmojiProvider></CommandAccess.Provider>
    </ConnectionContext.Provider></TagSettingsContext.Provider>
    </VisualToolsContext.Provider></SearchContext.Provider></TableContext.Provider></GalleryContext.Provider></MusicProvider></ReadingSources.Provider></GoogleTasksProvider></NoteMetadataContext.Provider></ViewMemoryContext.Provider></FeatureProvider>
  );
}
export const appRoot = createRoot(document.getElementById("root")!);
// The browser half of desktop Google sign-in runs on its own page (see DesktopSignIn).
appRoot.render(<RecoveryBoundary onBackup={downloadRecovery}>{window.location.hash === "#desktop-signin" && !isApp() ? <DesktopSignIn/> : window.location.hash === "#study-widget" && isDesktop() ? <StudyWidget/> : window.location.hash === "#quick-capture" && isDesktop() ? <QuickCapture/> : (import.meta.env.PROD || import.meta.env?.DEV) ? <AuthGate>{user=><App cloudUser={user}/>}</AuthGate> : <App />}</RecoveryBoundary>);

// The desktop app bundles its files, so it needs no offline service worker.
if (import.meta.env.PROD && "serviceWorker" in navigator && !isApp())
  navigator.serviceWorker.register("/sw.js").catch(() => {});
installDesktopLinks();
void retireDesktopOfflineShell().catch(()=>{});
