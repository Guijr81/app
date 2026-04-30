import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../App";
import { useTradeHistory } from "../hooks/useMarketData";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  ArrowLeft,
  Search,
  History,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
  CircleCheckBig,
  CircleX,
  Minus,
} from "lucide-react";

// ====================== CONSTANTS ======================

const USD_TO_BRL = 5.05;

const ACTION_OPTIONS = [
  { value: "all", label: "Todas as ações" },
  { value: "buy", label: "Compra" },
  { value: "sell", label: "Venda" },
  { value: "day_trade_up", label: "Day Trade Subir" },
  { value: "day_trade_down", label: "Day Trade Descer" },
  { value: "binary_win", label: "Binária - Ganho" },
  { value: "binary_loss", label: "Binária - Perda" },
];

const ACTION_LABELS = {
  buy: "Compra",
  sell: "Venda",
  day_trade_up: "Day Trade Subir",
  day_trade_down: "Day Trade Descer",
  binary_win: "Binária Ganho",
  binary_loss: "Binária Perda",
};

// ====================== HELPERS ======================

const formatBRL = (value) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const formatUSD = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const formatDateTime = (iso) => {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("pt-BR"),
    time: d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  };
};

const cleanSymbol = (symbol) =>
  symbol.replace("OANDA:", "").replace("BINANCE:", "");

// Returns: "win" | "loss" | null  (null when this row is just an entry/buy/sell, not a binary settlement)
const getResult = (action) => {
  if (action === "binary_win") return "win";
  if (action === "binary_loss") return "loss";
  return null;
};

// ====================== ROW ======================

const TradeRow = ({ trade }) => {
  const { date, time } = formatDateTime(trade.created_at);
  const result = getResult(trade.action);
  const isInvestmentLike =
    trade.action === "buy" ||
    trade.action === "day_trade_up" ||
    trade.action === "day_trade_down";

  // Investment value = quantity * entry price (always positive for display)
  const invested =
    isInvestmentLike || trade.action === "sell"
      ? Math.abs(trade.total ?? trade.quantity * trade.price)
      : null;

  // Profit/loss column: only meaningful for binary settlements
  // For binary_win/binary_loss, `total` already stores signed P/L
  const pl = result ? trade.total ?? 0 : null;

  const actionLabel = ACTION_LABELS[trade.action] || trade.action;
  const isBuyLike =
    trade.action === "buy" || trade.action === "day_trade_up";

  let actionBadgeColor;
  if (result === "win") actionBadgeColor = "bg-[#10B981]/15 text-[#10B981]";
  else if (result === "loss") actionBadgeColor = "bg-[#F43F5E]/15 text-[#F43F5E]";
  else if (isBuyLike) actionBadgeColor = "bg-[#10B981]/15 text-[#10B981]";
  else actionBadgeColor = "bg-[#F43F5E]/15 text-[#F43F5E]";

  let actionIcon;
  if (result === "win") actionIcon = <CircleCheckBig className="w-3.5 h-3.5" />;
  else if (result === "loss") actionIcon = <CircleX className="w-3.5 h-3.5" />;
  else if (isBuyLike) actionIcon = <ArrowUpRight className="w-3.5 h-3.5" />;
  else actionIcon = <ArrowDownRight className="w-3.5 h-3.5" />;

  return (
    <div
      data-testid={`history-row-${trade.trade_id}`}
      className="grid grid-cols-12 gap-3 items-center py-3 px-4 border-b border-[#1E293B] hover:bg-[#0A172A]/60 transition-colors"
    >
      {/* Horário */}
      <div className="col-span-2">
        <p className="font-mono text-xs text-[#CBD5E1]">{time}</p>
        <p className="font-mono text-[0.65rem] text-[#64748B]">{date}</p>
      </div>

      {/* Ativo */}
      <div className="col-span-2">
        <p className="font-mono text-sm font-semibold text-[#F8FAFC]">
          {cleanSymbol(trade.symbol)}
        </p>
        <p className="text-[0.65rem] uppercase text-[#64748B]">{trade.asset_type}</p>
      </div>

      {/* Tipo */}
      <div className="col-span-2">
        <div className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded ${actionBadgeColor}`}>
          {actionIcon}
          {actionLabel}
        </div>
      </div>

      {/* Valor Investido */}
      <div className="col-span-2 font-mono text-sm">
        {invested !== null ? (
          <>
            <p className="text-[#F8FAFC]">{formatUSD(invested)}</p>
            <p className="text-[#64748B] text-xs">{formatBRL(invested * USD_TO_BRL)}</p>
          </>
        ) : (
          <span className="text-[#64748B]">—</span>
        )}
      </div>

      {/* Resultado */}
      <div className="col-span-2">
        {result === "win" && (
          <span className="inline-flex items-center gap-1 text-[#10B981] text-sm font-semibold">
            <TrendingUp className="w-4 h-4" /> Ganhou
          </span>
        )}
        {result === "loss" && (
          <span className="inline-flex items-center gap-1 text-[#F43F5E] text-sm font-semibold">
            <TrendingDown className="w-4 h-4" /> Perdeu
          </span>
        )}
        {result === null && (
          <span className="inline-flex items-center gap-1 text-[#64748B] text-sm">
            <Minus className="w-4 h-4" /> —
          </span>
        )}
      </div>

      {/* Lucro/Prejuízo — binary rows store total already in BRL */}
      <div className="col-span-2 text-right font-mono text-sm">
        {pl !== null ? (
          <p className={pl >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"}>
            {pl >= 0 ? "+" : ""}
            {formatBRL(pl)}
          </p>
        ) : (
          <span className="text-[#64748B]">—</span>
        )}
      </div>
    </div>
  );
};

const HistoryHeader = () => (
  <div className="grid grid-cols-12 gap-3 py-3 px-4 border-b border-[#1E293B] bg-[#0A172A] text-xs uppercase tracking-wider text-[#64748B] font-medium">
    <div className="col-span-2">Horário</div>
    <div className="col-span-2">Ativo</div>
    <div className="col-span-2">Tipo</div>
    <div className="col-span-2">Valor Investido</div>
    <div className="col-span-2">Resultado</div>
    <div className="col-span-2 text-right">Lucro / Prejuízo</div>
  </div>
);

// ====================== PAGE ======================

const HistoryPage = () => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { trades, loading } = useTradeHistory(token);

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

  // Aggregate P/L (only counts binary settlements - the only operations with a real outcome)
  const totalPL = useMemo(
    () =>
      trades
        .filter((t) => t.action === "binary_win" || t.action === "binary_loss")
        .reduce((acc, t) => acc + (t.total ?? 0), 0),
    [trades]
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
              Histórico de Operações
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Todas as suas operações realizadas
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
            <History className="w-4 h-4 text-[#48CAE4]" />
            <div>
              <p className="text-xs text-[#94A3B8]">Resultado Binárias</p>
              <p
                className={`font-mono ${
                  totalPL >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                }`}
                data-testid="history-total-pl"
              >
                {totalPL >= 0 ? "+" : ""}
                {formatBRL(totalPL)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="p-6">
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
            <Input
              data-testid="history-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por símbolo (ex.: BTC, AAPL)"
              className="pl-9 bg-[#0A172A] border-[#1E293B] text-[#F8FAFC] placeholder:text-[#64748B] focus-visible:ring-[#48CAE4]"
            />
          </div>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger
              data-testid="history-action-filter"
              className="w-full sm:w-[240px] bg-[#0A172A] border-[#1E293B] text-[#F8FAFC]"
            >
              <SelectValue placeholder="Filtrar por ação" />
            </SelectTrigger>
            <SelectContent className="bg-[#0A172A] border-[#1E293B] text-[#F8FAFC]">
              {ACTION_OPTIONS.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  data-testid={`history-action-filter-option-${opt.value}`}
                >
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-12 h-12 border-4 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : trades.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-[#94A3B8]">
            <History className="w-16 h-16 mb-4 opacity-50" />
            <h2 className="text-xl font-bold mb-2">Sem operações ainda</h2>
            <p className="text-sm">Suas operações aparecerão aqui.</p>
          </div>
        ) : (
          <>
            <div
              data-testid="history-list"
              className="border border-[#1E293B] bg-[#0A172A]/50 rounded overflow-hidden"
            >
              <HistoryHeader />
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
        )}
      </main>
    </div>
  );
};

export default HistoryPage;
