import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useAuth } from "../App";
import { toast } from "sonner";

// Custom hooks
import {
  useAssets,
  useQuote,
  useCandles,
  useTrading,
  useWallet,
  useLiveChart,
  usePortfolio,
  useBinarySettle,
} from "../hooks/useMarketData";

// Components
import {
  DashboardHeader,
  CategoryTabs,
  BalanceCard,
  CATEGORIES,
} from "../components/DashboardComponents";
import AssetList from "../components/AssetList";
import ChartContainer from "../components/ChartContainer";
import TradingPanel from "../components/TradingPanel";
import { DepositModal, WithdrawModal } from "../components/WalletModals";

// ====================== COMPONENT ======================

const DashboardPage = () => {
  const { user, token, logout, updateBalance } = useAuth();

  // State
  const [selectedCategory, setSelectedCategory] = useState("stocks");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [timePeriod, setTimePeriod] = useState("1M");
  const [isLive, setIsLive] = useState(false);
  const [tradeQuantity, setTradeQuantity] = useState("");

  // Modal state
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState("pix");

  // Refs to track previous values
  const prevCategoryRef = useRef(selectedCategory);

  // Custom hooks for data fetching
  const { assets } = useAssets(selectedCategory);
  const { quote } = useQuote(selectedAsset?.symbol, isLive);
  const { candles, loading: candlesLoading } = useCandles(
    selectedAsset?.symbol,
    timePeriod,
    isLive
  );
  const { executeTrade } = useTrading(token, updateBalance);
  const { deposit, withdraw } = useWallet(token, updateBalance);
  const { refetch: refetchPortfolio } = usePortfolio(token);
  const { settleBinary } = useBinarySettle(token, updateBalance);

  // Live chart data (WebSocket-based)
  const { liveData, currentPrice } = useLiveChart(
    selectedAsset?.symbol,
    selectedCategory,
    isLive,
    token
  );

  // Select first asset when assets change (after category change)
  useEffect(() => {
    if (assets.length > 0 && prevCategoryRef.current !== selectedCategory) {
      setSelectedAsset(assets[0]);
      prevCategoryRef.current = selectedCategory;
    } else if (assets.length > 0 && !selectedAsset) {
      setSelectedAsset(assets[0]);
    }
  }, [assets, selectedCategory, selectedAsset]);

  // Handlers
  const handleCategoryChange = useCallback((category) => {
    setSelectedCategory(category);
    setSelectedAsset(null);
  }, []);

  const handleTimePeriodChange = useCallback((period) => {
    setTimePeriod(period);
    setIsLive(period === "live");
  }, []);

  // When live, prefer the real-time price from the Finnhub WS-driven chart
  // over the (possibly mock) polled quote, so the trading panel reflects reality.
  const effectiveQuote = useMemo(() => {
    if (isLive && currentPrice && quote) {
      const prevClose = quote.previousClose || currentPrice;
      // If the mock previousClose drifts too far from the real live price, the
      // computed variation is meaningless - suppress it until real history arrives.
      const drift = Math.abs(currentPrice - prevClose) / Math.max(prevClose, 0.01);
      if (drift > 0.05) {
        return { ...quote, price: currentPrice, change: 0, changePercent: 0, previousClose: currentPrice };
      }
      const change = currentPrice - prevClose;
      return {
        ...quote,
        price: currentPrice,
        change,
        changePercent: (change / Math.max(prevClose, 0.01)) * 100,
      };
    }
    return quote;
  }, [isLive, currentPrice, quote]);

  const handleTrade = useCallback(
    async (action, quantity, extra = {}) => {
      if (!selectedAsset || !effectiveQuote) {
        toast.error("Selecione um ativo para negociar");
        return null;
      }

      try {
        const response = await executeTrade({
          symbol: selectedAsset.symbol,
          asset_type: selectedCategory,
          quantity,
          price: effectiveQuote.price,
          action,
          ...extra,
        });
        setTradeQuantity("");
        refetchPortfolio();
        return response;
      } catch (err) {
        // Error already handled in hook with toast
        if (process.env.NODE_ENV === 'development') {
          console.error("Trade error:", err);
        }
        return null;
      }
    },
    [selectedAsset, effectiveQuote, selectedCategory, executeTrade, refetchPortfolio]
  );

  const handleDeposit = useCallback(async () => {
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Valor inválido");
      return;
    }

    try {
      await deposit(depositMethod, amount);
      setDepositOpen(false);
      setDepositAmount("");
    } catch (err) {
      // Error already handled in hook with toast
      if (process.env.NODE_ENV === 'development') {
        console.error("Deposit error:", err);
      }
    }
  }, [depositAmount, depositMethod, deposit]);

  const handleWithdraw = useCallback(async () => {
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Valor inválido");
      return;
    }

    try {
      await withdraw(amount);
      setWithdrawOpen(false);
      setWithdrawAmount("");
    } catch (err) {
      // Error already handled in hook with toast
      if (process.env.NODE_ENV === 'development') {
        console.error("Withdraw error:", err);
      }
    }
  }, [withdrawAmount, withdraw]);

  // Get current category label
  const categoryLabel =
    CATEGORIES.find((c) => c.id === selectedCategory)?.label || "";

  return (
    <div className="h-screen flex flex-col bg-[#050B14] overflow-hidden text-slate-50">
      {/* Header */}
      <DashboardHeader
        user={user}
        onDeposit={() => setDepositOpen(true)}
        onWithdraw={() => setWithdrawOpen(true)}
        onLogout={logout}
      />

      {/* Category Tabs */}
      <CategoryTabs
        selectedCategory={selectedCategory}
        onCategoryChange={handleCategoryChange}
      />

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 overflow-hidden">
        {/* Left Column - Asset List */}
        <AssetList
          assets={assets}
          selectedAsset={selectedAsset}
          onSelectAsset={setSelectedAsset}
          categoryLabel={categoryLabel}
        />

        {/* Middle Column - Chart */}
        <ChartContainer
          selectedAsset={selectedAsset}
          quote={effectiveQuote}
          candles={candles}
          loading={candlesLoading}
          timePeriod={timePeriod}
          onPeriodChange={handleTimePeriodChange}
          isLive={isLive}
          liveData={liveData}
          currentPrice={currentPrice}
          selectedCategory={selectedCategory}
        />

        {/* Right Column - Trading Panel */}
        <div className="col-span-1 md:col-span-3 h-full flex flex-col gap-4 overflow-y-auto">
          <BalanceCard balance={user?.balance} />
          <TradingPanel
            selectedAsset={selectedAsset}
            quote={effectiveQuote}
            selectedCategory={selectedCategory}
            tradeQuantity={tradeQuantity}
            onQuantityChange={setTradeQuantity}
            onTrade={handleTrade}
            onSettleBinary={settleBinary}
            balance={user?.balance}
          />
        </div>
      </div>

      {/* Modals */}
      <DepositModal
        open={depositOpen}
        onOpenChange={setDepositOpen}
        depositMethod={depositMethod}
        onMethodChange={setDepositMethod}
        depositAmount={depositAmount}
        onAmountChange={setDepositAmount}
        onConfirm={handleDeposit}
      />

      <WithdrawModal
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        withdrawAmount={withdrawAmount}
        onAmountChange={setWithdrawAmount}
        onConfirm={handleWithdraw}
        balance={user?.balance}
      />
    </div>
  );
};

export default DashboardPage;
