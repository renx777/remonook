import { useState, lazy, Suspense } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Workspace } from "./data";
import { Icon } from "./icons";
import {
  dailyTrackers,
  enableDailyTracker,
  setDailyTracker,
} from "./daily-trackers.mjs";
import { workdaysV2, updateWorkdaysV2 } from "./workdays-v2.mjs";
import { WorkMode } from "./WorkMode";
const WorkdaysCalendar = lazy(() =>
  import("./WorkdaysCalendar").then((m) => ({ default: m.WorkdaysCalendar })),
);
import {dashboard,toggleHabit} from './dashboard.mjs';
import { localDate } from "./calendar-events.mjs";
import { allTrackers, valueOn, setTrackerValue, fmtValue, fmtMinutes, archiveTracker, TYPE_NAMES, fmtGoal } from "./trackers.mjs";
import { goalProgress } from "./tracker-stats.mjs";
import "./calendar-trackers.css";
export function CalendarTrackers({
  doc,
  date,
  disabled,
  onChange,
  onDate,
  workModeInHeader = false,
  showHabits = true,
  workspaceOpen,
  onWorkspace,
  settingsOpen,
  onSettings,
  hideRow = false,
  workspaceTab,
  onNewTracker,
  onEditTracker,
  weekStart = 1,
}: {
  doc: Workspace;
  date: string;
  disabled: boolean;
  onDate?: (date: string) => void;
  /** The page shows the work mode switch itself. */
  workModeInHeader?: boolean;
  showHabits?: boolean;
  workspaceOpen?: boolean;
  onWorkspace?: (open: boolean) => void;
  /** Controlled tracker settings dialog (Calendar settings opens it). */
  settingsOpen?: boolean;
  onSettings?: (open: boolean) => void;
  /** Month and Stats views keep only the dialogs (Workdays, tracker settings), not the check-in row. */
  hideRow?: boolean;
  /** Which Workdays tab opens first (Stats → Manage opens Plan). */
  workspaceTab?: string;
  /** Open the tracker editor (new, or an existing custom tracker). */
  onNewTracker?: () => void;
  onEditTracker?: (id: string) => void;
  weekStart?: 0 | 1;
  onChange: (update: (doc: Workspace) => Workspace) => void;
}) {
  const [ownWorkspace, setOwnWorkspace] = useState(false),
    workspace = workspaceOpen ?? ownWorkspace,
    setWorkspace = onWorkspace ?? setOwnWorkspace,
    [ownOpen, setOwnOpen] = useState(false),
    open = settingsOpen ?? ownOpen,
    setOpen = onSettings ?? setOwnOpen,
    [chip, setChip] = useState<string | null>(null),
    [error, setError] = useState("");
  const habits = dashboard(doc);
  const data = dailyTrackers(doc),
    w = workdaysV2(doc, date),
    fields = Object.values(data.definitions) as any[],
    trackers = allTrackers(doc) as any[],
    custom = trackers.filter((t) => t.source === "custom"),
    enabled = trackers.filter((t) => t.enabled),
    future = date > localDate();
  const change = (fn: (doc: Workspace) => Workspace) => {
    try {
      onChange(fn);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <section className={"calendar-trackers calendar-checkins" + (hideRow ? " is-hidden" : "")} aria-label={hideRow ? undefined : "Daily check-in"}>
      {!hideRow && (
        <div className="checkin-row">
          <span className="checkin-label">Check-in</span>
          {w.enabled && !workModeInHeader && (
            <WorkMode
              doc={doc}
              date={date}
              disabled={disabled}
              onChange={onChange}
              onWorkspace={() => setWorkspace(true)}
            />
          )}
          {showHabits && Object.values(habits.habits).filter((h:any)=>!h.archived).map((h:any)=>{
            const checked=!!habits.checks[h.id+':'+date];
            return <div className={'checkin-chip'+(checked?' is-set':'')} key={'habit-'+h.id}>
              <button type="button" disabled={disabled||future} aria-pressed={checked} aria-label={h.title+' on '+date} onClick={()=>change(d=>toggleHabit(d,h.id,date))}>
                <span>{h.title}</span><b>{checked?'✓':'+'}</b>
              </button>
            </div>;
          })}
          {enabled.map((t) => (
            <CheckinChip
              key={t.id}
              t={t}
              doc={doc}
              date={date}
              weekStart={weekStart}
              disabled={disabled}
              open={chip === t.id}
              onOpen={(open) => setChip(open ? t.id : null)}
              onSet={(value) => {
                change((d) =>
                  t.source === "daily"
                    ? setDailyTracker(d, date, t.id, value as string | null)
                    : setTrackerValue(d, date, t.id, value),
                );
                setChip(null);
              }}
            />
          ))}
          <button type="button" className="checkin-add" aria-label="Manage daily trackers" onClick={() => setOpen(true)}>
            {enabled.length ? "Edit" : "+ Add a tracker"}
          </button>
          {enabled.length > 0 && onNewTracker && (
            <button type="button" className="checkin-add checkin-new" aria-label="New tracker" title="New tracker" onClick={onNewTracker}>
              <Icon name="plus" size={14} />
            </button>
          )}
        </div>
      )}
      {error && !open && <p role="alert">{error}</p>}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal
          container={document.querySelector(".app") || document.body}
        >
          <Dialog.Overlay className="tracker-overlay" />
          <Dialog.Content
            className="tracker-dialog"
            aria-describedby="tracker-description"
          >
            <header>
              <Dialog.Title>Daily trackers</Dialog.Title>
              <Dialog.Close aria-label="Close daily tracker settings">
                <Icon name="close" size={20} />
              </Dialog.Close>
            </header>
            <Dialog.Description id="tracker-description">
              Choose what to track. Turned-off and archived trackers keep their history.
            </Dialog.Description>
            <label className="tracker-setting">
              <span>
                <strong>Workdays</strong>
                <small>WFH/WFO check-in, plans and office goals</small>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label="Enable Workdays tracker"
                checked={w.enabled}
                disabled={disabled}
                onChange={(e) =>
                  change((d) =>
                    updateWorkdaysV2(d, (w) => ({
                      ...w,
                      enabled: e.target.checked,
                    })),
                  )
                }
              />
            </label>
            {fields.map((field) => (
              <label className="tracker-setting" key={field.id}>
                <span>
                  <strong>{field.label}</strong>
                  <small>{Object.values(field.options).join(" · ")}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={"Enable " + field.label + " tracker"}
                  checked={field.enabled}
                  disabled={disabled}
                  onChange={(e) =>
                    change((d) =>
                      enableDailyTracker(d, field.id, e.target.checked),
                    )
                  }
                />
              </label>
            ))}
            {custom.map((t) => (
              <div className="tracker-setting" key={t.id}>
                <span>
                  <strong>{t.label}</strong>
                  <small>
                    {TYPE_NAMES[t.type as keyof typeof TYPE_NAMES]}
                    {t.goal ? " · " + fmtGoal(t) : ""}
                    {t.enabled ? "" : " · archived"}
                  </small>
                </span>
                <span className="tracker-setting-actions">
                  {onEditTracker && (
                    <button type="button" aria-label={"Edit " + t.label} disabled={disabled} onClick={() => onEditTracker(t.id)}>
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={(t.enabled ? "Archive " : "Restore ") + t.label}
                    disabled={disabled}
                    onClick={() => change((d) => archiveTracker(d, t.id, t.enabled))}
                  >
                    {t.enabled ? "Archive" : "Restore"}
                  </button>
                </span>
              </div>
            ))}
            {onNewTracker && (
              <button type="button" className="tracker-new" disabled={disabled} onClick={onNewTracker}>
                <Icon name="plus" size={14} /> New tracker
              </button>
            )}
            <p className="daily-tracker-hint">Templates: gym, sleep, reading, water, meditation, medication and mood, or your own yes/no, choice, number or time tracker with an optional goal.</p>
            {error && <p role="alert">{error}</p>}
            <Dialog.Close className="tracker-done">Done</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {workspace && (
        <Suspense fallback={<p role="status">Loading Workdays…</p>}>
          <WorkdaysCalendar
            doc={doc}
            date={date}
            disabled={disabled}
            onChange={onChange}
            onDate={onDate || (() => {})}
            onClose={() => setWorkspace(false)}
            initialTab={workspaceTab}
          />
        </Suspense>
      )}
    </section>
  );
}

const QUICK = [15, 30, 60];
/** One check-in chip: shows the day's value; opens the right input for the tracker's type. */
function CheckinChip({ t, doc, date, weekStart, disabled, open, onOpen, onSet }: { t: any; doc: Workspace; date: string; weekStart: 0 | 1; disabled: boolean; open: boolean; onOpen: (open: boolean) => void; onSet: (value: unknown) => void }) {
  const value = valueOn(doc, t, date),
    g = t.goal && t.goal.per === "day" ? goalProgress(doc, t, date, date, weekStart) : null;
  const shown = value === null ? "" : t.type === "yesno" ? (value ? "✓" : "✗") : g && t.type === "number" ? `${+(+value).toFixed(2)}/${t.goal.value}` : fmtValue(t, value);
  const spoken = value === null ? "not logged" : fmtValue(t, value) + (g ? ` of ${t.type === "duration" ? fmtMinutes(t.goal.value) : t.goal.value}` : "");
  const [num, setNum] = useState<string>(""),
    [hours, setHours] = useState(""),
    [mins, setMins] = useState("");
  const toggle = () => {
    if (!open) {
      if (t.type === "number") setNum(value === null ? "" : String(value));
      if (t.type === "duration") {
        setHours(value === null ? "" : String(Math.floor((value as number) / 60)));
        setMins(value === null ? "" : String((value as number) % 60));
      }
    }
    onOpen(!open);
  };
  const stepBy = t.step || 1,
    minutes = (Number(hours) || 0) * 60 + (Number(mins) || 0);
  return (
    <div className={"checkin-chip" + (value !== null ? " is-set" : "") + (open ? " is-open" : "") + (t.source === "custom" ? (t.color ? " trk-" + t.color : " trk-accent") : "")}>
      <button type="button" aria-expanded={open} aria-label={`${t.label}: ${spoken}. Change`} onClick={toggle}>
        <span>{t.label}</span>
        <b>{shown || "add"}</b>
      </button>
      {open && (
        <div className="daily-tracker-field checkin-options" role="group" aria-label={t.label}>
          {t.type === "choice" && (
            <div className="daily-tracker-options">
              {Object.entries(t.options).map(([id, name]) => (
                <label key={id} className={value === id ? "selected" : ""}>
                  <input type="radio" disabled={disabled} name={t.id + "-" + date} checked={value === id} onChange={() => onSet(id)} />
                  <span>{name as string}</span>
                </label>
              ))}
            </div>
          )}
          {t.type === "yesno" && (
            <div className="checkin-buttons">
              <button type="button" aria-pressed={value === true} disabled={disabled} onClick={() => onSet(true)}>Yes</button>
              <button type="button" aria-pressed={value === false} disabled={disabled} onClick={() => onSet(false)}>No</button>
            </div>
          )}
          {t.type === "number" && (
            <form className="checkin-number" onSubmit={(e) => { e.preventDefault(); if (num !== "") onSet(Math.max(0, Number(num))); }}>
              <button type="button" aria-label={"Less " + t.label} disabled={disabled} onClick={() => setNum(String(Math.max(0, +((Number(num) || 0) - stepBy).toFixed(2))))}>−</button>
              <input aria-label={t.label + (t.unit ? " in " + t.unit : "")} type="number" min="0" step="any" inputMode="decimal" value={num} onChange={(e) => setNum(e.target.value)} autoFocus />
              <button type="button" aria-label={"More " + t.label} disabled={disabled} onClick={() => setNum(String(+((Number(num) || 0) + stepBy).toFixed(2)))}>+</button>
              {t.unit && <span className="cal3-muted">{t.unit}</span>}
              <button type="submit" className="checkin-save" disabled={disabled || num === ""}>Save</button>
            </form>
          )}
          {t.type === "duration" && (
            <form className="checkin-number" onSubmit={(e) => { e.preventDefault(); onSet(Math.min(1440, Math.round(minutes))); }}>
              <input aria-label={t.label + " hours"} type="number" min="0" max="24" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="0" autoFocus />
              <span className="cal3-muted">h</span>
              <input aria-label={t.label + " minutes"} type="number" min="0" max="59" value={mins} onChange={(e) => setMins(e.target.value)} placeholder="0" />
              <span className="cal3-muted">m</span>
              {QUICK.map((q) => (
                <button type="button" key={q} aria-label={`Add ${fmtMinutes(q)}`} onClick={() => { const next = minutes + q; setHours(String(Math.floor(next / 60))); setMins(String(next % 60)); }}>+{fmtMinutes(q)}</button>
              ))}
              <button type="submit" className="checkin-save" disabled={disabled || (hours === "" && mins === "")}>Save</button>
            </form>
          )}
          {value !== null && (
            <button type="button" className="checkin-clear" aria-label={"Clear " + t.label} disabled={disabled} onClick={() => onSet(null)}>
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}
