import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Trash2 } from "lucide-react";
import { addLog, deleteLog, restoreLog } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { formatTime } from "@/utils/date";
import { logsOn } from "@/utils/logs";
import { CHEAT_TIER_LABELS, CHEAT_TIERS, type CheatTier, type LogEntry } from "@/types";

function LogForm() {
  const { uid } = useUserData();
  const { attempt } = useToast();
  const [text, setText] = useState("");
  const [pickingTier, setPickingTier] = useState(false);
  const empty = text.trim() === "";

  const save = (tier?: CheatTier) => {
    if (empty) return;
    attempt(addLog(uid, text.trim(), tier), "Couldn't save that entry. Try again.");
    setText("");
    setPickingTier(false);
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
        aria-label="New entry"
        placeholder="What did you get done?"
        rows={2}
        maxLength={1000}
        className="w-full resize-none"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="mt-2 flex flex-wrap gap-2">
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

  const handleDelete = () => {
    attempt(deleteLog(uid, log), "Couldn't delete that entry. Try again.");
    notify("Entry deleted.", () => restoreLog(uid, log));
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
          aria-label={`Delete ${log.text}`}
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
  const todays = logsOn(logs, today);

  return (
    <section className="card" aria-labelledby="log-heading">
      <h2 id="log-heading" className="mb-3 text-lg font-semibold">
        Today's log
      </h2>
      <LogForm />
      {todays.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {todays.map((log) => (
            <LogRow key={`${log.source}/${log.key}`} log={log} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Nothing logged yet today. Finished tasks show up here too.
        </p>
      )}
    </section>
  );
}
