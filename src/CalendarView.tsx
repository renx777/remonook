import {useRememberedScroll} from './ViewMemory';
import * as Popover from "@radix-ui/react-popover";
import type { ClipboardInput } from "./clipboard";
import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { Editor } from "@tiptap/core";
import { Icon } from "./icons";
import { OutlineView } from "./OutlineView";
import type { Node } from "./data";
import { index } from "./domain.mjs";
import {snapshotIndex} from './outline-snapshot.mjs';

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDatePill(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const day = d.getDate();
  return `${weekday}, ${month} ${day}`;
}

export function formatDateBadge(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const d = parseLocalDate(dateStr);
  const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
  const month = d.toLocaleDateString("en-US", { month: "short" });
  const day = d.getDate();
  return `${weekday}, ${month} ${day}`;
}

export function getRelativeDatePrefix(dateStr: string): string {
  const today = getLocalDateString(new Date());
  const d = parseLocalDate(dateStr);
  const t = parseLocalDate(today);
  const diffDays = Math.round((d.getTime() - t.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today, ";
  if (diffDays === -1) return "Yesterday, ";
  if (diffDays === 1) return "Tomorrow, ";
  return "";
}

export function addDays(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
}

import { bullet } from "./domain.mjs";

export function ensureCalendarHierarchy(nodes: Node[], dateStr: string): { nodes: Node[]; dayId: string } {
  const [yearStr, monthNumStr] = dateStr.split("-");
  const d = parseLocalDate(dateStr);
  const monthName = d.toLocaleDateString("en-US", { month: "long" });
  const dayText = formatDatePill(dateStr);

  const calRootId = "cal-root";
  const yearId = `cal-year-${yearStr}`;
  const monthId = `cal-month-${yearStr}-${monthNumStr}`;
  const dayId = `journal-${dateStr}`;

  let list = [...nodes];

  // 1. Calendar root node
  let calRoot = list.find((n) => n.id === calRootId || (n.parentId === null && /^(?:🗓️?|📆|📅)?\s*Calendar$/i.test(n.text.trim())));
  if (!calRoot) {
    calRoot = bullet(calRootId, {
      parentId: null,
      text: "🗓️ Calendar",
      journalDate: "",
      position: nodes.reduce((last, n) => n.parentId === null ? Math.max(last, n.position) : last, -1) + 1,
    }) as Node;
    list.push(calRoot);
  }

  // 2. Year node under calRoot
  const calRootNodeId = calRoot.id;
  let yearNode = list.find((n) => n.id === yearId || (n.parentId === calRootNodeId && n.text === yearStr));
  if (!yearNode) {
    yearNode = bullet(yearId, {
      parentId: calRootNodeId as any,
      text: yearStr,
      position: Number(yearStr),
      journalDate: "",
    }) as Node;
    list.push(yearNode);
  } else if (yearNode.parentId !== calRootNodeId) {
    yearNode = { ...yearNode, parentId: calRootNodeId as any };
    list = list.map((n) => (n.id === yearNode!.id ? yearNode! : n));
  }

  // 3. Month node under yearNode
  const yearNodeId = yearNode!.id;
  let monthNode = list.find(
    (n) => n.id === monthId || (n.parentId === yearNodeId && n.text.toLowerCase() === monthName.toLowerCase())
  );
  if (!monthNode) {
    monthNode = bullet(monthId, {
      parentId: yearNodeId as any,
      text: monthName,
      position: Number(monthNumStr),
      journalDate: "",
    }) as Node;
    list.push(monthNode);
  } else if (monthNode.parentId !== yearNodeId) {
    monthNode = { ...monthNode, parentId: yearNodeId as any };
    list = list.map((n) => (n.id === monthNode!.id ? monthNode! : n));
  }

  // 4. Day node under monthNode
  const monthNodeId = monthNode!.id;
  let dayNode = list.find((n) => n.id === dayId);
  if (!dayNode) {
    dayNode = bullet(dayId, {
      parentId: monthNodeId as any,
      text: dayText,
      position: d.getDate(),
      journalDate: dateStr,
    }) as Node;
    list.push(dayNode);
  } else if (dayNode.parentId !== monthNodeId) {
    dayNode = { ...dayNode, parentId: monthNodeId as any };
    list = list.map((n) => (n.id === dayId ? dayNode! : n));
  }

  return { nodes: list, dayId };
}

/** Skip already attached daily pages without repeatedly copying/searching the notebook. */
export function repairCalendarHierarchy(nodes:Node[]):Node[]{
 let list=nodes;
 let slots=new Map<string,number>(),children=new Map<string|null,Node[]>(),root:Node|undefined=nodes.find(n=>n.id==='cal-root'||(n.parentId===null&&/^(?:🗓️?|📆|📅)?\s*Calendar$/i.test(n.text.trim())));
 const years=new Map<string,Node|undefined>(),months=new Map<string,Node|undefined>();
 const rebuild=()=>{
  slots=new Map();children=new Map();years.clear();months.clear();
  list.forEach((node,i)=>{slots.set(node.id,i);const siblings=children.get(node.parentId)||[];siblings.push(node);children.set(node.parentId,siblings);});
  root=list.find(n=>n.id==='cal-root'||(n.parentId===null&&/^(?:🗓️?|📆|📅)?\s*Calendar$/i.test(n.text.trim())));
 };
 const first=(a:Node|undefined,b:Node|undefined)=>!a?b:!b?a:slots.get(a.id)!<slots.get(b.id)!?a:b;
 const byId=(id:string)=>{const at=slots.get(id);return at===undefined?undefined:list[at];};
 rebuild();
 for(const original of nodes){
  if(!/^journal-\d{4}-\d{2}-\d{2}$/.test(original.id))continue;
  const date=original.id.slice(8),[year,month]=date.split('-');
  if(!years.has(year))years.set(year,first(byId('cal-year-'+year),root?children.get(root.id)?.find(n=>n.text===year):undefined));
  const y=years.get(year),key=year+'-'+month;
  if(!months.has(key)){
   const name=['january','february','march','april','may','june','july','august','september','october','november','december'][Number(month)-1];
   months.set(key,first(byId('cal-month-'+key),y?children.get(y.id)?.find(n=>n.text.toLowerCase()===name):undefined));
  }
  const m=months.get(key),day=byId(original.id);
  if(root&&y&&m&&day&&(y.parentId as string|null)===root.id&&(m.parentId as string|null)===y.id&&(day.parentId as string|null)===m.id)continue;
  list=ensureCalendarHierarchy(list,date).nodes;rebuild();
 }
 return list;
}

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

const WEEKDAY_NAMES_2 = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

type CalendarViewProps = {
  /** Agenda column (month, Workdays, reminders). When set, the day page layout replaces the date strip. */
  aside?: React.ReactNode;
  dayPlan?: React.ReactNode;
  /** Controls shown beside the date heading, such as the work mode switch. */
  headerExtra?: React.ReactNode;
  /** Calendar view switch (Day · Month · Stats) above the day header. */
  topBar?: React.ReactNode;
  /** 0 = Sunday, 1 = Monday: the first day of the phone week strip. */
  weekStartsOn?: 0 | 1;
  workdays?: React.ReactNode;
  workdayMarker?:(date:string)=>React.ReactNode;
  trackers?: React.ReactNode;
  onCreateNote?:(date:string,value:{text:string;formatting:string},id:string)=>void;
  monthView?: boolean;
  autoOpen?: boolean;
  reminders?: React.ReactNode;
  hasReminder?: (date:string)=>boolean;
  nodes: Node[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onAddBullet: (date: string) => void;
  onOpenDate: (date: string) => void;
  onVisibleRows?: (ids: readonly string[] | null) => void;
  onEdit: (id: string | null) => void;
  onZoom: (id: string) => void;
  onMindmap?: (id: string) => void;
  onToggle: (id: string) => void;
  onChange: (id: string, value: { text: string; formatting: string }) => void;
  onEditorChange?: (id: string, value: { text: string; formatting: string }) => void;
  readCurrentNode?: (id: string) => Node | undefined;
  onCommand: (action: string, id: string, start: number, end: number, selectedIds?: string[]) => void;
  onOutlinePaste: (id: string, start: number, end: number, text: ClipboardInput) => void;
  onReady: (editor: Editor | null) => void;
  onMove: (id: string, target: string, zone: string) => void;
  onTask: (id: string) => void;
  onMenu: (id: string, anchor?: HTMLElement, selectedIds?: string[]) => void;
  editing: string | null;
  caret: number | null;
  disabled: boolean;
  assets: Map<string, Blob>;
  media: any[];
  search: string;
  showCompleted: boolean;
  readingSize?: number;
  onImages?: (id: string, files: File[]) => void;
  onImageDrop?: (id:string, image:File[]|string) => void;
  onRemoveMedia?: (id: string) => void;
  onResizeMedia?: (id:string,width:number)=>void;
  onOccludeMedia?: (id:string)=>void;
  onDeleteNodes?: (ids: string[]) => void;
  setNotice?: (msg: string) => void;
};

export function CalendarView(props: CalendarViewProps) {
  const pageScroll=useRememberedScroll('calendar:'+props.selectedDate);
  const { selectedDate, onSelectDate, nodes, onAddBullet } = props;
  const [popoverOpen, setPopoverOpen] = useState(false);
  // The right column (month and agenda) can be hidden for a wider day page; remembered per device.
  const [asideOpen, setAsideOpen] = useState(() => { try { return localStorage.getItem('remo-calendar-aside') !== 'hidden'; } catch { return true; } });
  const [compact,setCompact]=useState(()=>window.matchMedia('(max-width:760px)').matches),[mobileAside,setMobileAside]=useState(false);
  useEffect(()=>{const media=window.matchMedia('(max-width:760px)');const changed=()=>setCompact(media.matches);media.addEventListener?.('change',changed);return()=>media.removeEventListener?.('change',changed);},[]);
  const asideExpanded=compact?mobileAside:asideOpen,asideId=React.useId();
  const toggleAside=()=>{if(compact){setMobileAside(v=>!v);return;}setAsideOpen(v=>{try{localStorage.setItem('remo-calendar-aside',v?'hidden':'shown');}catch{}return !v;});};
  const popoverRef = useRef<HTMLDivElement>(null);
  const pillBtnRef = useRef<HTMLButtonElement>(null);
  const stripScrollRef = useRef<HTMLDivElement>(null);

  const draftSlot=useRef<{date:string;node:Node}|null>(null),created=useRef(false);
  if(draftSlot.current?.date!==selectedDate||created.current&&!nodes.some(n=>n.parentId===`journal-${selectedDate}`)){draftSlot.current={date:selectedDate,node:bullet(crypto.randomUUID(),{parentId:`journal-${selectedDate}`}) as Node};created.current=false;}
  const draft=draftSlot.current.node,draftValue=useRef(draft);
  if(draftValue.current.id!==draft.id)draftValue.current=draft;
  const materializeDraft=()=>{if(!created.current&&!props.readCurrentNode?.(draft.id)){created.current=true;props.onCreateNote?.(selectedDate,{text:draftValue.current.text,formatting:draftValue.current.formatting},draft.id);}};
  const changeNote=(id:string,value:{text:string;formatting:string})=>{if(id===draft.id&&!created.current&&!props.readCurrentNode?.(id)){draftValue.current={...draft,...value};if(value.text.trim()){created.current=true;props.onCreateNote?.(selectedDate,value,id);}}else (props.onEditorChange||props.onChange)(id,value);};
  useLayoutEffect(()=>{const el=stripScrollRef.current,selected=el?.querySelector<HTMLElement>('.strip-day-btn.selected');if(el&&selected){const box=el.getBoundingClientRect(),day=selected.getBoundingClientRect();el.scrollTo({left:el.scrollLeft+day.left-box.left-(el.clientWidth-day.width)/2,behavior:'auto'});}},[selectedDate,props.monthView]);
  // Picker month navigation state
  const [pickerYear, setPickerYear] = useState(() => parseLocalDate(selectedDate).getFullYear());
  const [pickerMonth, setPickerMonth] = useState(() => parseLocalDate(selectedDate).getMonth());

  // Popover mode: "month" | "year"
  const [popoverMode, setPopoverMode] = useState<"month" | "year">("month");

  // Year range start for 12-year window (e.g. 2019 for 2019 - 2030)
  const [yearRangeStart, setYearRangeStart] = useState(() => {
    const y = parseLocalDate(selectedDate).getFullYear();
    return Math.floor((y - 2019) / 12) * 12 + 2019;
  });

  // Keep picker in sync when selectedDate changes externally
  useEffect(() => {
    const d = parseLocalDate(selectedDate);
    const y = d.getFullYear();
    setPickerYear(y);
    setPickerMonth(d.getMonth());
    setYearRangeStart(Math.floor((y - 2019) / 12) * 12 + 2019);
  }, [selectedDate]);

  const yearRangeList = useMemo(() => {
    const list: number[] = [];
    for (let i = 0; i < 12; i++) {
      list.push(yearRangeStart + i);
    }
    return list;
  }, [yearRangeStart]);

  const idx = useMemo(() => snapshotIndex(nodes), [nodes]);
  // Find all dates that have notes
  const datesWithNotes = useMemo(() => {
    const set = new Set<string>();
    const attached=new Set(props.media?.map(m=>m.bulletId));
    for(const n of nodes)if(n.journalDate&&(idx.children.get(n.id)||[]).some((child:Node)=>child.text.trim()||attached.has(child.id)))set.add(n.journalDate);
    return set;
  }, [idx,props.media]);

  // Find daily root for currently selected date
  const rootId = `journal-${selectedDate}`;
  const dailyRoot = idx.byId.get(rootId);
  const dailyBullets = dailyRoot ? idx.children.get(rootId) || [] : [];
  const hasBulletsForDay = dailyBullets.length > 0;
  // An empty day keeps its add affordance without displaying a deletable-looking draft.
  const activeDraft = props.editing === draft.id ? draftValue.current : null;
  const noteNodes=useMemo(()=>hasBulletsForDay||!activeDraft?nodes:[
    ...nodes,
    ...(!dailyRoot?[bullet(rootId,{text:formatDatePill(selectedDate),journalDate:selectedDate}) as Node]:[]),
    activeDraft,
  ],[nodes,hasBulletsForDay,dailyRoot,rootId,selectedDate,activeDraft]);

  // Generate 45 days for horizontal date strip centered around selectedDate
  const stripDays = useMemo(() => {
    const list: { dateStr: string; dayNum: number; weekday: string; monthLabel?: string; isFirstOfMonth: boolean }[] = [];
    const base = parseLocalDate(selectedDate);
    const start = new Date(base);
    start.setDate(start.getDate() - 10);

    let lastMonth = -1;
    for (let i = 0; i < 40; i++) {
      const cur = new Date(start);
      cur.setDate(cur.getDate() + i);
      const curMonth = cur.getMonth();
      const isFirstOfMonth = cur.getDate() === 1 || i === 0;
      const monthLabel = (isFirstOfMonth || curMonth !== lastMonth)
        ? MONTH_NAMES_SHORT[curMonth].toUpperCase()
        : undefined;
      lastMonth = curMonth;

      list.push({
        dateStr: getLocalDateString(cur),
        dayNum: cur.getDate(),
        weekday: WEEKDAY_NAMES_2[cur.getDay()],
        monthLabel,
        isFirstOfMonth: cur.getDate() === 1,
      });
    }
    return list;
  }, [selectedDate]);

  // Mini calendar grid generation for picker
  const pickerCalendarDays = useMemo(() => {
    const firstDay = new Date(pickerYear, pickerMonth, 1);
    const startDayOfWeek = firstDay.getDay(); // 0 is Sunday
    const daysInMonth = new Date(pickerYear, pickerMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(pickerYear, pickerMonth, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

    // Prev month padding
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(pickerYear, pickerMonth - 1, d);
      days.push({
        dateStr: getLocalDateString(prevDate),
        dayNum: d,
        isCurrentMonth: false,
      });
    }

    // Current month
    for (let i = 1; i <= daysInMonth; i++) {
      const curDate = new Date(pickerYear, pickerMonth, i);
      days.push({
        dateStr: getLocalDateString(curDate),
        dayNum: i,
        isCurrentMonth: true,
      });
    }

    // Next month padding to fill complete grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining + 7; i++) {
      if (days.length >= 35 && remaining === 0) break;
      const nextDate = new Date(pickerYear, pickerMonth + 1, i);
      days.push({
        dateStr: getLocalDateString(nextDate),
        dayNum: i,
        isCurrentMonth: false,
      });
      if (days.length >= 42) break;
    }

    return days;
  }, [pickerYear, pickerMonth]);

  const prevMonth = () => {
    if (pickerMonth === 0) {
      setPickerMonth(11);
      setPickerYear((y) => y - 1);
    } else {
      setPickerMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (pickerMonth === 11) {
      setPickerMonth(0);
      setPickerYear((y) => y + 1);
    } else {
      setPickerMonth((m) => m + 1);
    }
  };

  const relativePrefix = getRelativeDatePrefix(selectedDate);
  const datePillText = formatDatePill(selectedDate);

  // Jump to specific month
  const jumpToMonth = (year: number, monthIndex: number) => {
    const target = new Date(year, monthIndex, 1);
    onSelectDate(getLocalDateString(target));
  };

  const longHeading = parseLocalDate(selectedDate).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", ...(selectedDate.slice(0, 4) === getLocalDateString().slice(0, 4) ? {} : { year: "numeric" }) });
  const shortHeading = parseLocalDate(selectedDate).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  // A week strip for phones: the week that holds the selected day, Sunday first.
  const weekStart = addDays(selectedDate, -((parseLocalDate(selectedDate).getDay() - (props.weekStartsOn ?? 0) + 7) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const notesSection = (
      <div className="calendar-notes-section">
        <div className="calendar-notes-label">Daily notes</div>
          <OutlineView
            key={rootId}
            hideTitle
            fitContent={!!props.aside}
            nodes={noteNodes}
            scope={rootId}
            search={props.search}
            showCompleted={props.showCompleted}
            readingSize={props.readingSize}
            onImages={(id,files)=>{if(id===draft.id&&files.length)materializeDraft();props.onImages?.(id,files);}}
            onImageDrop={props.onImageDrop ? (id,image)=>{if(id===draft.id)materializeDraft();props.onImageDrop?.(id,image);} : undefined}
            onRemoveMedia={props.onRemoveMedia}
            onResizeMedia={props.onResizeMedia}
            onOccludeMedia={props.onOccludeMedia}
            editing={props.editing}
            caret={props.caret}
            disabled={props.disabled}
            assets={props.assets}
            media={props.media}
            onVisibleRows={props.onVisibleRows}
            onEdit={props.onEdit}
            onZoom={id=>id===draft.id&&!created.current?props.onEdit(id):props.onZoom(id)}
            onMindmap={props.onMindmap}
            onToggle={props.onToggle}
            onChange={changeNote}
            onEditorChange={changeNote}
            readCurrentNode={id=>props.readCurrentNode?.(id)||(id===draft.id?draftValue.current:undefined)}
            onCommand={props.onCommand}
            onOutlinePaste={(id,start,end,text)=>{if(id===draft.id)materializeDraft();props.onOutlinePaste(id,start,end,text);}}
            onReady={props.onReady}
            onMove={props.onMove}
            onTask={props.onTask}
            onMenu={props.onMenu}
            onAdd={() => hasBulletsForDay||created.current?props.onAddBullet(props.selectedDate):props.onEdit(draft.id)}
            onDeleteNodes={props.onDeleteNodes}
            setNotice={props.setNotice}
          />
          {props.aside&&<p className="cal2-notes-hint">Bullets save to this day's calendar notes · Tab to nest</p>}
      </div>
  );
  return (
    <Popover.Root open={popoverOpen} onOpenChange={setPopoverOpen}><div className={`calendar-view ${props.aside?'cal2':props.autoOpen===false?'has-workdays':''}${props.aside&&!asideExpanded?' cal2-aside-hidden':''}`}>
      {props.aside?<><div ref={pageScroll} className="cal2-page">
      {props.topBar}
      <div className="calendar-header-row cal2-header">
        <div className="calendar-title-wrap">
          <span className="calendar-prefix">{relativePrefix.replace(/,\s*$/,'')}</span>
          <Popover.Trigger asChild><button
            ref={pillBtnRef}
            className={`calendar-date-pill ${popoverOpen ? "active" : ""}`}
            aria-label={`${longHeading} · choose a date`}
            aria-expanded={popoverOpen}
          >
            <h1 className="calendar-day-title"><span className="cal-long">{longHeading}</span><span className="cal-short">{shortHeading}</span></h1>
          </button></Popover.Trigger>
        </div>
        <div className="cal2-day-nav">
          <button className="icon-button" title="Previous day" aria-label="Previous day" onClick={() => onSelectDate(addDays(selectedDate, -1))}><Icon name="back" size={16} /></button>
          <button className="icon-button" title="Next day" aria-label="Next day" onClick={() => onSelectDate(addDays(selectedDate, 1))}><Icon name="forward" size={16} /></button>
          <button className="icon-button cal2-aside-toggle" title={asideExpanded ? "Hide month and agenda" : "Show month and agenda"} aria-label={asideExpanded ? "Hide month and agenda" : "Show month and agenda"} aria-expanded={asideExpanded} aria-controls={asideId} onClick={toggleAside}><Icon name={asideExpanded ? "sidebarCollapse" : "sidebarExpand"} size={16} /><span>Agenda</span></button>
        </div>
        {props.headerExtra}
      </div>
      <div className="cal-week" role="group" aria-label="This week">{week.map(day=>{const d=parseLocalDate(day);return <button key={day} aria-pressed={day===selectedDate} aria-label={d.toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"})} className={day===getLocalDateString()?'is-today':''} onClick={()=>onSelectDate(day)}><span>{d.toLocaleDateString(undefined,{weekday:"narrow"})}</span><b>{d.getDate()}</b></button>;})}</div>
      {props.trackers}
      {props.dayPlan}
      {notesSection}
      </div>
      <aside id={asideId} className="cal2-aside" aria-label="Agenda" hidden={!asideExpanded}><div className="cal2-aside-controls"><button type="button" className="icon-button" aria-label="Collapse calendar panel" title="Collapse calendar panel" aria-expanded={asideExpanded} aria-controls={asideId} onClick={toggleAside}><Icon name="sidebarCollapse" size={18}/></button></div>{props.aside}</aside></>:<>
      {/* Top Heading */}
      <div className="calendar-header-row">
        <div className="calendar-title-wrap">
          <span className="calendar-prefix">{relativePrefix.replace(/,\s*$/,'')}</span>
          <Popover.Trigger asChild><button
            ref={pillBtnRef}
            className={`calendar-date-pill ${popoverOpen ? "active" : ""}`}
            aria-label="Toggle calendar picker"
            aria-expanded={popoverOpen}
          >
            {datePillText}
          </button></Popover.Trigger>
        </div>
      </div>
      </>}

      {/* Date Picker Popover Dropdown */}
      {popoverOpen && (
        <Popover.Portal container={document.querySelector(".app")||document.body}><Popover.Content ref={popoverRef} className="calendar-popover" sideOffset={8} align="start" collisionPadding={12} aria-label="Date picker">
          <div className="calendar-popover-header">
            <span>{datePillText}</span>
          </div>

          <div className="calendar-quick-options">
            <button
              onClick={() => {
                onSelectDate(getLocalDateString());
                setPopoverOpen(false);
              }}
            >
              <Icon name="sun" size={16} />
              <span>Today</span>
            </button>
            <button
              onClick={() => {
                onSelectDate(addDays(getLocalDateString(), 1));
                setPopoverOpen(false);
              }}
            >
              <Icon name="moon" size={16} />
              <span>Tomorrow</span>
            </button>
            <button
              onClick={() => {
                onSelectDate(addDays(getLocalDateString(), 7));
                setPopoverOpen(false);
              }}
            >
              <Icon name="calendar" size={16} />
              <span>Next week</span>
            </button>
          </div>

          {/* Month or Year View based on popoverMode */}
          {popoverMode === "year" ? (
            <>
              <div className="calendar-year-nav">
                <button
                  className="calendar-year-range-title"
                  onClick={() => setPopoverMode("month")}
                  title="Switch to month view"
                >
                  {yearRangeStart} - {yearRangeStart + 11}
                </button>
                <div className="calendar-mini-nav-btns">
                  <button
                    className="icon-button"
                    onClick={() => setYearRangeStart((s) => s - 12)}
                    aria-label="Previous 12 years"
                  >
                    <Icon name="back" size={14} />
                  </button>
                  <button
                    className="icon-button"
                    onClick={() => setYearRangeStart((s) => s + 12)}
                    aria-label="Next 12 years"
                  >
                    <Icon name="chevron" size={14} />
                  </button>
                </div>
              </div>

              <div className="calendar-year-grid">
                {yearRangeList.map((y) => {
                  const isSelected = y === parseLocalDate(selectedDate).getFullYear();
                  return (
                    <button
                      key={y}
                      className={`calendar-year-cell ${isSelected ? "selected" : ""}`}
                      onClick={() => {
                        setPickerYear(y);
                        const curD = parseLocalDate(selectedDate);
                        curD.setFullYear(y);
                        onSelectDate(getLocalDateString(curD));
                        setPopoverMode("month");
                      }}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Mini Month Grid */}
              <div className="calendar-mini-nav">
                <button
                  className="calendar-mini-month-year-btn"
                  onClick={() => setPopoverMode("year")}
                  title="Choose year"
                >
                  {MONTH_NAMES_SHORT[pickerMonth]} {pickerYear}
                </button>
                <div className="calendar-mini-nav-btns">
                  <button className="icon-button" onClick={prevMonth} aria-label="Previous month">
                    <Icon name="back" size={14} />
                  </button>
                  <button className="icon-button" onClick={nextMonth} aria-label="Next month">
                    <Icon name="chevron" size={14} />
                  </button>
                </div>
              </div>

              <div className="calendar-mini-weekdays">
                {WEEKDAY_NAMES_2.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="calendar-mini-grid">
                {pickerCalendarDays.map((item) => {
                  const isSelected = item.dateStr === selectedDate;
                  const hasNotes = datesWithNotes.has(item.dateStr);
                  return (
                    <button
                      key={item.dateStr}
                      aria-pressed={isSelected} aria-label={item.dateStr} className={`calendar-mini-day ${item.isCurrentMonth ? "in-month" : "out-month"} ${isSelected ? "selected" : ""}`}
                      onClick={() => {
                        onSelectDate(item.dateStr);
                        setPopoverOpen(false);
                      }}
                    >
                      <span className="mini-day-num">{item.dayNum}</span>{props.workdayMarker?.(item.dateStr)}
                      {(hasNotes||props.hasReminder?.(item.dateStr)) && <span className={`mini-day-dot ${props.hasReminder?.(item.dateStr)?'has-reminder':''}`} title={props.hasReminder?.(item.dateStr)?'Calendar reminders':''}/>}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="calendar-popover-footer">
            <button className="popover-action-item" onClick={()=>setPopoverOpen(false)}>Done</button>
          </div>
        </Popover.Content></Popover.Portal>
      )}

      {/* Horizontal Date Strip (Timeline) */}
      {!props.monthView && !props.aside && <div className="calendar-strip-container">
        <div className="calendar-strip-nav-left">
          <button
            className="icon-button strip-arrow-btn"
            title="Previous day"
            aria-label="Previous day"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
          >
            <Icon name="back" size={15} />
          </button>
          <button
            className={`icon-button strip-calendar-btn ${popoverOpen ? "active" : ""}`}
            title="Pick date"
            aria-label="Pick date"
            onClick={() => setPopoverOpen((v) => !v)}
          >
            <Icon name="calendar" size={16} />
          </button>
          <button
            className="icon-button strip-arrow-btn"
            title="Next day"
            aria-label="Next day"
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
          >
            <Icon name="chevron" size={15} />
          </button>
        </div>

        <div ref={stripScrollRef} className="calendar-strip-scroll">
          {stripDays.map((d) => {
            const isSelected = d.dateStr === selectedDate;
            const hasNotes = datesWithNotes.has(d.dateStr);
            return (
              <div key={d.dateStr} className="strip-day-col">
                {d.monthLabel ? (
                  <span className="strip-month-label">{d.monthLabel}</span>
                ) : (
                  <span className="strip-month-label-placeholder" />
                )}
                <button
                  aria-pressed={isSelected} aria-label={d.dateStr} className={`strip-day-btn ${isSelected ? "selected" : ""}`}
                  onClick={() => onSelectDate(d.dateStr)}
                >
                  <span className="strip-weekday">{d.weekday}</span>
                  <span className="strip-day-num">{d.dayNum}</span>{props.workdayMarker?.(d.dateStr)}
                  <span className={`strip-dot ${hasNotes||props.hasReminder?.(d.dateStr) ? "visible" : ""} ${props.hasReminder?.(d.dateStr)?'has-reminder':''}`} title={props.hasReminder?.(d.dateStr)?'Calendar reminders':''}/>
                </button>
              </div>
            );
          })}
        </div>

        {/* Right upcoming years and months jump targets */}
        <div className="calendar-strip-right-shortcuts">
          <button
            className="shortcut-year-btn"
            title="Choose year"
            onClick={() => {
              setPickerYear(parseLocalDate(selectedDate).getFullYear());
              setPopoverMode("year");
              setPopoverOpen(true);
            }}
          >
            {parseLocalDate(selectedDate).getFullYear()}
          </button>
          <button
            className="shortcut-year-btn muted"
            title="Choose year"
            onClick={() => {
              setPickerYear(parseLocalDate(selectedDate).getFullYear() + 1);
              setPopoverMode("year");
              setPopoverOpen(true);
            }}
          >
            {parseLocalDate(selectedDate).getFullYear() + 1}
          </button>
          <div className="shortcut-months">
            {MONTH_NAMES_SHORT.slice(
              parseLocalDate(selectedDate).getMonth() + 1,
              parseLocalDate(selectedDate).getMonth() + 4
            ).map((mName, idxOffset) => (
              <button
                key={mName}
                className="shortcut-month-btn"
                onClick={() =>
                  jumpToMonth(
                    parseLocalDate(selectedDate).getFullYear(),
                    parseLocalDate(selectedDate).getMonth() + 1 + idxOffset
                  )
                }
              >
                {mName}
              </button>
            ))}
          </div>
        </div>
      </div>

      }
      {/* Daily Notes Content Area */}
      {!props.aside&&<>{props.trackers}
      {props.workdays}
      {props.reminders}
      {notesSection}</>}
    </div></Popover.Root>
  );
}
