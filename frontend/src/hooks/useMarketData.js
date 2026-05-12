import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";

// ====================== DEV LOGGING ======================

// Dev-only logger so production builds don't ship console noise.
const devLog = (...args) => {
  if (process.env.NODE_ENV === "development") console.log(...args);
};
const devWarn = (...args) => {
  if (process.env.NODE_ENV === "development") console.warn(...args);
};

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

const LIVE_UPDATE_INTERVAL_MS = 33; // ~30Hz for smooth motion
const POINT_COMMIT_INTERVAL_MS = 500; // append a new history point every 500ms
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
          devWarn("Error fetching assets:", err);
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
      devWarn("Error fetching quote:", err);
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
        devWarn("Error fetching candles:", err);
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

/**
 * Hook for settling a binary option after the countdown expires
 */
export const useBinarySettle = (token, onBalanceUpdate) => {
  const [loading, setLoading] = useState(false);
  const tokenRef = useRef(token);
  const callbackRef = useRef(onBalanceUpdate);

  useEffect(() => {
    tokenRef.current = token;
    callbackRef.current = onBalanceUpdate;
  }, [token, onBalanceUpdate]);

  const settleBinary = useCallback(async (payload) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/trade/binary/settle`, payload, {
        headers: { Authorization: `Bearer ${tokenRef.current}` },
      });
      callbackRef.current?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      const message = err.response?.data?.detail || "Erro ao liquidar operação";
      toast.error(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { settleBinary, loading };
};

// ====================== LIVE CHART HELPERS ======================

/**
 * Generate smooth price movement that gently converges toward a target price.
 * When a real backend quote arrives, the chart gradually drifts toward it
 * instead of jumping, which preserves the smooth IQ Option feel while still
 * reflecting the real market.
 *
 * Both the drift and the noise are scaled by the actual elapsed time so the
 * behaviour is the same whether this function is called at 1Hz or 30Hz.
 */
const generateSmoothPrice = (currentPrice, targetPrice, lastUpdateTime) => {
  const now = Date.now();
  const timeDelta = Math.max((now - lastUpdateTime) / 1000, 0.001);
  const volatility = currentPrice * SMOOTH_VOLATILITY;
  const noise = (Math.random() - 0.5) * volatility * Math.sqrt(timeDelta);
  const anchor = targetPrice ?? currentPrice;
  // 0.15 per second -> per-tick attenuation. Cap to avoid overshoot on big dt.
  const driftPerSecond = PRICE_CONVERGENCE_FACTOR;
  const driftFactor = 1 - Math.exp(-driftPerSecond * timeDelta);
  const drift = (anchor - currentPrice) * driftFactor;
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
 * Map app symbol to the format Finnhub WebSocket expects.
 * - Stocks: plain ticker (AAPL, MSFT) - already correct
 * - Crypto: "BINANCE:BTCUSDT" - already correct
 * - Forex: "OANDA:EUR_USD" - already correct
 * - Indices (^GSPC) & futures (GC=F): NOT supported on Finnhub WS free tier
 */
const toFinnhubSymbol = (symbol) => symbol;

const isFinnhubWsSupported = (symbol) => {
  if (!symbol) return false;
  if (symbol.startsWith("^")) return false; // indices unsupported on free tier
  if (symbol.includes("=F")) return false; // futures unsupported
  return true;
};

// Fetch the latest backend quote and return its price, or null on failure
const fetchQuotePrice = async (symbol) => {
  try {
    const r = await axios.get(`${API}/market/quote/${encodeURIComponent(symbol)}`);
    return r.data?.price ?? null;
  } catch (err) {
    devWarn("Quote fetch failed:", err?.message);
    return null;
  }
};

// Fetch the WS token from the backend (auth required)
const fetchWsToken = async (authToken) => {
  try {
    const r = await axios.get(`${API}/market/ws-token`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    return r.data?.token ?? null;
  } catch (err) {
    devWarn("Could not fetch WS token, using polling fallback");
    return null;
  }
};

// Extract the latest trade price for the given symbol from a Finnhub WS message
const extractTradePrice = (rawData, symbol) => {
  let msg;
  try {
    msg = JSON.parse(rawData);
  } catch {
    return null;
  }
  if (msg.type !== "trade" || !Array.isArray(msg.data) || msg.data.length === 0) {
    return null;
  }
  const trades = msg.data.filter((t) => t.s === symbol);
  if (trades.length === 0) return null;
  const latest = trades[trades.length - 1];
  return typeof latest.p === "number" && latest.p > 0 ? latest.p : null;
};

/**
 * Hook for live chart data (Finnhub WebSocket + real backend quote polling, IQ Option style)
 */
export const useLiveChart = (symbol, category, isLive, authToken) => {
  const [liveData, setLiveData] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const priceHistoryRef = useRef([]);
  const lastUpdateRef = useRef(Date.now());
  const currentPriceRef = useRef(null);
  const targetPriceRef = useRef(null);
  const authTokenRef = useRef(authToken);

  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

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
      return undefined;
    }

    const fallbackPrice = BASE_PRICES[symbol] || Math.random() * 500 + 50;
    const state = { cancelled: false, hasRealPrice: false };

    const bootstrapChart = (startPrice) => {
      currentPriceRef.current = startPrice;
      targetPriceRef.current = startPrice;
      const history = initializePriceHistory(startPrice);
      priceHistoryRef.current = history;
      setLiveData(history);
      setCurrentPrice(startPrice);
      lastUpdateRef.current = Date.now();
    };

    // addPricePoint runs at 30Hz: updates currentPrice immediately for the neon
    // dot, and only mutates the priceHistory array at a slower commit cadence
    // so React + lightweight-charts stay snappy.
    let lastCommitTime = Date.now();
    const addPricePoint = (price) => {
      setCurrentPrice(price);

      const now = Date.now();
      if (now - lastCommitTime < POINT_COMMIT_INTERVAL_MS) return;
      lastCommitTime = now;

      const newTimeSec = Math.floor(now / 1000);
      const lastEntry = priceHistoryRef.current[priceHistoryRef.current.length - 1];
      const lastTimeSec = lastEntry ? Math.floor(lastEntry.time / 1000) : -1;

      if (lastTimeSec === newTimeSec && lastEntry) {
        // Update the value of the last point in place to keep timeline monotonic
        lastEntry.value = price;
      } else {
        priceHistoryRef.current = [
          ...priceHistoryRef.current.slice(-MAX_PRICE_HISTORY_POINTS),
          { time: now, value: price },
        ];
      }
      setLiveData([...priceHistoryRef.current]);
    };

    // 1) Bootstrap immediately with fallback so chart renders without delay
    bootstrapChart(fallbackPrice);

    // 2) Replace fallback with the real backend quote if it differs significantly
    fetchQuotePrice(symbol).then((realPrice) => {
      if (state.cancelled || !realPrice) return;
      targetPriceRef.current = realPrice;
      const drift = Math.abs(realPrice - fallbackPrice) / fallbackPrice;
      if (drift > 0.02) bootstrapChart(realPrice);
    });

    // 3) Smooth interpolation between current and target price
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

    // 4) Periodically refresh the target price from the backend (REST polling)
    const quoteInterval = setInterval(async () => {
      const p = await fetchQuotePrice(symbol);
      if (!state.cancelled && p) targetPriceRef.current = p;
    }, REAL_PRICE_POLL_INTERVAL_MS);

    // 5) Connect to Finnhub WebSocket for real-time trade ticks
    const handleWsMessage = (event) => {
      const finnhubSymbol = toFinnhubSymbol(symbol);
      const price = extractTradePrice(event.data, finnhubSymbol);
      if (price === null) return;
      targetPriceRef.current = price;
      if (!state.hasRealPrice) {
        state.hasRealPrice = true;
        bootstrapChart(price);
      }
    };

    const setupWebSocket = async () => {
      if (!isFinnhubWsSupported(symbol) || !authTokenRef.current) return;
      const wsToken = await fetchWsToken(authTokenRef.current);
      if (!wsToken || state.cancelled) return;

      try {
        const ws = new WebSocket(`wss://ws.finnhub.io?token=${wsToken}`);
        wsRef.current = ws;
        const finnhubSymbol = toFinnhubSymbol(symbol);

        ws.onopen = () => {
          devLog("[Finnhub WS] connected, subscribing:", finnhubSymbol);
          ws.send(JSON.stringify({ type: "subscribe", symbol: finnhubSymbol }));
        };
        ws.onmessage = handleWsMessage;
        ws.onerror = (e) => devWarn("[Finnhub WS] error, falling back to polling", e);
        ws.onclose = () => devLog("[Finnhub WS] closed");
      } catch (wsError) {
        devWarn("[Finnhub WS] connection failed:", wsError);
      }
    };
    setupWebSocket();

    return () => {
      state.cancelled = true;
      clearInterval(updateInterval);
      clearInterval(quoteInterval);
      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({ type: "unsubscribe", symbol: toFinnhubSymbol(symbol) })
            );
          }
        } catch (cleanupErr) {
          devWarn("[Finnhub WS] cleanup error:", cleanupErr);
        }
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
      devWarn("Error fetching portfolio:", err);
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
      devWarn("Error fetching trades:", err);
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
