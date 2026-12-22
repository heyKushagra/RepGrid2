import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { money } from "./model";
export function Logo() {
  return (
    <span className="brand">
      <svg
        width="42"
        height="34"
        viewBox="0 0 42 34"
        fill="currentColor"
        aria-hidden
      >
        <g transform="translate(8) skewX(-16)">
          <rect x="-3" y="13" width="41" height="8" rx="1" />
          {[1, 8, 21, 28].map((x, i) => (
            <rect
              key={i}
              x={x}
              y={i === 0 || i === 3 ? 7 : 2}
              width="6"
              height={i === 0 || i === 3 ? 20 : 30}
              rx="1"
            />
          ))}
        </g>
      </svg>
      Repbook
    </span>
  );
}
export function Art({ i }: { i: number }) {
  return (
    <svg
      className="art"
      viewBox="0 0 104 82"
      fill="#fffef9"
      stroke="#1b1c18"
      strokeWidth="2.1"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden
    >
      <defs>
        <pattern
          id={"h" + i}
          width="3.5"
          height="3.5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0v4" strokeWidth="1.5" />
        </pattern>
      </defs>
      <path d="M12 73l73-5-8 5-56 3z" fill={`url(#h${i})`} stroke="none" />
      {i === 0 ? (
        <g transform="rotate(-29 51 41)">
          <path d="M8 35h87v12H8z" fill="#1b1c18" />
          <path d="M34 36h36v10H34z" fill="#d1fa54" />
          <path
            d="M34 43h36M42 36l-3 5m8-5-3 5m8-5-3 5m8-5-3 5m8-5-3 5"
            strokeWidth="1.3"
          />
          {[0, 1].map((j) => (
            <g key={j} transform={j ? "translate(102 0) scale(-1 1)" : ""}>
              <rect x="23" y="15" width="15" height="52" rx="5" />
              <rect
                x="23"
                y="15"
                width="10"
                height="52"
                rx="4"
                fill="url(#h0)"
              />
              <rect x="13" y="21" width="13" height="40" rx="4" />
              <rect x="13" y="21" width="9" height="40" rx="4" fill="#20201d" />
              <path d="M16 26v15" stroke="white" strokeWidth="1.3" />
              <rect x="6" y="33" width="9" height="16" rx="3" />
              <path d="M10 36v10M29 21v40" strokeWidth="1.4" />
            </g>
          ))}
        </g>
      ) : i === 1 ? (
        <g transform="rotate(14 54 41)">
          <path d="M50 13v9h9v-9M29 27l-4-6 7-5 5 6m34 1 4-6 7 5-5 6" />
          <rect x="46" y="5" width="17" height="9" rx="2" fill="url(#h1)" />
          <circle cx="51" cy="46" r="27" fill="url(#h1)" />
          <circle cx="55" cy="45" r="27" />
          <circle cx="55" cy="45" r="22" />
          <path d="M55 45V24a21 21 0 0 1 20 26z" fill="#d0fa50" stroke="none" />
          {Array.from({ length: 12 }, (_, k) => (
            <path key={k} d="M55 26v2" transform={`rotate(${30 * k} 55 45)`} />
          ))}
          <path d="M52 50l13-20" strokeWidth="3" />
          <circle cx="55" cy="45" r="3" />
          <path d="M16 39h7m-12 7h10m-4 7h5" />
        </g>
      ) : i === 2 ? (
        <g transform="rotate(-9 50 40)">
          <path d="M22 18h55l5 47-60 2z" fill="url(#h2)" />
          <rect x="26" y="15" width="56" height="49" rx="4" />
          <path d="M26 30V19q0-4 4-4h48q4 0 4 4v11z" fill="url(#h2)" />
          {[37, 54, 71].map((x) => (
            <rect key={x} x={x - 2} y="10" width="5" height="12" rx="2" />
          ))}
          {[35, 45, 55, 65].map((x) => (
            <path
              key={x}
              d={`M${x} 37h4v4h-4z m0 9h4v4h-4z m0 9h4v2h-4z`}
              fill="#24241e"
              strokeWidth=".8"
            />
          ))}
          <circle cx="72" cy="56" r="15" fill="#d3fa55" />
          <path d="M67 51l10 10m0-10L67 61" strokeWidth="3" />
        </g>
      ) : (
        <g transform="rotate(13 51 39)">
          <path d="M29 24h44l-6 45q-17 6-32 0z" />
          <path d="M29 24h10l4 47-8-2z" fill="url(#h3)" />
          <path d="M30 24l3-11h37l4 11zm9-11V7h14l9 6" />
          <rect x="27" y="21" width="48" height="8" rx="2" fill="url(#h3)" />
          <path d="M37 15l-1 4m5-4-1 4m5-4-1 4M65 34l-3 29" strokeWidth="1.3" />
          <path
            d="M54 35L43 52h8l-2 12 12-19h-8z"
            fill="#d2fc52"
            strokeWidth="1.6"
          />
          <path d="M79 9v13m-6-6h12M18 34v9m-4-5h8" />
        </g>
      )}
    </svg>
  );
}
export function Chart({
  data,
}: {
  data: { month: string; total: number; fill: string }[];
}) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={1}>
        <BarChart data={data} margin={{ top: 9, left: 0, right: 1, bottom: 0 }}>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 4"
            stroke="#d9dad1"
          />
          <XAxis
            dataKey="month"
            axisLine={{ stroke: "#cdcec6" }}
            tickLine={false}
            tickMargin={10}
          />
          <YAxis
            width={46}
            axisLine={false}
            tickLine={false}
            tickFormatter={(n) =>
              n >= 100000
                ? `${+(n / 100000).toFixed(2)}L`
                : n >= 1000
                  ? `${n / 1000}k`
                  : n
            }
          />
          <Tooltip
            cursor={false}
            formatter={(n) => [money(Number(n)), "Revenue"]}
          />
          <Bar
            dataKey="total"
            radius={[2, 2, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function WhatsApp() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M3 21l1.3-4.6a9.4 9.4 0 1 1 3.4 3.5z" />
      <path
        fill="currentColor"
        stroke="none"
        d="M8.2 6.8c.8-.4 1.3 0 1.6.6l1 2.1c.2.6-.4 1-1 1.7.7 1.5 2 2.5 3.5 3.1l1.1-1.3q.3-.4.9-.1l2.2 1q.5.2.3 1.1c-.3 2-2.6 2.7-4.8 1.7-3.1-1.2-5-3.5-6-6-.6-1.4-.2-3 1.2-3.9"
      />
    </svg>
  );
}
