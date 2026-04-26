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
      return;
    }

    const fallbackPrice = BASE_PRICES[symbol] || Math.random() * 500 + 50;
    let cancelled = false;
    let hasRealPrice = false;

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

    // Connect to Finnhub WebSocket for real-time trade ticks
    // Protocol: https://finnhub.io/docs/api/websocket-trades
    //   -> subscribe:   {"type":"subscribe","symbol":"AAPL"}
    //   <- trade event: {"type":"trade","data":[{"p":price,"s":"AAPL","t":timestamp,"v":volume}, ...]}
    //   <- ping keepalive: {"type":"ping"}
    const connectFinnhubWs = async () => {
      if (!isFinnhubWsSupported(symbol) || !authTokenRef.current) return;

      let wsToken;
      try {
        const tokenRes = await axios.get(`${API}/market/ws-token`, {
          headers: { Authorization: `Bearer ${authTokenRef.current}` },
        });
        wsToken = tokenRes.data?.token;
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.warn("Could not fetch WS token, using polling fallback");
        }
        return;
      }
      if (!wsToken || cancelled) return;

      try {
        const ws = new WebSocket(`wss://ws.finnhub.io?token=${wsToken}`);
        wsRef.current = ws;
        const finnhubSymbol = toFinnhubSymbol(symbol);

        ws.onopen = () => {
          if (process.env.NODE_ENV === "development") {
            console.log("[Finnhub WS] connected, subscribing:", finnhubSymbol);
          }
          ws.send(JSON.stringify({ type: "subscribe", symbol: finnhubSymbol }));
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "trade" && Array.isArray(msg.data) && msg.data.length > 0) {
              // Use the latest trade for our symbol
              const trades = msg.data.filter((t) => t.s === finnhubSymbol);
              if (trades.length > 0) {
                const latest = trades[trades.length - 1];
                if (typeof latest.p === "number" && latest.p > 0) {
                  targetPriceRef.current = latest.p;
                  // First real price: re-seed history so the chart starts at real market level
                  // instead of drifting in from the stale BASE_PRICE fallback.
                  if (!hasRealPrice) {
                    hasRealPrice = true;
                    bootstrapChart(latest.p);
                  }
                }
              }
            }
            // "ping" messages are keepalives - no action needed
          } catch (parseError) {
            if (process.env.NODE_ENV === "development") {
              console.warn("[Finnhub WS] parse error:", parseError);
            }
          }
        };

        ws.onerror = (e) => {
          if (process.env.NODE_ENV === "development") {
            console.warn("[Finnhub WS] error, falling back to polling", e);
          }
        };

        ws.onclose = () => {
          if (process.env.NODE_ENV === "development") {
            console.log("[Finnhub WS] closed");
          }
        };
      } catch (wsError) {
        if (process.env.NODE_ENV === "development") {
          console.warn("[Finnhub WS] connection failed:", wsError);
        }
      }
    };
    connectFinnhubWs();

    return () => {
      cancelled = true;
      clearInterval(updateInterval);
      clearInterval(quoteInterval);
      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({ type: "unsubscribe", symbol: toFinnhubSymbol(symbol) })
            );
          }
        } catch (_) {
          // ignore cleanup errors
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
