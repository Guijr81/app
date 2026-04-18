import PriceChart from "./PriceChart";

// Time period buttons configuration
const TIME_PERIODS = [
  { id: "5Y", label: "5 anos" },
  { id: "1Y", label: "1 ano" },
  { id: "6M", label: "6 meses" },
  { id: "1M", label: "1 mês" },
  { id: "1W", label: "1 semana" },
  { id: "live", label: "Ao vivo" },
];

// Format price helper
const formatPrice = (value) => {
  if (!value) return "0.00";
  if (value >= 1000) {
    return value.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
};

// Quote stats component
const QuoteStats = ({ quote }) => (
  <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-[#1E293B]">
    <div>
      <p className="text-xs text-[#94A3B8]">Abertura</p>
      <p className="font-mono text-sm text-[#F8FAFC]">
        {formatPrice(quote.open)}
      </p>
    </div>
    <div>
      <p className="text-xs text-[#94A3B8]">Máxima</p>
      <p className="font-mono text-sm text-[#10B981]">
        {formatPrice(quote.high)}
      </p>
    </div>
    <div>
      <p className="text-xs text-[#94A3B8]">Mínima</p>
      <p className="font-mono text-sm text-[#F43F5E]">
        {formatPrice(quote.low)}
      </p>
    </div>
    <div>
      <p className="text-xs text-[#94A3B8]">Fech. Anterior</p>
      <p className="font-mono text-sm text-[#F8FAFC]">
        {formatPrice(quote.previousClose)}
      </p>
    </div>
  </div>
);

// Time period buttons component
const TimePeriodButtons = ({ timePeriod, onPeriodChange, isLive }) => (
  <div className="flex gap-2 mb-4">
    {TIME_PERIODS.map((period) => (
      <button
        key={period.id}
        onClick={() => onPeriodChange(period.id)}
        className={`text-xs font-mono px-3 py-1 border transition-all ${
          timePeriod === period.id
            ? "bg-[#023E8A] text-white border-[#48CAE4]"
            : "border-[#1E293B] text-[#94A3B8] hover:bg-[#023E8A] hover:text-white"
        }`}
        data-testid={`chart-timeframe-${period.id.toLowerCase()}`}
      >
        {period.label}
      </button>
    ))}
    {isLive && (
      <span className="flex items-center gap-1 text-xs text-[#10B981] ml-2">
        <span className="w-2 h-2 bg-[#10B981] rounded-full animate-pulse"></span>
        AO VIVO
      </span>
    )}
  </div>
);

const ChartContainer = ({
  selectedAsset,
  quote,
  candles,
  loading,
  timePeriod,
  onPeriodChange,
  isLive,
}) => {
  if (!selectedAsset || !quote) {
    return (
      <div className="col-span-1 md:col-span-6 h-full flex items-center justify-center border border-[#1E293B] bg-[#0A172A]/50 p-4">
        <span className="text-[#94A3B8]">Selecione um ativo para visualizar</span>
      </div>
    );
  }

  const displaySymbol = selectedAsset.symbol
    .replace("OANDA:", "")
    .replace("BINANCE:", "");

  const changeClass = quote.change >= 0 ? "text-[#10B981]" : "text-[#F43F5E]";
  const changePrefix = quote.change >= 0 ? "+" : "";

  return (
    <div className="col-span-1 md:col-span-6 h-full flex flex-col border border-[#1E293B] bg-[#0A172A]/50 p-4 relative">
      {/* Asset Header */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC] font-['Chivo']">
            {displaySymbol}
          </h2>
          <p className="text-sm text-[#94A3B8]">{selectedAsset.name}</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-mono font-bold text-[#F8FAFC] tracking-tighter">
            {formatPrice(quote.price)}
          </p>
          <p className={`text-sm font-mono ${changeClass}`}>
            {changePrefix}
            {quote.change?.toFixed(2)} ({quote.changePercent?.toFixed(2)}%)
          </p>
        </div>
      </div>

      {/* Time Period Buttons */}
      <TimePeriodButtons
        timePeriod={timePeriod}
        onPeriodChange={onPeriodChange}
        isLive={isLive}
      />

      {/* Chart */}
      <div className="flex-1 min-h-[300px]">
        <PriceChart candles={candles} loading={loading} />
      </div>

      {/* Quote Stats */}
      <QuoteStats quote={quote} />
    </div>
  );
};

export default ChartContainer;
