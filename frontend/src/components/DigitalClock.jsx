import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

// Month abbreviations in Portuguese for a more compact display
const MONTHS_PT = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];

const pad = (n) => String(n).padStart(2, "0");

const formatTime = (d) =>
  `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const formatDate = (d) =>
  `${pad(d.getDate())} ${MONTHS_PT[d.getMonth()]} ${d.getFullYear()}`;

export const DigitalClock = () => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      data-testid="digital-clock"
      className="flex items-center gap-3 px-4 py-2 border border-[#1E293B] bg-[#0A172A]/70 backdrop-blur-sm"
    >
      <Clock className="w-5 h-5 text-[#48CAE4]" />
      <div className="flex flex-col leading-tight">
        <span
          data-testid="digital-clock-time"
          className="font-mono text-xl tracking-wider"
          style={{
            color: "#A3FF12",
            textShadow:
              "0 0 6px rgba(163,255,18,0.85), 0 0 14px rgba(163,255,18,0.55), 0 0 26px rgba(163,255,18,0.35)",
          }}
        >
          {formatTime(now)}
        </span>
        <span
          data-testid="digital-clock-date"
          className="font-mono text-[0.8rem] tracking-[0.18em] uppercase"
          style={{
            color: "#38E5FF",
            textShadow:
              "0 0 5px rgba(56,229,255,0.85), 0 0 12px rgba(56,229,255,0.5)",
          }}
        >
          {formatDate(now)}
        </span>
      </div>
    </div>
  );
};

export default DigitalClock;
