import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Session } from "./domain";
export default function ProgressChart({ sessions }: { sessions: Session[] }) {
  const data = [...sessions]
    .sort((a, b) => a.started - b.started)
    .map((s) => ({
      date: new Date(s.started).toLocaleDateString(),
      accuracy: Math.round(
        (s.responses.filter((r) => r.correct).length / s.responses.length) *
          100,
      ),
    }));
  if (!data.length)
    return <p>Complete a mock exam to see your accuracy trend.</p>;
  return (
    <div
      role="img"
      aria-label="Mock examination accuracy over time"
      style={{ height: 220, width: "100%" }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="date" stroke="var(--muted)" />
          <YAxis domain={[0, 100]} stroke="var(--muted)" />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          />
          <Line
            type="linear"
            dataKey="accuracy"
            stroke="var(--accent)"
            strokeWidth={3}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
