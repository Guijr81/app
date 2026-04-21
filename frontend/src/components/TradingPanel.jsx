import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { TrendingUp, TrendingDown } from "lucide-react";
import { toast } from "sonner";

// USD to BRL exchange rate
const USD_TO_BRL = 5.05;

// Format currency helper
const formatCurrency = (value) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

// Format USD value
const formatUSD = (value) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
};

// Validate trade quantity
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

const TradingPanel = ({
  selectedAsset,
  quote,
  selectedCategory,
  tradeQuantity,
  onQuantityChange,
  onTrade,
  balance,
}) => {
  const isFractional = ["forex", "crypto"].includes(selectedCategory);
  const isCrypto = selectedCategory === "crypto";
  const totalValue = parseFloat(tradeQuantity || 0) * (quote?.price || 0);

  const handleTrade = (action) => {
    const validation = validateQuantity(tradeQuantity, isFractional);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }
    onTrade(action, validation.quantity);
  };

  if (!selectedAsset || !quote) {
    return (
      <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4 flex items-center justify-center h-full">
        <p className="text-[#94A3B8]">Selecione um ativo para negociar</p>
      </div>
    );
  }

  const displaySymbol = selectedAsset.symbol
    .replace("OANDA:", "")
    .replace("BINANCE:", "");

  return (
    <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4 flex-1">
      <h3 className="text-sm font-medium text-[#94A3B8] mb-4">
        Negociar {displaySymbol}
      </h3>

      <div className="space-y-4">
        {/* Current Price Display */}
        <div className="p-3 bg-[#050B14] border border-[#1E293B]">
          <p className="text-xs text-[#94A3B8]">Preço Atual</p>
          <p className="text-xl font-mono font-bold text-[#48CAE4]">
            {isCrypto ? formatUSD(quote.price) : quote.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </p>
          {isCrypto && (
            <p className="text-sm font-mono text-[#64748B]">
              {formatCurrency(quote.price * USD_TO_BRL)}
            </p>
          )}
        </div>

        <div>
          <Label className="text-[#94A3B8] text-xs">Quantidade</Label>
          <Input
            type="number"
            value={tradeQuantity}
            onChange={(e) => onQuantityChange(e.target.value)}
            placeholder={isFractional ? "0.00" : "Unidades"}
            step={isFractional ? "0.01" : "1"}
            className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
            data-testid="trade-quantity-input"
          />
          <p className="text-xs text-[#94A3B8] mt-1">
            {isFractional ? "Permite frações" : "Apenas unidades inteiras"}
          </p>
        </div>

        {tradeQuantity && (
          <div className="p-3 bg-[#050B14] border border-[#1E293B]">
            <p className="text-xs text-[#94A3B8]">Valor Total</p>
            <p className="text-lg font-mono text-[#F8FAFC]">
              {isCrypto ? formatUSD(totalValue) : formatCurrency(totalValue)}
            </p>
            {isCrypto && (
              <p className="text-sm font-mono text-[#64748B]">
                {formatCurrency(totalValue * USD_TO_BRL)}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => handleTrade("buy")}
            className="bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white border border-[#10B981]/50 rounded-none font-bold uppercase py-4"
            data-testid="trade-buy-button"
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            Comprar
          </Button>
          <Button
            onClick={() => handleTrade("sell")}
            className="bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white border border-[#F43F5E]/50 rounded-none font-bold uppercase py-4"
            data-testid="trade-sell-button"
          >
            <TrendingDown className="w-4 h-4 mr-2" />
            Vender
          </Button>
        </div>

        <div className="pt-4 border-t border-[#1E293B]">
          <p className="text-xs text-[#94A3B8] mb-3">Day Trade</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={() => handleTrade("day_trade_up")}
              className="bg-[#10B981] text-black hover:bg-[#059669] rounded-none font-bold uppercase py-3 flex items-center justify-center gap-2"
              data-testid="day-trade-up-button"
            >
              <TrendingUp className="w-4 h-4" />
              Subir
            </Button>
            <Button
              onClick={() => handleTrade("day_trade_down")}
              className="bg-[#F43F5E] text-white hover:bg-[#E11D48] rounded-none font-bold uppercase py-3 flex items-center justify-center gap-2"
              data-testid="day-trade-down-button"
            >
              <TrendingDown className="w-4 h-4" />
              Descer
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TradingPanel;
