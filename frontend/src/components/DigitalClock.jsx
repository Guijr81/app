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
      <Clock className="w-4 h-4 text-[#48CAE4]" />
      <div className="flex flex-col leading-tight">
        <span
          data-testid="digital-clock-time"
          className="font-mono text-[#F8FAFC] text-base tracking-wider"
        >
          {formatTime(now)}
        </span>
        <span
          data-testid="digital-clock-date"
          className="font-mono text-[0.65rem] tracking-[0.15em] text-[#48CAE4] uppercase"
        >
          {formatDate(now)}
        </span>
      </div>
    </div>
  );
};

export default DigitalClock;
