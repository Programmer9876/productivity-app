import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDay } from "@/utils/date";
import type { DayStat } from "@/utils/stats";

const TICK = { fill: "rgb(var(--muted))", fontSize: 12 };
const SURFACE = "rgb(var(--surface))";

/** Loaded on demand: the chart library is bigger than the rest of the app. */
export default function DailyChart({ stats }: { stats: DayStat[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={stats} margin={{ top: 8, right: 0, bottom: 0, left: -24 }} maxBarSize={28}>
        <CartesianGrid vertical={false} stroke="rgb(var(--line))" />
        <XAxis dataKey="day" tickFormatter={formatDay} tick={TICK} tickLine={false} axisLine={false} minTickGap={16} />
        <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={48} />
        <Tooltip
          labelFormatter={(day: string) => formatDay(day)}
          cursor={{ fill: "rgb(var(--line) / 0.5)" }}
          contentStyle={{ background: SURFACE, border: "1px solid rgb(var(--line))", borderRadius: 8 }}
          itemStyle={{ color: "rgb(var(--ink))" }}
        />
        {/* The surface-coloured stroke keeps a gap between stacked segments. */}
        <Bar dataKey="clean" name="Entries" stackId="day" fill="rgb(var(--accent))" stroke={SURFACE} isAnimationActive={false} />
        <Bar dataKey="cheats" name="Cheats" stackId="day" fill="rgb(var(--cheat))" stroke={SURFACE} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
