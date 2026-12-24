import { useRef, useState, type FormEvent } from "react";
import { addTask } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { formatMinutes } from "@/utils/date";
import { plural } from "@/utils/text";
import { MAX_ESTIMATE_MIN, parseTaskInput, suggestEstimate, type Suggestion } from "@/utils/estimate";

const QUICK_PICKS = [15, 30, 45, 60, 90];

function explain({ basis, count }: Suggestion, tag?: string): string {
  if (basis === "guess") return "a starting guess; it learns from how long tasks take you";
  const tasks = plural(count, "task");
  return basis === "tag" ? `based on ${tasks} tagged #${tag}` : `based on ${tasks} like this`;
}

export default function TaskForm() {
  const { uid, tasks, tracked } = useUserData();
  const { attempt } = useToast();
  const [input, setInput] = useState("");
  const [picked, setPicked] = useState<number>();
  const field = useRef<HTMLInputElement>(null);

  const { title, tag, estimateMin: typed } = parseTaskInput(input);
  const suggestion = title ? suggestEstimate(title, tag, tasks, tracked) : undefined;
  const chosen = typed ?? picked;
  const estimateMin = chosen ?? suggestion?.minutes ?? 30;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title) return;
    attempt(
      addTask(uid, {
        title,
        tag,
        estimateMin,
        estimateSource: chosen === undefined ? "suggested" : "user",
        bucket: "today",
      }),
      "Couldn't save that task. Try again.",
    );
    setInput("");
    setPicked(undefined);
    field.current?.focus();
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex gap-2">
        <input
          ref={field}
          aria-label="New task"
          placeholder="Write essay 45m #school"
          className="min-w-0 flex-1"
          maxLength={200}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <button type="submit" disabled={!title} className="btn-primary">
          Add task
        </button>
      </div>

      {suggestion && (
        <div className="mt-3 space-y-2 text-sm">
          <p aria-live="polite" className="break-words">
            <strong>{formatMinutes(estimateMin)}</strong>
            {title !== input.trim() && ` for “${title}”${tag ? ` #${tag}` : ""}`}{" "}
            <span className="text-muted">
              {chosen === undefined
                ? `– ${explain(suggestion, tag)}`
                : `– your estimate. Suggested: ${formatMinutes(suggestion.minutes)}, ${explain(suggestion, tag)}`}
            </span>
          </p>
          {typed === undefined && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Estimate">
              {QUICK_PICKS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={picked === minutes}
                  onClick={() => setPicked(picked === minutes ? undefined : minutes)}
                  className="btn aria-pressed:border-accent aria-pressed:bg-accent-soft"
                >
                  {formatMinutes(minutes)}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={MAX_ESTIMATE_MIN}
                aria-label="Estimate in minutes"
                placeholder="min"
                className="w-24"
                value={picked ?? ""}
                onChange={(event) => {
                  const minutes = Math.round(event.target.valueAsNumber);
                  setPicked(minutes > 0 ? Math.min(MAX_ESTIMATE_MIN, minutes) : undefined);
                }}
              />
            </div>
          )}
        </div>
      )}
    </form>
  );
}
