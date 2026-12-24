import { useUserData } from "@/data/context";
import { formatDay, fromDateKey } from "@/utils/date";
import { dailyStats, type DayStat } from "@/utils/stats";
import { plural } from "@/utils/text";

const WEEKS = 18;
/** Fewest entries for each shade; the last covers everything above. */
const SHADES: [min: number, className: string][] = [
  [6, "bg-heat-4"],
  [4, "bg-heat-3"],
  [2, "bg-heat-2"],
  [1, "bg-heat-1"],
  [0, "bg-line/60"],
];

const shade = (entries: number) => SHADES.find(([min]) => entries >= min)![1];

function describe({ day, clean, cheats }: DayStat): string {
  const slips = cheats > 0 ? `, ${plural(cheats, "cheat")}` : "";
  return `${formatDay(day)}: ${plural(clean, "entry", "entries")}${slips}`;
}

/** A commit-graph view of the last few months: one column per week. */
export default function Heatmap() {
  const { logs, today } = useUserData();
  // Columns start on Sunday, so the last one stops at today.
  const count = (WEEKS - 1) * 7 + fromDateKey(today).getDay() + 1;
  const stats = dailyStats(logs, count, today);
  const active = stats.filter((stat) => stat.clean > 0).length;
  const slipped = stats.filter((stat) => stat.cheats > 0).length;

  return (
    <figure>
      <figcaption className="text-sm text-muted">
        Last {WEEKS} weeks: entries on {plural(active, "day")}
      </figcaption>
      <div
        role="img"
        aria-label={`Entries per day over the last ${WEEKS} weeks. ${active} of ${count} days have entries, ${slipped} have cheats.`}
        className="mt-3 grid grid-flow-col grid-rows-7 gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
      >
        {stats.map((stat) => (
          <div
            key={stat.day}
            title={describe(stat)}
            className={`relative aspect-square rounded-[3px] ${shade(stat.clean)}`}
          >
            {stat.cheats > 0 && (
              <span className="absolute right-0 top-0 size-[45%] rounded-bl-[3px] rounded-tr-[3px] bg-cheat ring-1 ring-surface" />
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1">
          Fewer
          {[...SHADES].reverse().map(([min, className]) => (
            <span key={min} className={`size-3 rounded-[3px] ${className}`} />
          ))}
          More
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] bg-cheat" /> Day with a cheat
        </span>
      </div>
    </figure>
  );
}
