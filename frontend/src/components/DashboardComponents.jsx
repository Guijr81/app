import { Button } from "./ui/button";
import { useNavigate } from "react-router-dom";
import { DigitalClock } from "./DigitalClock";
import { MarketNewsWidget } from "./MarketNewsWidget";
import { LanguageSelector } from "./LanguageSelector";
import { useI18n } from "../i18n/I18nContext";
import {
  Wallet,
  LogOut,
  ArrowUpCircle,
  ArrowDownCircle,
  User,
  Briefcase,
  History,
} from "lucide-react";

// Format currency helper
const formatCurrency = (value) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

// Category configuration
const CATEGORIES = [
  { id: "forex", label: "Forex", icon: "💱" },
  { id: "crypto", label: "Crypto", icon: "₿" },
  { id: "stocks", label: "Ações", icon: "📈" },
  { id: "index", label: "Index", icon: "📊" },
  { id: "commodities", label: "Commodities", icon: "🛢️" },
];

// Header Component
export const DashboardHeader = ({
  user,
  onDeposit,
  onWithdraw,
  onLogout,
}) => {
  const { t } = useI18n();
  return (
    <header className="h-16 border-b border-[#1E293B] flex items-center justify-between px-6 bg-[#0A172A]/80 backdrop-blur-md z-50">
      <div className="flex items-center gap-4">
        <div className="flex flex-col">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#48CAE4] to-[#023E8A] font-black text-3xl tracking-tighter leading-none font-['Chivo']">
            TW
          </span>
          <span className="text-[0.5rem] tracking-[0.2em] text-[#00B4D8] uppercase">
            Trade Winner
          </span>
        </div>
        {/* Clock + News placed next to the logo but pushed slightly toward the center */}
        <div className="hidden md:flex items-center gap-3 pl-6 lg:pl-10">
          <DigitalClock />
          <div className="hidden lg:block">
            <MarketNewsWidget />
          </div>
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
          onClick={onDeposit}
          className="bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981] hover:text-white border border-[#10B981]/50 rounded-none px-4 py-2"
          data-testid="deposit-button"
        >
          <ArrowDownCircle className="w-4 h-4 mr-2" />
          {t("header.deposit")}
        </Button>

        <Button
          onClick={onWithdraw}
          className="bg-[#F43F5E]/10 text-[#F43F5E] hover:bg-[#F43F5E] hover:text-white border border-[#F43F5E]/50 rounded-none px-4 py-2"
          data-testid="withdraw-button"
        >
          <ArrowUpCircle className="w-4 h-4 mr-2" />
          {t("header.withdraw")}
        </Button>

        <LanguageSelector />

        <div className="flex items-center gap-2 px-3 py-2 border-l border-[#1E293B]">
          <User className="w-4 h-4 text-[#94A3B8]" />
          <span className="text-sm text-[#94A3B8]">{user?.name}</span>
        </div>

        <Button
          onClick={onLogout}
          variant="ghost"
          className="text-[#94A3B8] hover:text-[#F43F5E] hover:bg-transparent"
          data-testid="logout-button"
        >
          <LogOut className="w-5 h-5" />
        </Button>
      </div>
    </header>
  );
};

// Category Tabs Component with Acquired Assets Button
export const CategoryTabs = ({
  selectedCategory,
  onCategoryChange,
}) => {
  const navigate = useNavigate();
  const { t } = useI18n();

  const CATEGORY_LABEL_KEYS = {
    forex: "category.forex",
    crypto: "category.crypto",
    stocks: "category.stocks",
    index: "category.index",
    commodities: "category.commodities",
  };

  return (
    <div
      className="h-12 border-b border-[#1E293B] flex items-center justify-between px-6 bg-[#050B14]"
      data-testid="asset-category-tabs"
    >
      <div className="flex items-center gap-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all border-b-2 ${
              selectedCategory === cat.id
                ? "text-[#48CAE4] border-[#48CAE4]"
                : "text-[#94A3B8] border-transparent hover:text-white"
            }`}
            data-testid={`category-${cat.id}`}
          >
            <span>{cat.icon}</span>
            <span>{t(CATEGORY_LABEL_KEYS[cat.id] || cat.label)}</span>
          </button>
        ))}
      </div>

      {/* Acquired Assets + History Buttons */}
      <div className="flex items-center gap-3">
        <Button
          onClick={() => navigate("/ativos-adquiridos")}
          className="bg-[#023E8A]/50 hover:bg-[#023E8A] text-[#48CAE4] hover:text-white border border-[#48CAE4]/30 rounded-none px-4 py-2 flex items-center gap-2 transition-all"
          data-testid="acquired-assets-button"
        >
          <Briefcase className="w-4 h-4" />
          <span className="font-medium">{t("header.acquired_assets")}</span>
        </Button>
        <Button
          onClick={() => navigate("/historico")}
          className="bg-[#023E8A]/50 hover:bg-[#023E8A] text-[#48CAE4] hover:text-white border border-[#48CAE4]/30 rounded-none px-4 py-2 flex items-center gap-2 transition-all"
          data-testid="history-button"
        >
          <History className="w-4 h-4" />
          <span className="font-medium">{t("header.history")}</span>
        </Button>
      </div>
    </div>
  );
};

// Balance Card Component
export const BalanceCard = ({ balance }) => {
  const { t } = useI18n();
  return (
    <div className="border border-[#1E293B] bg-[#0A172A]/50 p-4">
      <p className="text-xs text-[#94A3B8] mb-1">{t("header.balance")}</p>
      <p className="text-2xl font-mono font-bold text-[#48CAE4]">
        {formatCurrency(balance || 0)}
      </p>
    </div>
  );
};

// Export categories for use elsewhere
export { CATEGORIES };
