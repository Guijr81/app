import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  TrendingUp,
  TrendingDown,
  Zap,
  ArrowLeft,
  Timer,
  Target,
  ShieldAlert,
  CircleDollarSign,
  BarChart3,
  Trophy,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

// ====================== CONSTANTS ======================

const USD_TO_BRL = 5.05;

const BINARY_EXPIRIES = [
  { value: 30, label: "30s" },
  { value: 60, label: "1min" },
  { value: 180, label: "3min" },
  { value: 300, label: "5min" },
  { value: 600, label: "10min" },
  { value: 900, label: "15min" },
];

// ====================== HELPERS ======================

const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

const formatUSD = (value) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

const validateQuantity = (quantity, isFractional) => {
  const qty = parseFloat(quantity);
  if (isNaN(qty) || qty <= 0) {
    return { valid: false, error: "Quantidade inválida" };
  }
  if (!isFractional && qty !== Math.floor(qty)) {
    return { valid: false, error: "Este ativo só pode ser negociado em unidades inteiras" };
  }
  return { valid: true, quantity: qty };
};

const validatePositive = (value, label) => {
  const v = parseFloat(value);
  if (isNaN(v) || v <= 0) return { valid: false, error: `${label} inválido` };
  return { valid: true, value: v };
};

const validateBetBRL = (value, balance) => {
  const v = parseFloat(value);
  if (isNaN(v) || v <= 0) {
    return { valid: false, error: "Valor da aposta inválido" };
  }
  if (v > (balance || 0)) {
    return { valid: false, error: "Saldo insuficiente" };
  }
  return { valid: true, value: v };
};

const formatBRLAmount = (v) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(v);

const formatSymbol = (symbol) =>
  symbol.replace("OANDA:", "").replace("BINANCE:", "");

// ====================== SUB-COMPONENTS ======================

const CurrentPriceDisplay = ({ price, isCrypto }) => (
  <div className="p-3 bg-[#050B14] border border-[#1E293B]">
    <p className="text-xs text-[#94A3B8]">Preço Atual</p>
    <p className="text-xl font-mono font-bold text-[#48CAE4]">
      {isCrypto ? formatUSD(price) : price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
    </p>
    {isCrypto && (
      <p className="text-sm font-mono text-[#64748B]">{formatCurrency(price * USD_TO_BRL)}</p>
    )}
  </div>
);

const TotalValueDisplay = ({ value, isCrypto }) => (
  <div className="p-3 bg-[#050B14] border border-[#1E293B]">
    <p className="text-xs text-[#94A3B8]">Valor Total</p>
    <p className="text-lg font-mono text-[#F8FAFC]">
      {isCrypto ? formatUSD(value) : formatCurrency(value)}
    </p>
    {isCrypto && (
      <p className="text-sm font-mono text-[#64748B]">{formatCurrency(value * USD_TO_BRL)}</p>
    )}
  </div>
);

const QuantityField = ({ value, onChange, isFractional, testId = "trade-quantity-input" }) => (
  <div>
    <Label className="text-[#94A3B8] text-xs">Quantidade</Label>
    <Input
      type="number"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={isFractional ? "0.00" : "Unidades"}
      step={isFractional ? "0.01" : "1"}
      className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
      data-testid={testId}
    />
    <p className="text-xs text-[#94A3B8] mt-1">
      {isFractional ? "Permite frações" : "Apenas unidades inteiras"}
    </p>
  </div>
);

const TradeButtons = ({ onBuy, onSell }) => (
  <div className="grid grid-cols-2 gap-2">
    <Button
      onClick={onBuy}
      className="bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white border border-[#10B981]/50 rounded-none font-bold uppercase py-4"
      data-testid="trade-buy-button"
    >
      <TrendingUp className="w-4 h-4 mr-2" />
      Comprar
    </Button>
    <Button
      onClick={onSell}
      className="bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white border border-[#F43F5E]/50 rounded-none font-bold uppercase py-4"
      data-testid="trade-sell-button"
    >
      <TrendingDown className="w-4 h-4 mr-2" />
      Vender
    </Button>
  </div>
);

/**
 * Big neon Day Trade button
 */
const DayTradeButton = ({ onClick }) => (
  <button
    onClick={onClick}
    data-testid="open-day-trade-button"
    className="w-full mt-2 px-4 py-5 rounded-none bg-gradient-to-r from-[#06B6D4] via-[#48CAE4] to-[#22D3EE] text-[#031424] font-extrabold uppercase tracking-[0.18em] text-xl border border-[#48CAE4]/60 shadow-[0_0_22px_rgba(72,202,228,0.55),0_0_42px_rgba(34,211,238,0.35)] hover:shadow-[0_0_28px_rgba(72,202,228,0.85),0_0_60px_rgba(34,211,238,0.55)] hover:brightness-110 transition-all duration-200 flex items-center justify-center gap-3"
  >
    <Zap className="w-6 h-6 drop-shadow-[0_0_6px_rgba(255,255,255,0.9)]" />
    Day Trade
  </button>
);

const BackButton = ({ onClick, disabled }) => (
  <Button
    onClick={onClick}
    variant="ghost"
    disabled={disabled}
    data-testid="day-trade-back-button"
    className="text-[#94A3B8] hover:text-[#48CAE4] hover:bg-transparent px-2 -ml-2 disabled:opacity-30 disabled:cursor-not-allowed"
  >
    <ArrowLeft className="w-4 h-4 mr-1" />
    Voltar
  </Button>
);

const UpDownButtons = ({ onUp, onDown, upTestId, downTestId }) => (
  <div className="grid grid-cols-2 gap-2">
    <Button
      onClick={onUp}
      data-testid={upTestId}
      className="bg-[#10B981] text-black hover:bg-[#059669] rounded-none font-bold uppercase py-4 text-base flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(16,185,129,0.35)]"
    >
      <TrendingUp className="w-5 h-5" />
      Subir
    </Button>
    <Button
      onClick={onDown}
      data-testid={downTestId}
      className="bg-[#F43F5E] text-white hover:bg-[#E11D48] rounded-none font-bold uppercase py-4 text-base flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(244,63,94,0.35)]"
    >
      <TrendingDown className="w-5 h-5" />
      Descer
    </Button>
  </div>
);

// ====================== DAY TRADE PANELS ======================

const DayTradeSelectPanel = ({ onPickBinary, onPickCfd, onBack }) => (
  <div data-testid="day-trade-select-panel" className="space-y-4">
    <div className="flex items-center justify-between">
      <BackButton onClick={onBack} />
      <span className="text-xs uppercase tracking-[0.2em] text-[#48CAE4]">Modo Day Trade</span>
    </div>

    <div className="grid grid-cols-1 gap-3">
      <button
        onClick={onPickBinary}
        data-testid="pick-binary-button"
        className="group relative p-5 border border-[#48CAE4]/40 bg-gradient-to-br from-[#0A172A] to-[#031424] hover:border-[#48CAE4] hover:shadow-[0_0_24px_rgba(72,202,228,0.45)] transition-all text-left"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#48CAE4]/15 flex items-center justify-center group-hover:bg-[#48CAE4]/30 transition-colors">
            <Timer className="w-6 h-6 text-[#48CAE4]" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-[#F8FAFC]">Opções Binárias</h4>
            <p className="text-xs text-[#94A3B8] mt-1">
              Aposta em alta ou baixa em um tempo determinado
            </p>
          </div>
        </div>
      </button>

      <button
        onClick={onPickCfd}
        data-testid="pick-cfd-button"
        className="group relative p-5 border border-[#48CAE4]/40 bg-gradient-to-br from-[#0A172A] to-[#031424] hover:border-[#48CAE4] hover:shadow-[0_0_24px_rgba(72,202,228,0.45)] transition-all text-left"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#48CAE4]/15 flex items-center justify-center group-hover:bg-[#48CAE4]/30 transition-colors">
            <BarChart3 className="w-6 h-6 text-[#48CAE4]" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-[#F8FAFC]">CFD</h4>
            <p className="text-xs text-[#94A3B8] mt-1">
              Contrato por diferença com Take Profit e Stop Loss
            </p>
          </div>
        </div>
      </button>
    </div>
  </div>
);

const BinaryPanel = ({
  symbol,
  price,
  isCrypto,
  balance,
  bet,
  onBetChange,
  expiry,
  onExpiryChange,
  onUp,
  onDown,
  onBack,
  disabled,
}) => {
  const betNum = parseFloat(bet || 0);
  const potentialProfit = betNum * 0.85;

  return (
    <div data-testid="binary-panel" className="space-y-4">
      <div className="flex items-center justify-between">
        <BackButton onClick={onBack} disabled={disabled} />
        <span className="text-xs uppercase tracking-[0.2em] text-[#48CAE4]">
          Opções Binárias · {symbol}
        </span>
      </div>

      <CurrentPriceDisplay price={price} isCrypto={isCrypto} />

      <div>
        <div className="flex items-center justify-between mb-1">
          <Label className="text-[#94A3B8] text-xs">Valor da Aposta (R$)</Label>
          <span className="text-[0.65rem] text-[#64748B]">
            Saldo: {formatBRLAmount(balance || 0)}
          </span>
        </div>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#48CAE4] font-mono text-sm pointer-events-none">
            R$
          </span>
          <Input
            type="number"
            value={bet}
            onChange={(e) => onBetChange(e.target.value)}
            placeholder="0,00"
            step="0.01"
            min="0"
            className="pl-10 bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none font-mono text-base"
            data-testid="binary-bet-input"
          />
        </div>
        {betNum > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 border border-[#10B981]/30 bg-[#10B981]/5">
              <p className="text-[#64748B]">Se ganhar</p>
              <p className="font-mono text-[#10B981] font-semibold" data-testid="binary-potential-win">
                +{formatBRLAmount(potentialProfit)}
              </p>
            </div>
            <div className="p-2 border border-[#F43F5E]/30 bg-[#F43F5E]/5">
              <p className="text-[#64748B]">Se perder</p>
              <p className="font-mono text-[#F43F5E] font-semibold" data-testid="binary-potential-loss">
                -{formatBRLAmount(betNum)}
              </p>
            </div>
          </div>
        )}
      </div>

      <div>
        <Label className="text-[#94A3B8] text-xs flex items-center gap-1 mb-2">
          <Timer className="w-3 h-3" /> Tempo de expiração
        </Label>
        <div className="grid grid-cols-3 gap-2">
          {BINARY_EXPIRIES.map((opt) => {
            const active = opt.value === expiry;
            return (
              <button
                key={opt.value}
                onClick={() => onExpiryChange(opt.value)}
                data-testid={`binary-expiry-${opt.value}`}
                className={`py-2 text-sm font-mono border transition-all ${
                  active
                    ? "bg-[#48CAE4]/20 border-[#48CAE4] text-[#48CAE4] shadow-[0_0_12px_rgba(72,202,228,0.4)]"
                    : "bg-[#050B14] border-[#1E293B] text-[#94A3B8] hover:border-[#48CAE4]/50"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <UpDownButtons
        onUp={onUp}
        onDown={onDown}
        upTestId="binary-up-button"
        downTestId="binary-down-button"
      />
    </div>
  );
};

// ====================== BINARY COUNTDOWN ======================

const formatCountdown = (sec) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const BinaryCountdown = ({
  symbol,
  direction,
  entryPrice,
  currentPrice,
  remaining,
  total,
  investment,
  isCrypto,
}) => {
  const isUp = direction === "up";
  const progress = total > 0 ? ((total - remaining) / total) * 100 : 0;
  const liveDelta = currentPrice - entryPrice;
  const winning = isUp ? liveDelta > 0 : liveDelta < 0;
  const formatPrice = (p) =>
    isCrypto
      ? p.toLocaleString("en-US", { style: "currency", currency: "USD" })
      : p.toLocaleString("pt-BR", { minimumFractionDigits: 2 });

  return (
    <div data-testid="binary-countdown" className="space-y-5">
      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-[#48CAE4]">
          Operação em andamento
        </p>
        <p className="font-mono text-sm text-[#94A3B8] mt-1">{symbol}</p>
      </div>

      <div className={`relative p-6 border-2 ${isUp ? "border-[#10B981]" : "border-[#F43F5E]"} bg-[#050B14] rounded-none flex flex-col items-center`}>
        <div
          className={`flex items-center gap-2 text-base font-bold uppercase tracking-wide ${
            isUp ? "text-[#10B981]" : "text-[#F43F5E]"
          }`}
        >
          {isUp ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
          {isUp ? "Subir" : "Descer"}
        </div>

        <p
          data-testid="binary-countdown-timer"
          className="text-6xl font-mono font-extrabold text-[#F8FAFC] my-4 tabular-nums"
          style={{ textShadow: "0 0 22px rgba(72,202,228,0.45)" }}
        >
          {formatCountdown(remaining)}
        </p>

        <div className="w-full h-1 bg-[#1E293B] overflow-hidden">
          <div
            className={`h-full transition-all duration-1000 ${
              isUp ? "bg-[#10B981]" : "bg-[#F43F5E]"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="border border-[#1E293B] bg-[#0A172A] p-3">
          <p className="text-[0.65rem] uppercase tracking-wider text-[#64748B]">
            Preço de entrada
          </p>
          <p className="font-mono text-sm text-[#F8FAFC] mt-1">{formatPrice(entryPrice)}</p>
        </div>
        <div className="border border-[#1E293B] bg-[#0A172A] p-3">
          <p className="text-[0.65rem] uppercase tracking-wider text-[#64748B]">
            Preço atual
          </p>
          <p
            className={`font-mono text-sm mt-1 ${
              winning ? "text-[#10B981]" : "text-[#F43F5E]"
            }`}
          >
            {formatPrice(currentPrice)}
          </p>
        </div>
      </div>

      <div className="text-center text-xs text-[#94A3B8]">
        Aposta:{" "}
        <span className="font-mono text-[#48CAE4]">{formatBRLAmount(investment)}</span>
      </div>
    </div>
  );
};

// ====================== BINARY RESULT ======================

const BinaryResult = ({ result, profitBRL, onContinue }) => {
  const isWin = result === "win";
  return (
    <div
      data-testid="binary-result"
      className="flex flex-col items-center justify-center text-center py-8 space-y-6"
    >
      {isWin ? (
        <Trophy
          className="w-20 h-20 text-[#10B981]"
          style={{ filter: "drop-shadow(0 0 16px rgba(16,185,129,0.7))" }}
        />
      ) : (
        <XCircle
          className="w-20 h-20 text-[#F43F5E]"
          style={{ filter: "drop-shadow(0 0 16px rgba(244,63,94,0.7))" }}
        />
      )}

      <div className="space-y-2">
        <h2
          className={`text-3xl font-extrabold uppercase tracking-wide ${
            isWin ? "text-[#10B981]" : "text-[#F43F5E]"
          }`}
        >
          {isWin ? "Você ganhou!" : "Você perdeu"}
        </h2>
        <p
          data-testid="binary-result-amount"
          className={`text-4xl font-mono font-bold ${
            isWin ? "text-[#10B981]" : "text-[#F43F5E]"
          }`}
          style={{
            textShadow: isWin
              ? "0 0 18px rgba(16,185,129,0.55)"
              : "0 0 18px rgba(244,63,94,0.55)",
          }}
        >
          {profitBRL >= 0 ? "+" : ""}
          {new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency: "BRL",
          }).format(profitBRL)}
        </p>
      </div>

      <Button
        onClick={onContinue}
        data-testid="binary-result-continue"
        className="bg-[#023E8A] hover:bg-[#00B4D8] text-white rounded-none px-8 py-3 font-bold uppercase tracking-wider"
      >
        Continuar
      </Button>
    </div>
  );
};

const CfdPanel = ({
  symbol,
  price,
  isCrypto,
  isFractional,
  amount,
  onAmountChange,
  takeProfit,
  onTakeProfitChange,
  stopLoss,
  onStopLossChange,
  onUp,
  onDown,
  onBack,
}) => (
  <div data-testid="cfd-panel" className="space-y-4">
    <div className="flex items-center justify-between">
      <BackButton onClick={onBack} />
      <span className="text-xs uppercase tracking-[0.2em] text-[#48CAE4]">CFD · {symbol}</span>
    </div>

    <CurrentPriceDisplay price={price} isCrypto={isCrypto} />

    <QuantityField
      value={amount}
      onChange={onAmountChange}
      isFractional={isFractional}
      testId="cfd-amount-input"
    />

    <div>
      <Label className="text-[#94A3B8] text-xs flex items-center gap-1 mb-1">
        <Target className="w-3 h-3 text-[#10B981]" /> Take Profit
      </Label>
      <Input
        type="number"
        value={takeProfit}
        onChange={(e) => onTakeProfitChange(e.target.value)}
        placeholder="Preço alvo"
        step="0.01"
        className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#10B981] rounded-none"
        data-testid="cfd-take-profit-input"
      />
    </div>

    <div>
      <Label className="text-[#94A3B8] text-xs flex items-center gap-1 mb-1">
        <ShieldAlert className="w-3 h-3 text-[#F43F5E]" /> Stop Loss
      </Label>
      <Input
        type="number"
        value={stopLoss}
        onChange={(e) => onStopLossChange(e.target.value)}
        placeholder="Preço de proteção"
        step="0.01"
        className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#F43F5E] rounded-none"
        data-testid="cfd-stop-loss-input"
      />
    </div>

    <UpDownButtons
      onUp={onUp}
      onDown={onDown}
      upTestId="cfd-up-button"
      downTestId="cfd-down-button"
    />
  </div>
);

// ====================== DAY TRADE OVERLAY ======================

const BinaryFlow = ({
  phase,
  symbolLabel,
  isCrypto,
  balance,
  quote,
  binaryBet,
  setBinaryBet,
  expiry,
  setExpiry,
  remaining,
  binaryTrade,
  resultData,
  onUp,
  onDown,
  onBack,
  onContinue,
}) => {
  if (phase === "running" && binaryTrade) {
    return (
      <BinaryCountdown
        symbol={symbolLabel}
        direction={binaryTrade.direction}
        entryPrice={binaryTrade.entry_price}
        currentPrice={quote.price}
        remaining={remaining}
        total={binaryTrade.expiry}
        investment={binaryTrade.investment}
        isCrypto={isCrypto}
      />
    );
  }
  if (phase === "result" && resultData) {
    return (
      <BinaryResult
        result={resultData.result}
        profitBRL={resultData.profit || 0}
        onContinue={onContinue}
      />
    );
  }
  return (
    <BinaryPanel
      symbol={symbolLabel}
      price={quote.price}
      isCrypto={isCrypto}
      balance={balance}
      bet={binaryBet}
      onBetChange={setBinaryBet}
      expiry={expiry}
      onExpiryChange={setExpiry}
      onUp={onUp}
      onDown={onDown}
      onBack={onBack}
    />
  );
};

const DayTradeOverlay = ({
  view,
  setView,
  goNormal,
  symbolLabel,
  isCrypto,
  isFractional,
  quote,
  // binary props
  balance,
  binaryBet,
  setBinaryBet,
  expiry,
  setExpiry,
  binaryPhase,
  binaryTrade,
  remaining,
  resultData,
  onBinaryStart,
  onBinaryContinue,
  // cfd props
  dtAmount,
  setDtAmount,
  takeProfit,
  setTakeProfit,
  stopLoss,
  setStopLoss,
  onCfdTrade,
}) => (
  <div
    className="relative border border-[#48CAE4]/50 bg-[#0A172A]/95 backdrop-blur-md p-4 flex-1 shadow-[0_0_24px_rgba(72,202,228,0.18)]"
    data-testid="day-trade-overlay"
  >
    {view === "select" && (
      <DayTradeSelectPanel
        onPickBinary={() => setView("binary")}
        onPickCfd={() => setView("cfd")}
        onBack={goNormal}
      />
    )}
    {view === "binary" && (
      <BinaryFlow
        phase={binaryPhase}
        symbolLabel={symbolLabel}
        isCrypto={isCrypto}
        balance={balance}
        quote={quote}
        binaryBet={binaryBet}
        setBinaryBet={setBinaryBet}
        expiry={expiry}
        setExpiry={setExpiry}
        remaining={remaining}
        binaryTrade={binaryTrade}
        resultData={resultData}
        onUp={() => onBinaryStart("up")}
        onDown={() => onBinaryStart("down")}
        onBack={() => setView("select")}
        onContinue={onBinaryContinue}
      />
    )}
    {view === "cfd" && (
      <CfdPanel
        symbol={symbolLabel}
        price={quote.price}
        isCrypto={isCrypto}
        isFractional={isFractional}
        amount={dtAmount}
        onAmountChange={setDtAmount}
        takeProfit={takeProfit}
        onTakeProfitChange={setTakeProfit}
        stopLoss={stopLoss}
        onStopLossChange={setStopLoss}
        onUp={() => onCfdTrade("up")}
        onDown={() => onCfdTrade("down")}
        onBack={() => setView("select")}
      />
    )}
  </div>
);

const NormalTradingView = ({
  symbolLabel,
  quote,
  isCrypto,
  isFractional,
  tradeQuantity,
  onQuantityChange,
  totalValue,
  onBuy,
  onSell,
  onOpenDayTrade,
}) => (
  <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4 flex-1">
    <h3 className="text-sm font-medium text-[#94A3B8] mb-4 flex items-center gap-1">
      <CircleDollarSign className="w-4 h-4 text-[#48CAE4]" />
      Negociar {symbolLabel}
    </h3>

    <div className="space-y-4">
      <CurrentPriceDisplay price={quote.price} isCrypto={isCrypto} />

      <QuantityField
        value={tradeQuantity}
        onChange={onQuantityChange}
        isFractional={isFractional}
      />

      {tradeQuantity && <TotalValueDisplay value={totalValue} isCrypto={isCrypto} />}

      <TradeButtons onBuy={onBuy} onSell={onSell} />

      <DayTradeButton onClick={onOpenDayTrade} />
    </div>
  </div>
);

// ====================== MAIN COMPONENT ======================

// (Legacy USD→BRL conversion constant removed — binaries now carry values in BRL natively.)

const TradingPanel = ({
  selectedAsset,
  quote,
  selectedCategory,
  tradeQuantity,
  onQuantityChange,
  onTrade,
  onSettleBinary,
  balance,
}) => {
  // Day-trade view state machine: "normal" | "select" | "binary" | "cfd"
  const [view, setView] = useState("normal");
  // Binary sub-phase: "form" | "running" | "result"
  const [binaryPhase, setBinaryPhase] = useState("form");
  const [dtAmount, setDtAmount] = useState(""); // CFD quantity (units)
  const [binaryBet, setBinaryBet] = useState(""); // Binary bet amount in BRL
  const [expiry, setExpiry] = useState(60);
  const [takeProfit, setTakeProfit] = useState("");
  const [stopLoss, setStopLoss] = useState("");

  // Binary trade-in-flight state
  const [binaryTrade, setBinaryTrade] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [resultData, setResultData] = useState(null); // {result, profit_usd}

  // Latest live price ref so the timer callback always reads the freshest value
  const livePriceRef = useRef(quote?.price || 0);
  useEffect(() => {
    if (quote?.price) livePriceRef.current = quote.price;
  }, [quote?.price]);

  // Guard so each binary trade settles exactly once even under StrictMode double-invocation
  const settledRef = useRef(null);

  const isFractional = ["forex", "crypto"].includes(selectedCategory);
  const isCrypto = selectedCategory === "crypto";
  const totalValue = parseFloat(tradeQuantity || 0) * (quote?.price || 0);

  const resetDayTrade = () => {
    setDtAmount("");
    setBinaryBet("");
    setTakeProfit("");
    setStopLoss("");
    setExpiry(60);
    setBinaryPhase("form");
    setBinaryTrade(null);
    setRemaining(0);
    setResultData(null);
  };

  const goNormal = () => {
    resetDayTrade();
    setView("normal");
  };

  // Auto-reset the binary form (clears value + deselects expiry) and returns to form
  const resetBinaryForm = () => {
    setBinaryBet("");
    setExpiry(60);
    setBinaryPhase("form");
    setBinaryTrade(null);
    setRemaining(0);
    setResultData(null);
  };

  const handleTrade = (action) => {
    const validation = validateQuantity(tradeQuantity, isFractional);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }
    onTrade(action, validation.quantity);
  };

  const handleBinaryStart = async (direction) => {
    const v = validateBetBRL(binaryBet, balance);
    if (!v.valid) {
      toast.error(v.error);
      return;
    }
    if (!quote?.price) return;

    const action = direction === "up" ? "day_trade_up" : "day_trade_down";
    const entryPrice = quote.price;
    const betBRL = v.value;
    // quantity is derived so that quantity * entryPrice == betBRL, making the
    // backend debit exactly the BRL amount the user typed from their balance.
    const quantity = betBRL / entryPrice;

    const response = await onTrade(action, quantity, {
      mode: "binary",
      expiry_seconds: expiry,
    });
    if (!response || !response.trade) return;

    setBinaryTrade({
      trade_id: response.trade.trade_id,
      symbol: selectedAsset.symbol,
      asset_type: selectedCategory,
      direction,
      entry_price: entryPrice,
      investment: betBRL, // stored as BRL
      expiry,
    });
    setRemaining(expiry);
    setBinaryPhase("running");
  };

  // Countdown effect: ticks every second while running, settles on 0
  useEffect(() => {
    if (binaryPhase !== "running" || !binaryTrade) return;

    const settleNow = async () => {
      // Idempotency: ensure we settle a given trade only once
      if (settledRef.current === binaryTrade.trade_id) return;
      settledRef.current = binaryTrade.trade_id;

      const exitPrice = livePriceRef.current || binaryTrade.entry_price;
      try {
        const settle = await onSettleBinary({
          trade_id: binaryTrade.trade_id,
          symbol: binaryTrade.symbol,
          asset_type: binaryTrade.asset_type,
          direction: binaryTrade.direction,
          entry_price: binaryTrade.entry_price,
          exit_price: exitPrice,
          investment: binaryTrade.investment,
        });
        setResultData({ result: settle.result, profit: settle.profit });
        setBinaryPhase("result");
      } catch (e) {
        // toast already shown by hook
        resetBinaryForm();
      }
    };

    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          settleNow();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [binaryPhase, binaryTrade, onSettleBinary]);

  const handleCfdTrade = (direction) => {
    const v = validateQuantity(dtAmount, isFractional);
    if (!v.valid) {
      toast.error(v.error);
      return;
    }
    const tp = validatePositive(takeProfit, "Take Profit");
    if (!tp.valid) {
      toast.error(tp.error);
      return;
    }
    const sl = validatePositive(stopLoss, "Stop Loss");
    if (!sl.valid) {
      toast.error(sl.error);
      return;
    }
    onTrade(
      direction === "up" ? "day_trade_up" : "day_trade_down",
      v.quantity,
      { mode: "cfd", take_profit: tp.value, stop_loss: sl.value }
    );
    setDtAmount("");
  };

  if (!selectedAsset || !quote) {
    return (
      <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4 flex items-center justify-center h-full">
        <p className="text-[#94A3B8]">Selecione um ativo para negociar</p>
      </div>
    );
  }

  const symbolLabel = formatSymbol(selectedAsset.symbol);

  if (view !== "normal") {
    return (
      <DayTradeOverlay
        view={view}
        setView={setView}
        goNormal={goNormal}
        symbolLabel={symbolLabel}
        isCrypto={isCrypto}
        isFractional={isFractional}
        quote={quote}
        balance={balance}
        binaryBet={binaryBet}
        setBinaryBet={setBinaryBet}
        expiry={expiry}
        setExpiry={setExpiry}
        binaryPhase={binaryPhase}
        binaryTrade={binaryTrade}
        remaining={remaining}
        resultData={resultData}
        onBinaryStart={handleBinaryStart}
        onBinaryContinue={resetBinaryForm}
        dtAmount={dtAmount}
        setDtAmount={setDtAmount}
        takeProfit={takeProfit}
        setTakeProfit={setTakeProfit}
        stopLoss={stopLoss}
        setStopLoss={setStopLoss}
        onCfdTrade={handleCfdTrade}
      />
    );
  }

  return (
    <NormalTradingView
      symbolLabel={symbolLabel}
      quote={quote}
      isCrypto={isCrypto}
      isFractional={isFractional}
      tradeQuantity={tradeQuantity}
      onQuantityChange={onQuantityChange}
      totalValue={totalValue}
      onBuy={() => handleTrade("buy")}
      onSell={() => handleTrade("sell")}
      onOpenDayTrade={() => setView("select")}
    />
  );
};

export default TradingPanel;
