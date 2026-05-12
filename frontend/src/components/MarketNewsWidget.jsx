import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { API } from "../App";
import { Newspaper, ExternalLink } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./ui/popover";
import { useI18n } from "../i18n/I18nContext";

const NEWS_POLL_MS = 5 * 60 * 1000; // refresh every 5 minutes

const truncate = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

const formatRelative = (ts) => {
  if (!ts) return "";
  const seconds = Math.floor(Date.now() / 1000 - ts);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

export const MarketNewsWidget = () => {
  const { t } = useI18n();
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const tickerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const fetchNews = async () => {
      try {
        const res = await axios.get(`${API}/market/news?limit=12`);
        if (!cancelled) setNews(res.data.news || []);
      } catch (e) {
        if (!cancelled) setNews([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchNews();
    const id = setInterval(fetchNews, NEWS_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          data-testid="news-widget-trigger"
          className="group flex items-center gap-3 px-4 py-2 border border-[#1E293B] bg-[#0A172A]/70 backdrop-blur-sm hover:border-[#48CAE4]/60 transition-colors max-w-[420px]"
        >
          <div className="relative">
            <Newspaper className="w-5 h-5 text-[#48CAE4]" />
            {news.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
            )}
          </div>
          <div className="flex flex-col leading-tight overflow-hidden text-left">
            <span className="text-[0.6rem] uppercase tracking-[0.18em] text-[#48CAE4]">
              {t("header.news")}
            </span>
            <div
              ref={tickerRef}
              className="font-mono text-[#F8FAFC] text-sm truncate w-[280px]"
              data-testid="news-widget-headline"
            >
              {loading
                ? t("common.loading")
                : news[0]?.headline || t("header.news")}
            </div>
          </div>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[460px] max-h-[480px] overflow-y-auto bg-[#0A172A] border-[#1E293B] text-[#F8FAFC] p-0"
        data-testid="news-widget-popover"
      >
        <div className="px-4 py-3 border-b border-[#1E293B] flex items-center gap-2 sticky top-0 bg-[#0A172A] z-10">
          <Newspaper className="w-4 h-4 text-[#48CAE4]" />
          <span className="text-sm font-semibold tracking-wide">
            {t("header.news")}
          </span>
        </div>
        {loading && (
          <div className="px-4 py-6 text-center text-sm text-[#94A3B8]">
            {t("common.loading")}
          </div>
        )}
        {!loading && news.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-[#94A3B8]">
            —
          </div>
        )}
        {!loading &&
          news.map((n) => (
            <a
              key={n.id ?? n.url}
              href={n.url}
              target="_blank"
              rel="noreferrer noopener"
              data-testid={`news-item-${n.id}`}
              className="block px-4 py-3 border-b border-[#1E293B] hover:bg-[#0F1F36] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#F8FAFC] leading-snug">
                    {truncate(n.headline, 110)}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-[0.65rem] text-[#94A3B8] uppercase tracking-wider">
                    <span className="text-[#48CAE4]">{n.source}</span>
                    <span>·</span>
                    <span>{formatRelative(n.datetime)}</span>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#64748B] mt-0.5 shrink-0" />
              </div>
            </a>
          ))}
      </PopoverContent>
    </Popover>
  );
};

export default MarketNewsWidget;
