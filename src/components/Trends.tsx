import { lazy, Suspense, useMemo, useState } from "react";
import Heatmap from "@/components/Heatmap";
import { useUserData } from "@/data/context";
import { formatDay, formatMinutes } from "@/utils/date";
import { averages, dailyStats, focusMinutes } from "@/utils/stats";

const DailyChart = lazy(() => import("@/components/DailyChart"));

const RANGES = [7, 30];

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-sm text-muted">{note}</dd>}
    </div>
  );
}

export default function Trends() {
  const { logs, sessions, calibration, today } = useUserData();
  const [range, setRange] = useState(RANGES[0]);

  const stats = useMemo(() => dailyStats(logs, range, today), [logs, range, today]);
  const average = useMemo(() => averages(logs, today), [logs, today]);
  const lastDays = average.days === 1 ? "today" : `last ${average.days} days`;

  if (logs.length === 0) {
    return (
      <section className="card" aria-labelledby="trends-heading">
        <h2 id="trends-heading" className="text-lg font-semibold">
          Trends
        </h2>
        <p className="mt-2 text-sm text-muted">
          Your history and averages appear here after your first entry.
        </p>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="trends-heading">
      <h2 id="trends-heading" className="text-lg font-semibold">
        Trends
      </h2>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Entries per day" value={average.entriesPerDay.toFixed(1)} note={lastDays} />
        <Stat
          label="Clean days"
          value={`${average.cleanDays} of ${average.activeDays}`}
          note="logged days without a cheat"
        />
        <Stat label="Focus time" value={formatMinutes(focusMinutes(sessions, 7, today))} note="last 7 days" />
        <Stat
          label="Your estimates"
          value={calibration ? `${calibration.factor.toFixed(1)}×` : "–"}
          note={
            calibration
              ? `actual vs estimated, ${calibration.count} tasks`
              : "finish 3 tasks you estimated"
          }
        />
        <Stat
          label="Best day"
          value={average.bestWeekday ?? "–"}
          note={average.bestWeekday ? "most entries on average" : "needs 2 weeks of history"}
        />
      </dl>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <Heatmap />
        <figure>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <figcaption className="flex items-center gap-4 text-sm text-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] bg-accent" /> Entries
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] bg-cheat" /> Cheats
              </span>
            </figcaption>
            <div className="flex gap-2" role="group" aria-label="Chart range">
              {RANGES.map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={range === days}
                  onClick={() => setRange(days)}
                  className="btn aria-pressed:border-accent aria-pressed:bg-accent-soft"
                >
                  {days} days
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 h-52" aria-hidden="true">
            <Suspense fallback={<p className="text-sm text-muted">Loading chart…</p>}>
              <DailyChart stats={stats} />
            </Suspense>
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer py-1 text-muted">Show as a table</summary>
            <table className="mt-1 w-full text-left tabular-nums">
              <thead className="text-muted">
                <tr>
                  <th className="py-1 font-medium">Day</th>
                  <th className="py-1 font-medium">Entries</th>
                  <th className="py-1 font-medium">Cheats</th>
                </tr>
              </thead>
              <tbody>
                {[...stats].reverse().map(({ day, clean, cheats }) => (
                  <tr key={day} className="border-t border-line">
                    <td className="py-1">{formatDay(day)}</td>
                    <td className="py-1">{clean}</td>
                    <td className="py-1">{cheats}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </figure>
      </div>
    </section>
  );
}
