import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { usePortfolio, useQuote, useTradeHistory, useTrading } from "../hooks/useMarketData";
import { useI18n } from "../i18n/I18nContext";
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
import { toast } from "sonner";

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

const PositionCard = ({ position, currentQuote, onSell, selling }) => {
  const { t } = useI18n();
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

  const handleSellClick = () => {
    const symbol = cleanSymbol(position.symbol);
    const priceLabel = formatDualCurrency(currentPrice).usd;
    const msg = t("acq.sell_confirm", {
      qty: position.quantity,
      symbol,
      price: priceLabel,
    });
    if (typeof window !== "undefined" && window.confirm(msg)) {
      onSell?.(position, currentPrice);
    }
  };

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
          <p className="text-xs text-[#94A3B8] mb-1">{t("acq.quantity")}</p>
          <p className="font-mono text-[#F8FAFC]">{position.quantity}</p>
        </div>
        <div>
          <p className="text-xs text-[#94A3B8] mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3" /> {t("acq.purchase_date")}
          </p>
          <p className="font-mono text-[#F8FAFC] text-sm">{date}</p>
          <p className="font-mono text-[#64748B] text-xs flex items-center gap-1">
            <Clock className="w-3 h-3" /> {time}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#1E293B]">
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">{t("acq.purchase_price")}</p>
          <p className="font-mono text-[#F8FAFC]">{purchaseUsd}</p>
          <p className="font-mono text-[#64748B] text-xs">{purchaseBrl}</p>
        </div>
        <div>
          <p className="text-xs text-[#94A3B8] mb-1">{t("trade.current_price")}</p>
          <p className={`font-mono ${isProfit ? "text-[#10B981]" : "text-[#F43F5E]"}`}>
            {currentUsd}
          </p>
          <p className="font-mono text-[#64748B] text-xs">{currentBrl}</p>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-[#1E293B]">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-xs text-[#94A3B8]">{t("acq.current_value")}</p>
            <p className="font-mono text-[#F8FAFC] text-lg">
              {formatDualCurrency(totalValue).usd}
            </p>
            <p className="font-mono text-[#64748B] text-xs">
              {formatDualCurrency(totalValue).brl}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#94A3B8]">{t("acq.profit_loss")}</p>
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

      <Button
        onClick={handleSellClick}
        disabled={selling}
        data-testid={`sell-position-${position.symbol}`}
        className="w-full mt-4 bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white border border-[#F43F5E]/50 rounded-none font-bold uppercase tracking-wider py-3 transition-all disabled:opacity-60"
      >
        <TrendingDown className="w-4 h-4 mr-2" />
        {t("acq.sell_all")} · {formatDualCurrency(totalValue).usd}
      </Button>
    </div>
  );
};

const PositionWithQuote = ({ position, onSell, selling }) => {
  const { quote } = useQuote(position.symbol, true);
  return <PositionCard position={position} currentQuote={quote} onSell={onSell} selling={selling} />;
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

const PositionsTab = ({ positions, loading, onGoToDashboard, onSell, sellingId }) => {
  const { t } = useI18n();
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
        <h2 className="text-xl font-bold mb-2">{t("acq.empty")}</h2>
        <p className="text-sm">{t("acq.empty_hint")}</p>
        <Button
          data-testid="go-to-dashboard-btn"
          onClick={onGoToDashboard}
          className="mt-4 bg-[#023E8A] hover:bg-[#00B4D8] text-white"
        >
          {t("acq.go_dashboard")}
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
        filterPlaceholder={t("acq.filter_all")}
        searchPlaceholder={t("acq.search_placeholder")}
        searchTestId="positions-search-input"
        filterTestId="positions-type-filter"
      />

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-[#94A3B8] border border-dashed border-[#1E293B] rounded">
          <Search className="w-10 h-10 mb-2 opacity-50" />
          <p className="text-sm">{t("acq.no_match")}</p>
        </div>
      ) : (
        <div
          data-testid="positions-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filtered.map((position) => (
            <PositionWithQuote
              key={position.position_id}
              position={position}
              onSell={onSell}
              selling={sellingId === position.position_id}
            />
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
  const { t } = useI18n();
  const { user, token, updateBalance } = useAuth();
  const { positions, loading: positionsLoading, refetch: refetchPortfolio } = usePortfolio(token);
  const { executeTrade } = useTrading(token, updateBalance);
  const [sellingId, setSellingId] = useState(null);

  const handleSellPosition = async (position, currentPrice) => {
    setSellingId(position.position_id);
    try {
      await executeTrade({
        symbol: position.symbol,
        asset_type: position.asset_type,
        quantity: position.quantity,
        price: currentPrice,
        action: "sell",
      });
      toast.success(t("acq.sell_success"));
      refetchPortfolio();
    } catch (err) {
      // toast already shown by hook
    } finally {
      setSellingId(null);
    }
  };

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
            {t("common.back")}
          </Button>
          <div className="border-l border-[#1E293B] pl-4">
            <h1 className="text-xl font-bold text-[#F8FAFC] font-['Chivo']">
              {t("acq.title")}
            </h1>
            <p className="text-xs text-[#94A3B8]">{t("acq.subtitle")}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-[#13293D] border border-[#1E293B]">
            <Wallet className="w-4 h-4 text-[#48CAE4]" />
            <div>
              <p className="text-xs text-[#94A3B8]">{t("dt.balance_label")}</p>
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
              <p className="text-xs text-[#94A3B8]">{t("acq.total_invested")}</p>
              <p className="font-mono text-[#10B981]">
                {formatDualCurrency(totalInvested).usd}
              </p>
            </div>
          </div>
          <Button
            data-testid="goto-history-from-acquired"
            onClick={() => navigate("/historico")}
            className="bg-[#023E8A]/50 hover:bg-[#023E8A] text-[#48CAE4] hover:text-white border border-[#48CAE4]/30 rounded-none px-4 py-2 flex items-center gap-2"
          >
            <History className="w-4 h-4" />
            {t("header.history")}
          </Button>
        </div>
      </header>

      <main className="p-6">
        <PositionsTab
          positions={positions}
          loading={positionsLoading}
          onGoToDashboard={() => navigate("/")}
          onSell={handleSellPosition}
          sellingId={sellingId}
        />
      </main>
    </div>
  );
};

export default AcquiredAssetsPage;
