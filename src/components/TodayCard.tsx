import { useUserData } from "@/data/context";
import { formatMinutes } from "@/utils/date";
import { cleanPoints, countCheats, countClean, logsOn } from "@/utils/logs";
import { focusMinutes, streaks } from "@/utils/stats";
import { CHEAT_TIERS } from "@/types";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

export default function TodayCard() {
  const { logs, sessions, settings, today } = useUserData();
  const todays = logsOn(logs, today);
  const entries = countClean(todays);
  const cheats = countCheats(todays);
  const cheatSummary = CHEAT_TIERS.filter((tier) => cheats[tier] > 0)
    .map((tier) => `${cheats[tier]} × tier ${tier}`)
    .join(", ");
  const { current, longest } = streaks(logs, today);
  const goalMet = entries >= settings.dailyGoal;

  const rows = [
    ["Streak", days(current)],
    ["Longest streak", days(longest)],
    ["Clean points", cleanPoints(todays)],
    ["Focus time", formatMinutes(focusMinutes(sessions, 1, today))],
    ["Cheats", cheatSummary || "None"],
  ];

  return (
    <section className="card" aria-labelledby="today-heading">
      <h2 id="today-heading" className="font-semibold">
        Today
      </h2>
      <p className="mt-2 text-sm">
        {goalMet ? "Goal met: " : ""}
        {entries} of {settings.dailyGoal} entries
      </p>
      <div
        role="progressbar"
        aria-label="Daily goal"
        aria-valuemin={0}
        aria-valuemax={settings.dailyGoal}
        aria-valuenow={Math.min(entries, settings.dailyGoal)}
        className="mt-2 h-2 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width]"
          style={{ width: `${Math.min(100, (entries / settings.dailyGoal) * 100)}%` }}
        />
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
