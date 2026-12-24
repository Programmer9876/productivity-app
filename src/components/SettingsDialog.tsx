import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveSettings } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { normalizeSettings, SETTING_LIMITS } from "@/utils/settings";
import type { Settings } from "@/types";

const NUMBER_FIELDS: [name: keyof typeof SETTING_LIMITS, label: string][] = [
  ["dailyGoal", "Entries to aim for each day"],
  ["focusMin", "Focus round (minutes)"],
  ["shortBreakMin", "Short break (minutes)"],
  ["longBreakMin", "Long break (minutes)"],
  ["longBreakEvery", "Focus rounds before a long break"],
];

function downloadJson(data: unknown, filename: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { uid, settings, today, raw } = useUserData();
  const { attempt } = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  // Numbers stay as typed until saving, so a field can be cleared and retyped.
  const [draft, setDraft] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(
      Object.entries(settings).map(([name, value]) => [
        name,
        typeof value === "boolean" ? value : String(value),
      ]),
    ),
  );
  const set = (name: string, value: string | boolean) => setDraft({ ...draft, [name]: value });

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const numbers = NUMBER_FIELDS.map(([name]) => [name, Number(draft[name])]);
    const changed = { ...draft, ...Object.fromEntries(numbers) } as Partial<Settings>;
    attempt(saveSettings(uid, normalizeSettings(changed)), "Couldn't save settings. Try again.");
    dialog.current?.close();
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="settings-heading"
      className="card w-[calc(100%-2rem)] max-w-md text-ink backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit}>
        <h2 id="settings-heading" className="text-lg font-semibold">
          Settings
        </h2>
        <div className="mt-4 space-y-3">
          {NUMBER_FIELDS.map(([name, label]) => (
            <label key={name} className="flex items-center justify-between gap-4 text-sm">
              {label}
              <input
                type="number"
                required
                min={SETTING_LIMITS[name][0]}
                max={SETTING_LIMITS[name][1]}
                className="w-24"
                value={String(draft[name])}
                onChange={(event) => set(name, event.target.value)}
              />
            </label>
          ))}
          <label className="flex items-center justify-between gap-4 text-sm">
            Warn me if the plan runs past
            <input
              type="time"
              required
              value={String(draft.dayEnd)}
              onChange={(event) => set("dayEnd", event.target.value)}
            />
          </label>
          <label className="flex min-h-10 items-center justify-between gap-4 text-sm">
            Play a sound when time is up
            <input
              type="checkbox"
              className="size-5 accent-accent"
              checked={draft.sound === true}
              onChange={(event) => set("sound", event.target.checked)}
            />
          </label>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => downloadJson(raw, `commitlite-${today}.json`)}
            className="btn mr-auto"
          >
            Download my data
          </button>
          <button type="button" onClick={() => dialog.current?.close()} className="btn">
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
