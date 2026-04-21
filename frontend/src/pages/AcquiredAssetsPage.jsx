import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { usePortfolio, useQuote, useTradeHistory } from "../hooks/useMarketData";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Calendar,
  Clock,
  DollarSign,
  Wallet,
  Search,
  History,
  Briefcase,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";

// ====================== CONSTANTS ======================

const USD_TO_BRL = 5.05;

const ASSET_TYPE_OPTIONS = [
  { value: "all", label: "Todos os tipos" },
  { value: "forex", label: "Forex" },
  { value: "crypto", label: "Crypto" },
  { value: "stocks", label: "Ações" },
  { value: "index", label: "Index" },
  { value: "commodities", label: "Commodities" },
];

const ACTION_OPTIONS = [
  { value: "all", label: "Todas as ações" },
  { value: "buy", label: "Compra" },
  { value: "sell", label: "Venda" },
  { value: "day_trade_up", label: "Day Trade Alta" },
  { value: "day_trade_down", label: "Day Trade Baixa" },
];

const ACTION_LABELS = {
  buy: "Compra",
  sell: "Venda",
  day_trade_up: "Day Trade Alta",
  day_trade_down: "Day Trade Baixa",
};

// ====================== HELPERS ======================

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

const formatDateTime = (isoString) => {
  const date = new Date(isoString);
  return {
    date: date.toLocaleDateString("pt-BR"),
    time: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
  };
};

const cleanSymbol = (symbol) =>
  symbol.replace("OANDA:", "").replace("BINANCE:", "");

// ====================== POSITION COMPONENTS ======================

const PositionCard = ({ position, currentQuote }) => {
  const { usd: purchaseUsd, brl: purchaseBrl } = formatDualCurrency(position.avg_price);
  const { date, time } = formatDateTime(position.created_at);

  const currentPrice = currentQuote?.price || position.avg_price;
  const { usd: currentUsd, brl: currentBrl } = formatDualCurrency(currentPrice);
  const totalValue = position.quantity * currentPrice;
  const purchaseValue = position.quantity * position.avg_price;
  const profitLoss = totalValue - purchaseValue;
  const profitLossPercent =
    ((currentPrice - position.avg_price) / position.avg_price) * 100;
  const isProfit = profitLoss >= 0;

  return (
    <div
      data-testid={`position-card-${position.symbol}`}
      className="border border-[#1E293B] bg-[#0A172A]/80 p-4 hover:border-[#48CAE4]/50 transition-all"
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-mono text-lg font-bold text-[#F8FAFC]">
            {cleanSymbol(position.symbol)}
          </h3>
          <p className="text-xs text-[#94A3B8] uppercase">{position.asset_type}</p>
        </div>
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded ${
            isProfit
              ? "bg-[#10B981]/20 text-[#10B981]"
              : "bg-[#F43F5E]/20 text-[#F43F5E]"
          }`}
        >
          {isProfit ? (
            <TrendingUp className="w-4 h-4" />
          ) : (
            <TrendingDown className="w-4 h-4" />
          )}
          <span className="text-sm font-mono">
            {isProfit ? "+" : ""}
            {profitLossPercent.toFixed(2)}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Quantidade</p>
          <p className="font-mono text-[#F8FAFC]">{position.quantity}</p>
        </div>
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

      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#1E293B]">
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Preço de Compra</p>
          <p className="font-mono text-[#F8FAFC]">{purchaseUsd}</p>
          <p className="font-mono text-[#64748B] text-xs">{purchaseBrl}</p>
        </div>
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">Preço Atual</p>
          <p className={`font-mono ${isProfit ? "text-[#10B981]" : "text-[#F43F5E]"}`}>
            {currentUsd}
          </p>
          <p className="font-mono text-[#64748B] text-xs">{currentBrl}</p>
        </div>
      </div>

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
            <p
              className={`font-mono text-lg ${
                isProfit ? "text-[#10B981]" : "text-[#F43F5E]"
              }`}
            >
              {isProfit ? "+" : ""}
              {formatDualCurrency(Math.abs(profitLoss)).usd}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const PositionWithQuote = ({ position }) => {
  const { quote } = useQuote(position.symbol, true);
  return <PositionCard position={position} currentQuote={quote} />;
};

// ====================== TRADE HISTORY ROW ======================

const TradeRow = ({ trade }) => {
  const { date, time } = formatDateTime(trade.created_at);
  const { usd: priceUsd } = formatDualCurrency(trade.price);
  const { usd: totalUsd, brl: totalBrl } = formatDualCurrency(trade.total);
  const isBuyLike =
    trade.action === "buy" || trade.action === "day_trade_up";
  const actionLabel = ACTION_LABELS[trade.action] || trade.action;

  return (
    <div
      data-testid={`trade-row-${trade.trade_id}`}
      className="grid grid-cols-12 gap-3 items-center py-3 px-4 border-b border-[#1E293B] hover:bg-[#0A172A]/60 transition-colors"
    >
      <div className="col-span-3">
        <p className="font-mono text-[#F8FAFC] text-sm font-semibold">
          {cleanSymbol(trade.symbol)}
        </p>
        <p className="text-xs text-[#64748B] uppercase">{trade.asset_type}</p>
      </div>

      <div className="col-span-2">
        <div
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
            isBuyLike
              ? "bg-[#10B981]/15 text-[#10B981]"
              : "bg-[#F43F5E]/15 text-[#F43F5E]"
          }`}
        >
          {isBuyLike ? (
            <ArrowUpRight className="w-3 h-3" />
          ) : (
            <ArrowDownRight className="w-3 h-3" />
          )}
          {actionLabel}
        </div>
      </div>

      <div className="col-span-2 font-mono text-sm text-[#F8FAFC]">
        {trade.quantity}
      </div>

      <div className="col-span-2 font-mono text-sm text-[#CBD5E1]">{priceUsd}</div>

      <div className="col-span-2 font-mono text-sm">
        <p className={isBuyLike ? "text-[#F43F5E]" : "text-[#10B981]"}>
          {isBuyLike ? "-" : "+"}
          {totalUsd}
        </p>
        <p className="text-[#64748B] text-xs">{totalBrl}</p>
      </div>

      <div className="col-span-1 text-right">
        <p className="font-mono text-xs text-[#CBD5E1]">{date}</p>
        <p className="font-mono text-xs text-[#64748B]">{time}</p>
      </div>
    </div>
  );
};

const TradeHistoryHeader = () => (
  <div className="grid grid-cols-12 gap-3 py-3 px-4 border-b border-[#1E293B] bg-[#0A172A] text-xs uppercase tracking-wider text-[#64748B] font-medium">
    <div className="col-span-3">Ativo</div>
    <div className="col-span-2">Ação</div>
    <div className="col-span-2">Quantidade</div>
    <div className="col-span-2">Preço</div>
    <div className="col-span-2">Total</div>
    <div className="col-span-1 text-right">Data</div>
  </div>
);

// ====================== FILTER BAR ======================

const FilterBar = ({
  searchValue,
  onSearchChange,
  filterValue,
  onFilterChange,
  filterOptions,
  filterPlaceholder,
  searchPlaceholder,
  searchTestId,
  filterTestId,
}) => (
  <div className="flex flex-col sm:flex-row gap-3 mb-6">
    <div className="relative flex-1">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
      <Input
        data-testid={searchTestId}
        value={searchValue}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={searchPlaceholder}
        className="pl-9 bg-[#0A172A] border-[#1E293B] text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:ring-[#48CAE4]"
      />
    </div>
    <Select value={filterValue} onValueChange={onFilterChange}>
      <SelectTrigger
        data-testid={filterTestId}
        className="w-full sm:w-[220px] bg-[#0A172A] border-[#1E293B] text-[#F8FAFC]"
      >
        <SelectValue placeholder={filterPlaceholder} />
      </SelectTrigger>
      <SelectContent className="bg-[#0A172A] border-[#1E293B] text-[#F8FAFC]">
        {filterOptions.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value}
            data-testid={`${filterTestId}-option-${opt.value}`}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

// ====================== TAB CONTENTS ======================

const PositionsTab = ({ positions, loading, onGoToDashboard }) => {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return positions.filter((p) => {
      const symbolMatch = term === "" || cleanSymbol(p.symbol).toLowerCase().includes(term);
      const typeMatch = typeFilter === "all" || p.asset_type === typeFilter;
      return symbolMatch && typeMatch;
    });
  }, [positions, search, typeFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (positions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-[#94A3B8]">
        <Wallet className="w-16 h-16 mb-4 opacity-50" />
        <h2 className="text-xl font-bold mb-2">Nenhum ativo adquirido</h2>
        <p className="text-sm">Comece a investir para ver seus ativos aqui.</p>
        <Button
          data-testid="go-to-dashboard-btn"
          onClick={onGoToDashboard}
          className="mt-4 bg-[#023E8A] hover:bg-[#00B4D8] text-white"
        >
          Ir para o Dashboard
        </Button>
      </div>
    );
  }

  return (
    <>
      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        filterValue={typeFilter}
        onFilterChange={setTypeFilter}
        filterOptions={ASSET_TYPE_OPTIONS}
        filterPlaceholder="Filtrar por tipo"
        searchPlaceholder="Buscar por símbolo (ex.: BTC, AAPL)"
        searchTestId="positions-search-input"
        filterTestId="positions-type-filter"
      />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-[#94A3B8] border border-dashed border-[#1E293B] rounded">
          <Search className="w-10 h-10 mb-2 opacity-50" />
          <p className="text-sm">Nenhum ativo corresponde aos filtros.</p>
        </div>
      ) : (
        <div
          data-testid="positions-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filtered.map((position) => (
            <PositionWithQuote key={position.position_id} position={position} />
          ))}
        </div>
      )}
    </>
  );
};

const HistoryTab = ({ trades, loading }) => {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return trades.filter((t) => {
      const symbolMatch = term === "" || cleanSymbol(t.symbol).toLowerCase().includes(term);
      const actionMatch = actionFilter === "all" || t.action === actionFilter;
      return symbolMatch && actionMatch;
    });
  }, [trades, search, actionFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-[#94A3B8]">
        <History className="w-16 h-16 mb-4 opacity-50" />
        <h2 className="text-xl font-bold mb-2">Sem operações ainda</h2>
        <p className="text-sm">
          Suas ordens de compra e venda aparecerão aqui.
        </p>
      </div>
    );
  }

  return (
    <>
      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        filterValue={actionFilter}
        onFilterChange={setActionFilter}
        filterOptions={ACTION_OPTIONS}
        filterPlaceholder="Filtrar por ação"
        searchPlaceholder="Buscar por símbolo"
        searchTestId="history-search-input"
        filterTestId="history-action-filter"
      />

      <div
        data-testid="trade-history-list"
        className="border border-[#1E293B] bg-[#0A172A]/50 rounded overflow-hidden"
      >
        <TradeHistoryHeader />
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#94A3B8]">
            Nenhuma operação corresponde aos filtros.
          </div>
        ) : (
          filtered.map((trade) => <TradeRow key={trade.trade_id} trade={trade} />)
        )}
      </div>

      <p className="text-xs text-[#64748B] mt-3">
        Exibindo {filtered.length} de {trades.length} operações (máx. 100 mais recentes).
      </p>
    </>
  );
};

// ====================== PAGE ======================

const AcquiredAssetsPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { positions, loading: positionsLoading } = usePortfolio(token);
  const { trades, loading: tradesLoading } = useTradeHistory(token);

  const totalInvested = positions.reduce(
    (acc, pos) => acc + pos.quantity * pos.avg_price,
    0
  );

  return (
    <div className="min-h-screen bg-[#050B14] text-slate-50">
      <header className="h-16 border-b border-[#1E293B] flex items-center justify-between px-6 bg-[#0A172A]/80 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Button
            data-testid="back-to-dashboard-btn"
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
              Seu portfólio e histórico de operações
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

      <main className="p-6">
        <Tabs defaultValue="positions" className="w-full">
          <TabsList
            data-testid="acquired-tabs"
            className="bg-[#0A172A] border border-[#1E293B] h-10"
          >
            <TabsTrigger
              value="positions"
              data-testid="tab-positions"
              className="data-[state=active]:bg-[#023E8A] data-[state=active]:text-white text-[#94A3B8] gap-2"
            >
              <Briefcase className="w-4 h-4" />
              Posições ({positions.length})
            </TabsTrigger>
            <TabsTrigger
              value="history"
              data-testid="tab-history"
              className="data-[state=active]:bg-[#023E8A] data-[state=active]:text-white text-[#94A3B8] gap-2"
            >
              <History className="w-4 h-4" />
              Histórico ({trades.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="positions" className="mt-6">
            <PositionsTab
              positions={positions}
              loading={positionsLoading}
              onGoToDashboard={() => navigate("/")}
            />
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <HistoryTab trades={trades} loading={tradesLoading} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AcquiredAssetsPage;
