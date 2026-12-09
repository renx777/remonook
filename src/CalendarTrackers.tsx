import { useState, lazy, Suspense } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Workspace } from "./data";
import { Icon } from "./icons";
import {
  dailyTrackers,
  addDailyTracker,
  enableDailyTracker,
  setDailyTracker,
} from "./daily-trackers.mjs";
import { workdaysV2, updateWorkdaysV2 } from "./workdays-v2.mjs";
import { WorkMode } from "./WorkMode";
const WorkdaysCalendar = lazy(() =>
  import("./WorkdaysCalendar").then((m) => ({ default: m.WorkdaysCalendar })),
);
import { localDate } from "./calendar-events.mjs";
import "./calendar-trackers.css";
export function CalendarTrackers({
  doc,
  date,
  disabled,
  onChange,
  onDate,
  workModeInHeader = false,
  workspaceOpen,
  onWorkspace,
  settingsOpen,
  onSettings,
  hideRow = false,
  workspaceTab,
}: {
  doc: Workspace;
  date: string;
  disabled: boolean;
  onDate?: (date: string) => void;
  /** The page shows the work mode switch itself. */
  workModeInHeader?: boolean;
  workspaceOpen?: boolean;
  onWorkspace?: (open: boolean) => void;
  /** Controlled tracker settings dialog (Calendar settings opens it). */
  settingsOpen?: boolean;
  onSettings?: (open: boolean) => void;
  /** Month and Stats views keep only the dialogs (Workdays, tracker settings), not the check-in row. */
  hideRow?: boolean;
  /** Which Workdays tab opens first (Stats → Manage opens Plan). */
  workspaceTab?: string;
  onChange: (update: (doc: Workspace) => Workspace) => void;
}) {
  const [ownWorkspace, setOwnWorkspace] = useState(false),
    workspace = workspaceOpen ?? ownWorkspace,
    setWorkspace = onWorkspace ?? setOwnWorkspace,
    [ownOpen, setOwnOpen] = useState(false),
    open = settingsOpen ?? ownOpen,
    setOpen = onSettings ?? setOwnOpen,
    [chip, setChip] = useState<string | null>(null),
    [label, setLabel] = useState(""),
    [options, setOptions] = useState(""),
    [error, setError] = useState("");
  const data = dailyTrackers(doc),
    w = workdaysV2(doc, date),
    fields = Object.values(data.definitions) as any[],
    enabled = fields.filter((f) => f.enabled),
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
          {enabled.map((field) => {
            const value = data.entries[date]?.[field.id] as string | undefined,
              answer = value ? (field.options[value] as string) : "";
            return (
              <div className={"checkin-chip" + (answer ? " is-set" : "") + (chip === field.id ? " is-open" : "")} key={field.id}>
                <button
                  type="button"
                  aria-expanded={chip === field.id}
                  aria-label={`${field.label}: ${answer || "not logged"}. Change`}
                  onClick={() => setChip(chip === field.id ? null : field.id)}
                >
                  <span>{field.label}</span>
                  <b>{answer || "add"}</b>
                </button>
                {chip === field.id && (
                  <div className="daily-tracker-field checkin-options" role="group" aria-label={field.label}>
                    <div className="daily-tracker-options">
                      {Object.entries(field.options).map(([id, name]) => (
                        <label key={id} className={value === id ? "selected" : ""}>
                          <input
                            type="radio"
                            disabled={disabled}
                            name={field.id + "-" + date}
                            checked={value === id}
                            onChange={() => {
                              change((d) => setDailyTracker(d, date, field.id, id));
                              setChip(null);
                            }}
                          />
                          <span>{name as string}</span>
                        </label>
                      ))}
                      {value && (
                        <button
                          type="button"
                          aria-label={"Clear " + field.label}
                          disabled={disabled}
                          onClick={() => {
                            change((d) => setDailyTracker(d, date, field.id, null));
                            setChip(null);
                          }}
                        >
                          <Icon name="close" size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" className="checkin-add" aria-label="Manage daily trackers" onClick={() => setOpen(true)}>
            {enabled.length ? "Edit" : "+ Add a tracker"}
          </button>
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
              Choose what to track. Disabled trackers keep their history.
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
            <div className="tracker-presets">
              <span>Try a template</span>
              {[
                ["Mood", "Great, Okay, Low"],
                ["Exercise", "Rest, Light, Workout"],
                ["Energy", "High, Medium, Low"],
              ].map(([name, choices]) => (
                <button
                  key={name}
                  disabled={disabled || fields.some((f) => f.label === name)}
                  onClick={() =>
                    change((d) => addDailyTracker(d, name, choices.split(",")))
                  }
                >
                  {name}
                  <Icon name="plus" size={14} />
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  onChange((d) =>
                    addDailyTracker(d, label, options.split(",")),
                  );
                  setLabel("");
                  setOptions("");
                  setError("");
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
            >
              <h3>Create your own tracker</h3>
              <label>
                Name
                <input
                  aria-label="Tracker name"
                  required
                  maxLength={60}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Study session"
                />
              </label>
              <label>
                Options, separated by commas
                <input
                  aria-label="Tracker options"
                  required
                  value={options}
                  onChange={(e) => setOptions(e.target.value)}
                  placeholder="Not today, Short, Deep focus"
                />
              </label>
              <p>Choose 2–8 options. Each day has one answer.</p>
              <button disabled={disabled || fields.length >= 20}>
                Add tracker
              </button>
            </form>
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
