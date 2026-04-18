import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { useAuth, API } from "../App";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { ScrollArea } from "../components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../components/ui/dialog";
import { toast } from "sonner";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  LogOut,
  ArrowUpCircle,
  ArrowDownCircle,
  DollarSign,
  CreditCard,
  Building,
  QrCode,
  FileText,
  User,
} from "lucide-react";
import PriceChart from "../components/PriceChart";

const CATEGORIES = [
  { id: "forex", label: "Forex", icon: "💱" },
  { id: "crypto", label: "Crypto", icon: "₿" },
  { id: "stocks", label: "Ações", icon: "📈" },
  { id: "index", label: "Index", icon: "📊" },
  { id: "commodities", label: "Commodities", icon: "🛢️" },
];

const TIME_PERIODS = [
  { id: "5Y", label: "5 anos" },
  { id: "1Y", label: "1 ano" },
  { id: "6M", label: "6 meses" },
  { id: "1M", label: "1 mês" },
  { id: "1W", label: "1 semana" },
  { id: "live", label: "Ao vivo" },
];

const DashboardPage = () => {
  const { user, token, logout, updateBalance } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState("stocks");
  const [assets, setAssets] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [quote, setQuote] = useState(null);
  const [candles, setCandles] = useState([]);
  const [timePeriod, setTimePeriod] = useState("1M");
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [tradeQuantity, setTradeQuantity] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [depositMethod, setDepositMethod] = useState("pix");
  const liveIntervalRef = useRef(null);

  const fetchAssets = useCallback(async (category) => {
    try {
      const response = await axios.get(`${API}/market/assets/${category}`);
      setAssets(response.data.assets);
      if (response.data.assets.length > 0) {
        setSelectedAsset(response.data.assets[0]);
      }
    } catch (error) {
      console.error("Error fetching assets:", error);
      toast.error("Erro ao carregar ativos");
    }
  }, []);

  const fetchQuote = useCallback(async (symbol) => {
    if (!symbol) return;
    try {
      const response = await axios.get(
        `${API}/market/quote/${encodeURIComponent(symbol)}`
      );
      setQuote(response.data);
    } catch (error) {
      console.error("Error fetching quote:", error);
    }
  }, []);

  const fetchCandles = useCallback(async (symbol, period) => {
    if (!symbol) return;
    try {
      setLoading(true);
      const response = await axios.get(
        `${API}/market/candles/${encodeURIComponent(symbol)}?resolution=${period}`
      );
      setCandles(response.data.candles);
    } catch (error) {
      console.error("Error fetching candles:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssets(selectedCategory);
  }, [selectedCategory, fetchAssets]);

  useEffect(() => {
    if (selectedAsset) {
      fetchQuote(selectedAsset.symbol);
      fetchCandles(selectedAsset.symbol, timePeriod);
    }
  }, [selectedAsset, timePeriod, fetchQuote, fetchCandles]);

  useEffect(() => {
    if (isLive && selectedAsset) {
      liveIntervalRef.current = setInterval(() => {
        fetchQuote(selectedAsset.symbol);
        fetchCandles(selectedAsset.symbol, "live");
      }, 2000);
    }

    return () => {
      if (liveIntervalRef.current) {
        clearInterval(liveIntervalRef.current);
      }
    };
  }, [isLive, selectedAsset, fetchQuote, fetchCandles]);

  const handleTimePeriodChange = (period) => {
    setTimePeriod(period);
    setIsLive(period === "live");
  };

  const executeTrade = async (action) => {
    if (!selectedAsset || !quote || !tradeQuantity) {
      toast.error("Preencha a quantidade");
      return;
    }

    const quantity = parseFloat(tradeQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      toast.error("Quantidade inválida");
      return;
    }

    const isFractional = ["forex", "crypto"].includes(selectedCategory);
    if (!isFractional && quantity !== Math.floor(quantity)) {
      toast.error("Este ativo só pode ser negociado em unidades inteiras");
      return;
    }

    try {
      const response = await axios.post(
        `${API}/trade`,
        {
          symbol: selectedAsset.symbol,
          asset_type: selectedCategory,
          quantity: quantity,
          price: quote.price,
          action: action,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      toast.success(response.data.message);
      updateBalance(response.data.new_balance);
      setTradeQuantity("");
    } catch (error) {
      const message = error.response?.data?.detail || "Erro ao executar ordem";
      toast.error(message);
    }
  };

  const handleDeposit = async () => {
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Valor inválido");
      return;
    }

    try {
      const response = await axios.post(
        `${API}/wallet/deposit`,
        { method: depositMethod, amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success(response.data.message);
      updateBalance(response.data.new_balance);
      setDepositOpen(false);
      setDepositAmount("");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao depositar");
    }
  };

  const handleWithdraw = async () => {
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Valor inválido");
      return;
    }

    try {
      const response = await axios.post(
        `${API}/wallet/withdraw`,
        { method: "pix", amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success(response.data.message);
      updateBalance(response.data.new_balance);
      setWithdrawOpen(false);
      setWithdrawAmount("");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao sacar");
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const formatPrice = (value) => {
    if (!value) return "0.00";
    if (value >= 1000) {
      return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  };

  return (
    <div className="h-screen flex flex-col bg-[#050B14] overflow-hidden text-slate-50">
      {/* Header */}
      <header className="h-16 border-b border-[#1E293B] flex items-center justify-between px-6 bg-[#0A172A]/80 backdrop-blur-md z-50">
        <div className="flex items-center gap-6">
          <div className="flex flex-col">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#48CAE4] to-[#023E8A] font-black text-3xl tracking-tighter leading-none font-['Chivo']">
              TW
            </span>
            <span className="text-[0.5rem] tracking-[0.2em] text-[#00B4D8] uppercase">
              Trade Winner
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-4 py-2 bg-[#13293D] border border-[#1E293B]">
            <Wallet className="w-4 h-4 text-[#48CAE4]" />
            <span className="font-mono text-[#F8FAFC]">
              {formatCurrency(user?.balance || 0)}
            </span>
          </div>

          <Button
            onClick={() => setDepositOpen(true)}
            className="bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white border border-[#10B981]/50 rounded-none px-4 py-2"
            data-testid="deposit-button"
          >
            <ArrowDownCircle className="w-4 h-4 mr-2" />
            Depósito
          </Button>

          <Button
            onClick={() => setWithdrawOpen(true)}
            className="bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white border border-[#F43F5E]/50 rounded-none px-4 py-2"
            data-testid="withdraw-button"
          >
            <ArrowUpCircle className="w-4 h-4 mr-2" />
            Saque
          </Button>

          <div className="flex items-center gap-2 px-3 py-2 border-l border-[#1E293B]">
            <User className="w-4 h-4 text-[#94A3B8]" />
            <span className="text-sm text-[#94A3B8]">{user?.name}</span>
          </div>

          <Button
            onClick={logout}
            variant="ghost"
            className="text-[#94A3B8] hover:text-[#F43F5E] hover:bg-transparent"
            data-testid="logout-button"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {/* Category Menu */}
      <div
        className="h-12 border-b border-[#1E293B] flex items-center gap-6 px-6 overflow-x-auto bg-[#050B14]"
        data-testid="asset-category-tabs"
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => {
              setSelectedCategory(cat.id);
              setSelectedAsset(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2 ${
              selectedCategory === cat.id
                ? "text-[#48CAE4] border-[#48CAE4]"
                : "text-[#94A3B8] border-transparent hover:text-white"
            }`}
            data-testid={`category-${cat.id}`}
          >
            <span>{cat.icon}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 overflow-hidden">
        {/* Left Column - Asset List */}
        <div className="col-span-1 md:col-span-3 h-full overflow-hidden border border-[#1E293B] bg-[#0A172A]/50">
          <div className="p-3 border-b border-[#1E293B]">
            <h3 className="text-sm font-medium text-[#94A3B8]">
              {CATEGORIES.find((c) => c.id === selectedCategory)?.label} - {assets.length} ativos
            </h3>
          </div>
          <ScrollArea className="h-[calc(100%-48px)]">
            <div className="divide-y divide-[#1E293B]">
              {assets.map((asset) => (
                <button
                  key={asset.symbol}
                  onClick={() => setSelectedAsset(asset)}
                  className={`w-full p-3 text-left transition-all hover:bg-[#13293D] ${
                    selectedAsset?.symbol === asset.symbol
                      ? "bg-[#13293D] border-l-2 border-l-[#48CAE4]"
                      : ""
                  }`}
                  data-testid="asset-list-item"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-mono text-sm text-[#F8FAFC]">
                        {asset.symbol.replace("OANDA:", "").replace("BINANCE:", "")}
                      </p>
                      <p className="text-xs text-[#94A3B8] truncate max-w-[150px]">
                        {asset.name}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Middle Column - Chart */}
        <div className="col-span-1 md:col-span-6 h-full flex flex-col border border-[#1E293B] bg-[#0A172A]/50 p-4 relative">
          {selectedAsset && quote ? (
            <>
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#F8FAFC] font-['Chivo']">
                    {selectedAsset.symbol.replace("OANDA:", "").replace("BINANCE:", "")}
                  </h2>
                  <p className="text-sm text-[#94A3B8]">{selectedAsset.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-3xl font-mono font-bold text-[#F8FAFC] tracking-tighter">
                    {formatPrice(quote.price)}
                  </p>
                  <p
                    className={`text-sm font-mono ${
                      quote.change >= 0 ? "text-[#10B981]" : "text-[#F43F5E]"
                    }`}
                  >
                    {quote.change >= 0 ? "+" : ""}
                    {quote.change?.toFixed(2)} ({quote.changePercent?.toFixed(2)}%)
                  </p>
                </div>
              </div>

              <div className="flex gap-2 mb-4">
                {TIME_PERIODS.map((period) => (
                  <button
                    key={period.id}
                    onClick={() => handleTimePeriodChange(period.id)}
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

              <div className="flex-1 min-h-[300px]">
                <PriceChart candles={candles} loading={loading} />
              </div>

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
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#94A3B8]">
              Selecione um ativo para visualizar
            </div>
          )}
        </div>

        {/* Right Column - Trading Panel */}
        <div className="col-span-1 md:col-span-3 h-full flex flex-col gap-4 overflow-y-auto">
          <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4">
            <p className="text-xs text-[#94A3B8] mb-1">Saldo Disponível</p>
            <p className="text-2xl font-mono font-bold text-[#48CAE4]">
              {formatCurrency(user?.balance || 0)}
            </p>
          </div>

          {selectedAsset && quote && (
            <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4 flex-1">
              <h3 className="text-sm font-medium text-[#94A3B8] mb-4">
                Negociar {selectedAsset.symbol.replace("OANDA:", "").replace("BINANCE:", "")}
              </h3>

              <div className="space-y-4">
                <div>
                  <Label className="text-[#94A3B8] text-xs">Quantidade</Label>
                  <Input
                    type="number"
                    value={tradeQuantity}
                    onChange={(e) => setTradeQuantity(e.target.value)}
                    placeholder={
                      ["forex", "crypto"].includes(selectedCategory)
                        ? "0.00"
                        : "Unidades"
                    }
                    step={["forex", "crypto"].includes(selectedCategory) ? "0.01" : "1"}
                    className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
                    data-testid="trade-quantity-input"
                  />
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {["forex", "crypto"].includes(selectedCategory)
                      ? "Permite frações"
                      : "Apenas unidades inteiras"}
                  </p>
                </div>

                {tradeQuantity && (
                  <div className="p-3 bg-[#050B14] border border-[#1E293B]">
                    <p className="text-xs text-[#94A3B8]">Valor Total</p>
                    <p className="text-lg font-mono text-[#F8FAFC]">
                      {formatCurrency(parseFloat(tradeQuantity || 0) * quote.price)}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() => executeTrade("buy")}
                    className="bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white border border-[#10B981]/50 rounded-none font-bold uppercase py-4"
                    data-testid="trade-buy-button"
                  >
                    <TrendingUp className="w-4 h-4 mr-2" />
                    Comprar
                  </Button>
                  <Button
                    onClick={() => executeTrade("sell")}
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
                      onClick={() => executeTrade("day_trade_up")}
                      className="bg-[#10B981] text-black hover:bg-[#059669] rounded-none font-bold uppercase py-3 flex items-center justify-center gap-2"
                      data-testid="day-trade-up-button"
                    >
                      <TrendingUp className="w-4 h-4" />
                      Subir
                    </Button>
                    <Button
                      onClick={() => executeTrade("day_trade_down")}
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
          )}
        </div>
      </div>

      {/* Deposit Modal */}
      <Dialog open={depositOpen} onOpenChange={setDepositOpen}>
        <DialogContent className="bg-[#0A172A]/95 border border-[#48CAE4]/40 backdrop-blur-xl rounded-none max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC] font-['Chivo']">
              Depositar
            </DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Escolha o método e o valor do depósito
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-[#94A3B8] text-sm">Método</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {[
                  { id: "pix", label: "PIX", icon: QrCode },
                  { id: "boleto", label: "Boleto", icon: FileText },
                  { id: "credit_card", label: "Cartão", icon: CreditCard },
                  { id: "bank_transfer", label: "Transferência", icon: Building },
                ].map((method) => (
                  <button
                    key={method.id}
                    onClick={() => setDepositMethod(method.id)}
                    className={`p-3 border flex items-center gap-2 transition-all ${
                      depositMethod === method.id
                        ? "border-[#48CAE4] bg-[#023E8A]/30 text-[#48CAE4]"
                        : "border-[#1E293B] text-[#94A3B8] hover:border-[#48CAE4]/50"
                    }`}
                  >
                    <method.icon className="w-4 h-4" />
                    <span className="text-sm">{method.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-[#94A3B8] text-sm">Valor (R$)</Label>
              <Input
                type="number"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="0.00"
                className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
              />
            </div>

            <Button
              onClick={handleDeposit}
              className="w-full bg-[#10B981] hover:bg-[#059669] text-white rounded-none font-medium py-3"
            >
              <DollarSign className="w-4 h-4 mr-2" />
              Confirmar Depósito
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Withdraw Modal */}
      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent className="bg-[#0A172A]/95 border border-[#48CAE4]/40 backdrop-blur-xl rounded-none max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#F8FAFC] font-['Chivo']">
              Sacar
            </DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Saques são realizados apenas via PIX
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="p-4 border border-[#1E293B] bg-[#050B14]">
              <div className="flex items-center gap-3">
                <QrCode className="w-8 h-8 text-[#48CAE4]" />
                <div>
                  <p className="text-[#F8FAFC] font-medium">PIX</p>
                  <p className="text-xs text-[#94A3B8]">
                    Transferência instantânea
                  </p>
                </div>
              </div>
            </div>

            <div>
              <Label className="text-[#94A3B8] text-sm">Valor (R$)</Label>
              <Input
                type="number"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="0.00"
                className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
              />
              <p className="text-xs text-[#94A3B8] mt-1">
                Saldo disponível: {formatCurrency(user?.balance || 0)}
              </p>
            </div>

            <Button
              onClick={handleWithdraw}
              className="w-full bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-none font-medium py-3"
            >
              <ArrowUpCircle className="w-4 h-4 mr-2" />
              Confirmar Saque
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DashboardPage;
