import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { usePortfolio, useQuote } from "../hooks/useMarketData";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Calendar,
  Clock,
  DollarSign,
  Wallet,
} from "lucide-react";

// USD to BRL exchange rate (could be fetched from API)
const USD_TO_BRL = 5.05;

// Format currency with USD and BRL
const formatDualCurrency = (usdValue) => {
  const brlValue = usdValue * USD_TO_BRL;
  return {
    usd: usdValue.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
    brl: brlValue.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  };
};

// Format date and time
const formatDateTime = (isoString) => {
  const date = new Date(isoString);
  return {
    date: date.toLocaleDateString("pt-BR"),
    time: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
  };
};

// Position Card Component
const PositionCard = ({ position, currentQuote }) => {
  const { usd: purchaseUsd, brl: purchaseBrl } = formatDualCurrency(position.avg_price);
  const { date, time } = formatDateTime(position.created_at);
  
  // Calculate current value and P/L
  const currentPrice = currentQuote?.price || position.avg_price;
  const { usd: currentUsd, brl: currentBrl } = formatDualCurrency(currentPrice);
  const totalValue = position.quantity * currentPrice;
  const purchaseValue = position.quantity * position.avg_price;
  const profitLoss = totalValue - purchaseValue;
  const profitLossPercent = ((currentPrice - position.avg_price) / position.avg_price) * 100;
  const isProfit = profitLoss >= 0;

  const displaySymbol = position.symbol
    .replace("OANDA:", "")
    .replace("BINANCE:", "");

  return (
    <div className="border border-[#1E293B] bg-[#0A172A]/80 p-4 hover:border-[#48CAE4]/50 transition-all">
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-mono text-lg font-bold text-[#F8FAFC]">
            {displaySymbol}
          </h3>
          <p className="text-xs text-[#94A3B8]">{position.asset_type}</p>
        </div>
        <div className={`flex items-center gap-1 px-2 py-1 rounded ${
          isProfit ? "bg-[#10B981]/20 text-[#10B981]" : "bg-[#F43F5E]/20 text-[#F43F5E]"
        }`}>
          {isProfit ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
          <span className="text-sm font-mono">
            {isProfit ? "+" : ""}{profitLossPercent.toFixed(2)}%
          </span>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Quantity */}
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Quantidade</p>
          <p className="font-mono text-[#F8FAFC]">{position.quantity}</p>
        </div>

        {/* Purchase Date */}
        <div>
          <p className="text-xs text-[#94A3B8] mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3" /> Data de Compra
          </p>
          <p className="font-mono text-[#F8FAFC] text-sm">{date}</p>
          <p className="font-mono text-[#64748B] text-xs flex items-center gap-1">
            <Clock className="w-3 h-3" /> {time}
          </p>
        </div>
      </div>

      {/* Price Info */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#1E293B]">
        {/* Purchase Price */}
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Preço de Compra</p>
          <p className="font-mono text-[#F8FAFC]">{purchaseUsd}</p>
          <p className="font-mono text-[#64748B] text-xs">{purchaseBrl}</p>
        </div>

        {/* Current Price */}
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Preço Atual</p>
          <p className={`font-mono ${isProfit ? "text-[#10B981]" : "text-[#F43F5E]"}`}>
            {currentUsd}
          </p>
          <p className="font-mono text-[#64748B] text-xs">{currentBrl}</p>
        </div>
      </div>

      {/* Total Value */}
      <div className="mt-4 pt-4 border-t border-[#1E293B]">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-xs text-[#94A3B8]">Valor Total</p>
            <p className="font-mono text-[#F8FAFC] text-lg">
              {formatDualCurrency(totalValue).usd}
            </p>
            <p className="font-mono text-[#64748B] text-xs">
              {formatDualCurrency(totalValue).brl}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#94A3B8]">Lucro/Prejuízo</p>
            <p className={`font-mono text-lg ${isProfit ? "text-[#10B981]" : "text-[#F43F5E]"}`}>
              {isProfit ? "+" : ""}{formatDualCurrency(Math.abs(profitLoss)).usd}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Position with live quote
const PositionWithQuote = ({ position }) => {
  const { quote } = useQuote(position.symbol, true);
  return <PositionCard position={position} currentQuote={quote} />;
};

const AcquiredAssetsPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { positions, loading, refetch } = usePortfolio(token);

  // Calculate total portfolio value
  const totalInvested = positions.reduce(
    (acc, pos) => acc + pos.quantity * pos.avg_price,
    0
  );

  return (
    <div className="min-h-screen bg-[#050B14] text-slate-50">
      {/* Header */}
      <header className="h-16 border-b border-[#1E293B] flex items-center justify-between px-6 bg-[#0A172A]/80 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Button
            onClick={() => navigate("/")}
            variant="ghost"
            className="text-[#94A3B8] hover:text-white"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Voltar
          </Button>
          <div className="border-l border-[#1E293B] pl-4">
            <h1 className="text-xl font-bold text-[#F8FAFC] font-['Chivo']">
              Ativos Adquiridos
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Seu portfólio de investimentos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-[#13293D] border border-[#1E293B]">
            <Wallet className="w-4 h-4 text-[#48CAE4]" />
            <div>
              <p className="text-xs text-[#94A3B8]">Saldo</p>
              <p className="font-mono text-[#F8FAFC]">
                {user?.balance?.toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-[#13293D] border border-[#1E293B]">
            <DollarSign className="w-4 h-4 text-[#10B981]" />
            <div>
              <p className="text-xs text-[#94A3B8]">Total Investido</p>
              <p className="font-mono text-[#10B981]">
                {formatDualCurrency(totalInvested).usd}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : positions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-[#94A3B8]">
            <Wallet className="w-16 h-16 mb-4 opacity-50" />
            <h2 className="text-xl font-bold mb-2">Nenhum ativo adquirido</h2>
            <p className="text-sm">Comece a investir para ver seus ativos aqui.</p>
            <Button
              onClick={() => navigate("/")}
              className="mt-4 bg-[#023E8A] hover:bg-[#00B4D8] text-white"
            >
              Ir para o Dashboard
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {positions.map((position) => (
              <PositionWithQuote key={position.position_id} position={position} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default AcquiredAssetsPage;
