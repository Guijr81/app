import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";

// ====================== CONSTANTS ======================

const BASE_PRICES = {
  "BINANCE:BTCUSDT": 95000,
  "BINANCE:ETHUSDT": 3500,
  "BINANCE:BNBUSDT": 600,
  "AAPL": 195,
  "MSFT": 420,
  "GOOGL": 175,
  "GC=F": 2050,
  "^GSPC": 5100,
};

const LIVE_UPDATE_INTERVAL_MS = 1000;
const QUOTE_UPDATE_INTERVAL_MS = 2000;
const REAL_PRICE_POLL_INTERVAL_MS = 3000;
const MAX_PRICE_HISTORY_POINTS = 200;
const INITIAL_HISTORY_POINTS = 60;
const PRICE_VOLATILITY = 0.0003;
const SMOOTH_VOLATILITY = 0.0002;
const PRICE_CONVERGENCE_FACTOR = 0.15;

// ====================== HOOKS ======================

/**
 * Hook for fetching assets by category
 */
export const useAssets = (category) => {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!category) return;

    let isMounted = true;
    
    const fetchAssets = async () => {
      setLoading(true);
      try {
        const response = await axios.get(`${API}/market/assets/${category}`);
        if (isMounted) {
          setAssets(response.data.assets);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Error fetching assets:", err);
          toast.error("Erro ao carregar ativos");
          setAssets([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAssets();

    return () => {
      isMounted = false;
    };
  }, [category]);

  return { assets, loading };
};

/**
 * Hook for fetching quote data
 */
export const useQuote = (symbol, isLive = false) => {
  const [quote, setQuote] = useState(null);
  const intervalRef = useRef(null);
  const symbolRef = useRef(symbol);

  // Keep ref in sync
  useEffect(() => {
    symbolRef.current = symbol;
  }, [symbol]);

  const fetchQuote = useCallback(async () => {
    const currentSymbol = symbolRef.current;
    if (!currentSymbol) return;
    
    try {
      const response = await axios.get(
        `${API}/market/quote/${encodeURIComponent(currentSymbol)}`
      );
      setQuote(response.data);
    } catch (err) {
      console.error("Error fetching quote:", err);
    }
  }, []);

  useEffect(() => {
    if (symbol) {
      fetchQuote();
    }
  }, [symbol, fetchQuote]);

  // Live updates
  useEffect(() => {
    if (isLive && symbol) {
      intervalRef.current = setInterval(fetchQuote, QUOTE_UPDATE_INTERVAL_MS);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isLive, symbol, fetchQuote]);

  return { quote, refetch: fetchQuote };
};

/**
 * Hook for fetching candle data (non-live only)
 */
export const useCandles = (symbol, resolution, isLive = false) => {
  const [candles, setCandles] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!symbol || isLive) {
      return;
    }

    let isMounted = true;

    const fetchCandles = async () => {
      setLoading(true);
      try {
        const response = await axios.get(
          `${API}/market/candles/${encodeURIComponent(symbol)}?resolution=${resolution}`
        );
        if (isMounted) {
          setCandles(response.data.candles);
        }
      } catch (err) {
        console.error("Error fetching candles:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchCandles();

    return () => {
      isMounted = false;
    };
  }, [symbol, resolution, isLive]);

  return { candles, loading, setCandles };
};

/**
 * Hook for trading operations
 */
export const useTrading = (token, onBalanceUpdate) => {
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(token);
  const callbackRef = useRef(onBalanceUpdate);

  // Keep refs in sync
  useEffect(() => {
    tokenRef.current = token;
    callbackRef.current = onBalanceUpdate;
  }, [token, onBalanceUpdate]);

  const executeTrade = useCallback(async (tradeData) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/trade`, tradeData, {
        headers: { Authorization: `Bearer ${tokenRef.current}` },
      });
      toast.success(response.data.message);
      callbackRef.current?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      const message = err.response?.data?.detail || "Erro ao executar ordem";
      toast.error(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { executeTrade, loading };
};

/**
 * Hook for wallet operations
 */
export const useWallet = (token, onBalanceUpdate) => {
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(token);
  const callbackRef = useRef(onBalanceUpdate);

  // Keep refs in sync
  useEffect(() => {
    tokenRef.current = token;
    callbackRef.current = onBalanceUpdate;
  }, [token, onBalanceUpdate]);

  const deposit = useCallback(async (method, amount) => {
    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/wallet/deposit`,
        { method, amount },
        { headers: { Authorization: `Bearer ${tokenRef.current}` } }
      );
      toast.success(response.data.message);
      callbackRef.current?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      const message = err.response?.data?.detail || "Erro ao depositar";
      toast.error(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const withdraw = useCallback(async (amount) => {
    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/wallet/withdraw`,
        { method: "pix", amount },
        { headers: { Authorization: `Bearer ${tokenRef.current}` } }
      );
      toast.success(response.data.message);
      callbackRef.current?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      const message = err.response?.data?.detail || "Erro ao sacar";
      toast.error(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { deposit, withdraw, loading };
};

// ====================== LIVE CHART HELPERS ======================

/**
 * Generate smooth price movement that gently converges toward a target price.
 * When a real backend quote arrives, the chart gradually drifts toward it
 * instead of jumping, which preserves the smooth IQ Option feel while still
 * reflecting the real market.
 */
const generateSmoothPrice = (currentPrice, targetPrice, lastUpdateTime) => {
  const now = Date.now();
  const timeDelta = (now - lastUpdateTime) / 1000;
  const volatility = currentPrice * SMOOTH_VOLATILITY;
  const noise = (Math.random() - 0.5) * volatility * Math.sqrt(timeDelta);
  const anchor = targetPrice ?? currentPrice;
  const drift = (anchor - currentPrice) * PRICE_CONVERGENCE_FACTOR;
  return currentPrice + drift + noise;
};

/**
 * Initialize price history with smooth data
 */
const initializePriceHistory = (basePrice) => {
  const history = [];
  let price = basePrice;
  const now = Date.now();
  
  for (let i = INITIAL_HISTORY_POINTS; i >= 0; i--) {
    const time = now - (i * 1000);
    const volatility = price * PRICE_VOLATILITY;
    price = price + (Math.random() - 0.5) * volatility;
    history.push({ time, value: price });
  }
  
  return history;
};

/**
 * Get WebSocket URL based on category
 */
const getWebSocketUrl = (category) => {
  const urls = {
    crypto: "wss://socket.massive.com/crypto",
    forex: "wss://socket.massive.com/forex",
    stocks: "wss://socket.massive.com/stocks",
  };
  return urls[category] || urls.stocks;
};

/**
 * Hook for live chart data (WebSocket-based + real backend quote polling, IQ Option style)
 */
export const useLiveChart = (symbol, category, isLive) => {
  const [liveData, setLiveData] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const priceHistoryRef = useRef([]);
  const lastUpdateRef = useRef(Date.now());
  const currentPriceRef = useRef(null);
  const targetPriceRef = useRef(null);

  useEffect(() => {
    if (!isLive || !symbol) {
      // Clean up when not live
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      setLiveData([]);
      return;
    }

    const fallbackPrice = BASE_PRICES[symbol] || Math.random() * 500 + 50;
    let cancelled = false;

    // Helper to bootstrap chart with a given starting price
    const bootstrapChart = (startPrice) => {
      currentPriceRef.current = startPrice;
      targetPriceRef.current = startPrice;
      const history = initializePriceHistory(startPrice);
      priceHistoryRef.current = history;
      setLiveData(history);
      setCurrentPrice(startPrice);
      lastUpdateRef.current = Date.now();
    };

    // Bootstrap immediately with fallback so chart renders without delay
    bootstrapChart(fallbackPrice);

    // Then fetch the real price and re-bootstrap if very different (>2%)
    const bootstrapWithRealPrice = async () => {
      try {
        const response = await axios.get(
          `${API}/market/quote/${encodeURIComponent(symbol)}`
        );
        const realPrice = response.data?.price;
        if (!cancelled && realPrice) {
          targetPriceRef.current = realPrice;
          const drift = Math.abs(realPrice - fallbackPrice) / fallbackPrice;
          if (drift > 0.02) {
            bootstrapChart(realPrice);
          }
        }
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Initial quote fetch failed:", err?.message);
        }
      }
    };
    bootstrapWithRealPrice();

    // Add new price point
    const addPricePoint = (price) => {
      const now = Date.now();
      const newTime = Math.floor(now / 1000);

      // Check for duplicate timestamps
      const existingTimes = new Set(
        priceHistoryRef.current.map((p) => Math.floor(p.time / 1000))
      );

      if (!existingTimes.has(newTime)) {
        const newPoint = { time: now, value: price };
        priceHistoryRef.current = [
          ...priceHistoryRef.current.slice(-MAX_PRICE_HISTORY_POINTS),
          newPoint,
        ];
        setLiveData([...priceHistoryRef.current]);
      }
      setCurrentPrice(price);
    };

    // Smooth update interval - gently converges to target (real) price
    const updateInterval = setInterval(() => {
      const newPrice = generateSmoothPrice(
        currentPriceRef.current,
        targetPriceRef.current,
        lastUpdateRef.current
      );
      currentPriceRef.current = newPrice;
      lastUpdateRef.current = Date.now();
      addPricePoint(newPrice);
    }, LIVE_UPDATE_INTERVAL_MS);

    // Poll real backend quote to anchor the chart on real market data
    const pollRealQuote = async () => {
      try {
        const response = await axios.get(
          `${API}/market/quote/${encodeURIComponent(symbol)}`
        );
        if (!cancelled && response.data?.price) {
          targetPriceRef.current = response.data.price;
        }
      } catch (err) {
        // Ignore transient errors - simulation keeps chart moving
        if (process.env.NODE_ENV === "development") {
          console.warn("Quote poll failed:", err?.message);
        }
      }
    };
    const quoteInterval = setInterval(pollRealQuote, REAL_PRICE_POLL_INTERVAL_MS);

    // Try WebSocket connection (optional real-time feed)
    try {
      const wsUrl = getWebSocketUrl(category);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (process.env.NODE_ENV === "development") {
          console.log("WebSocket connected:", wsUrl);
        }
        ws.send(JSON.stringify({ action: "subscribe", symbol }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.price && data.symbol === symbol) {
            targetPriceRef.current = data.price;
          }
        } catch (parseError) {
          if (process.env.NODE_ENV === "development") {
            console.warn("WebSocket message parse error:", parseError);
          }
        }
      };

      ws.onerror = () => {
        if (process.env.NODE_ENV === "development") {
          console.log("WebSocket not available, using quote polling");
        }
      };
    } catch (wsError) {
      if (process.env.NODE_ENV === "development") {
        console.warn("WebSocket connection failed:", wsError);
      }
    }

    return () => {
      cancelled = true;
      clearInterval(updateInterval);
      clearInterval(quoteInterval);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [isLive, symbol, category]);

  return { liveData, currentPrice };
};

/**
 * Hook for portfolio/acquired assets
 */
export const usePortfolio = (token) => {
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const fetchPortfolio = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;
    
    setLoading(true);
    try {
      const response = await axios.get(`${API}/portfolio`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      setPositions(response.data.positions || []);
    } catch (err) {
      console.error("Error fetching portfolio:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchPortfolio();
    }
  }, [token, fetchPortfolio]);

  return { positions, loading, refetch: fetchPortfolio };
};

/**
 * Hook for trade history
 */
export const useTradeHistory = (token) => {
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const fetchTrades = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) return;

    setLoading(true);
    try {
      const response = await axios.get(`${API}/trades`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      setTrades(response.data.trades || []);
    } catch (err) {
      console.error("Error fetching trades:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchTrades();
    }
  }, [token, fetchTrades]);

  return { trades, loading, refetch: fetchTrades };
};
