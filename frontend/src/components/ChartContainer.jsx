import { PriceChart, LiveChart } from "./PriceChart";

// Time period buttons configuration
const TIME_PERIODS = [
  { id: "5Y", label: "5 anos" },
  { id: "1Y", label: "1 ano" },
  { id: "6M", label: "6 meses" },
  { id: "1M", label: "1 mês" },
  { id: "1W", label: "1 semana" },
  { id: "live", label: "Ao vivo" },
];

// USD to BRL exchange rate
const USD_TO_BRL = 5.05;

// Format price helper with dual currency for crypto
const formatPrice = (value, isCrypto = false) => {
  if (!value) return { main: "0.00", secondary: null };
  
  const formattedUsd = value >= 1000
    ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  
  if (isCrypto) {
    const brlValue = value * USD_TO_BRL;
    const formattedBrl = brlValue.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return { main: `$ ${formattedUsd}`, secondary: formattedBrl };
  }
  
  return { main: formattedUsd, secondary: null };
};

// Quote stats component
const QuoteStats = ({ quote, isCrypto }) => {
  const openPrice = formatPrice(quote.open, isCrypto);
  const highPrice = formatPrice(quote.high, isCrypto);
  const lowPrice = formatPrice(quote.low, isCrypto);
  const prevPrice = formatPrice(quote.previousClose, isCrypto);

  return (
    <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-[#1E293B]">
      <div>
        <p className="text-xs text-[#94A3B8]">Abertura</p>
        <p className="font-mono text-sm text-[#F8FAFC]">{openPrice.main}</p>
        {openPrice.secondary && (
          <p className="font-mono text-xs text-[#64748B]">{openPrice.secondary}</p>
        )}
      </div>
      <div>
        <p className="text-xs text-[#94A3B8]">Máxima</p>
        <p className="font-mono text-sm text-[#10B981]">{highPrice.main}</p>
        {highPrice.secondary && (
          <p className="font-mono text-xs text-[#64748B]">{highPrice.secondary}</p>
        )}
      </div>
      <div>
        <p className="text-xs text-[#94A3B8]">Mínima</p>
        <p className="font-mono text-sm text-[#F43F5E]">{lowPrice.main}</p>
        {lowPrice.secondary && (
          <p className="font-mono text-xs text-[#64748B]">{lowPrice.secondary}</p>
        )}
      </div>
      <div>
        <p className="text-xs text-[#94A3B8]">Fech. Anterior</p>
        <p className="font-mono text-sm text-[#F8FAFC]">{prevPrice.main}</p>
        {prevPrice.secondary && (
          <p className="font-mono text-xs text-[#64748B]">{prevPrice.secondary}</p>
        )}
      </div>
    </div>
  );
};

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
  liveData,
  currentPrice,
  selectedCategory,
}) => {
  if (!selectedAsset || !quote) {
    return (
      <div className="col-span-1 md:col-span-7 h-full flex items-center justify-center border border-[#1E293B] bg-[#0A172A]/50 p-4">
        <span className="text-[#94A3B8]">Selecione um ativo para visualizar</span>
      </div>
    );
  }

  const displaySymbol = selectedAsset.symbol
    .replace("OANDA:", "")
    .replace("BINANCE:", "");

  const isCrypto = selectedCategory === "crypto";
  const priceData = formatPrice(isLive ? currentPrice : quote.price, isCrypto);
  const changeClass = quote.change >= 0 ? "text-[#10B981]" : "text-[#F43F5E]";
  const changePrefix = quote.change >= 0 ? "+" : "";

  return (
    <div className="col-span-1 md:col-span-7 h-full flex flex-col border border-[#1E293B] bg-[#0A172A]/50 p-4 relative">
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
            {priceData.main}
          </p>
          {priceData.secondary && (
            <p className="text-sm font-mono text-[#64748B]">
              {priceData.secondary}
            </p>
          )}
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

      {/* Chart - Switch between Live and Standard */}
      <div className="flex-1 min-h-[300px]">
        {isLive ? (
          <LiveChart liveData={liveData} currentPrice={currentPrice} />
        ) : (
          <PriceChart candles={candles} loading={loading} />
        )}
      </div>

      {/* Quote Stats */}
      {!isLive && <QuoteStats quote={quote} isCrypto={isCrypto} />}
    </div>
  );
};

export default ChartContainer;
