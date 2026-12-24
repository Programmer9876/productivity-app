import { useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { addLog, deleteLog, restoreLog } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { isKeyboardClick, isRepeatClick } from "@/utils/clicks";
import { addDays, formatDay, formatTime } from "@/utils/date";
import { logsOn } from "@/utils/logs";
import { shorten } from "@/utils/text";
import { CHEAT_TIER_LABELS, CHEAT_TIERS, type CheatTier, type LogEntry } from "@/types";

function LogForm() {
  const { uid } = useUserData();
  const { attempt } = useToast();
  const [text, setText] = useState("");
  const [pickingTier, setPickingTier] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const empty = text.trim() === "";

  const save = (tier?: CheatTier) => {
    if (empty) return;
    attempt(addLog(uid, text.trim(), tier), "Couldn't save that entry. Try again.");
    setText("");
    setPickingTier(false);
    field.current?.focus();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // isComposing: Enter is also how some keyboards confirm a character.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    save();
  };

  return (
    <form onSubmit={handleSubmit}>
      <textarea
        ref={field}
        aria-label="New entry"
        placeholder="What did you get done?"
        rows={2}
        maxLength={1000}
        className="w-full resize-none"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="submit" disabled={empty} className="btn-primary">
          Add entry
        </button>
        <button
          type="button"
          disabled={empty}
          aria-expanded={pickingTier}
          onClick={() => setPickingTier(!pickingTier)}
          className="btn text-cheat-ink"
        >
          Log as a cheat
        </button>
        <p className="ml-auto hidden text-sm text-muted sm:block">Shift+Enter for a new line</p>
      </div>
      {pickingTier && !empty && (
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="How bad was it?">
          {CHEAT_TIERS.map((tier) => (
            <button key={tier} type="button" onClick={() => save(tier)} className="btn">
              {tier}. {CHEAT_TIER_LABELS[tier]}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

function LogRow({ log }: { log: LogEntry }) {
  const { uid } = useUserData();
  const { notify, attempt } = useToast();

  const handleDelete = (event: MouseEvent) => {
    if (isRepeatClick(event)) return;
    attempt(deleteLog(uid, log), "Couldn't delete that entry. Try again.");
    notify(`Deleted from the log: ${shorten(log.text)}`, {
      undo: () => restoreLog(uid, log),
      focusUndo: isKeyboardClick(event),
    });
  };

  return (
    <li className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="whitespace-pre-wrap break-words">{log.text}</p>
        <p className="text-sm text-muted">
          {formatTime(log.timestamp)}
          {log.taskId && " · finished task"}
          {log.tier > 0 && (
            <span className="ml-2 rounded bg-cheat-soft px-1.5 py-0.5 font-medium text-cheat-ink">
              Tier {log.tier} cheat
            </span>
          )}
        </p>
      </div>
      {log.editable && (
        <button
          type="button"
          onClick={handleDelete}
          className="btn-icon"
          aria-label={`Delete entry: ${shorten(log.text, 80)}`}
          title="Delete"
        >
          <Trash2 size={16} aria-hidden />
        </button>
      )}
    </li>
  );
}

export default function LogPanel() {
  const { logs, today } = useUserData();
  // A past day being looked at; undefined follows today, also past midnight.
  const [pastDay, setPastDay] = useState<string>();
  const day = pastDay ?? today;
  const shown = logsOn(logs, day);

  // Steps between days that have logs. Logs are newest first.
  const earlier = logs.find((log) => log.day < day)?.day;
  const later = logs.filter((log) => log.day > day && log.day < today).at(-1)?.day;

  const heading =
    day === today ? "Today's log" : day === addDays(today, -1) ? "Yesterday's log" : `Log for ${formatDay(day)}`;

  return (
    <section className="card" aria-labelledby="log-heading" tabIndex={-1}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="log-heading" className="text-lg font-semibold" aria-live="polite">
          {heading}
        </h2>
        <div className="-my-1 flex">
          <button
            type="button"
            onClick={() => setPastDay(earlier)}
            disabled={!earlier}
            className="btn-icon"
            aria-label="Earlier day"
            title="Earlier day"
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setPastDay(later)}
            disabled={day === today}
            className="btn-icon"
            aria-label="Later day"
            title="Later day"
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>
      {/* Hidden, not removed, so a half-written entry is still there on return. */}
      <div hidden={day !== today}>
        <LogForm />
      </div>
      {shown.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {shown.map((log) => (
            <LogRow key={`${log.source}/${log.key}`} log={log} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">
          {day === today
            ? "Nothing logged yet today. Finished tasks show up here too."
            : "Nothing logged on this day."}
        </p>
      )}
    </section>
  );
}
