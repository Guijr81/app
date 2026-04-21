import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";

// Hook for fetching assets by category
export const useAssets = (category) => {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAssets = useCallback(async () => {
    if (!category) return;
    
    setLoading(true);
    try {
      const response = await axios.get(`${API}/market/assets/${category}`);
      setAssets(response.data.assets);
    } catch (err) {
      console.error("Error fetching assets:", err);
      toast.error("Erro ao carregar ativos");
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  return { assets, loading };
};

// Hook for fetching quote data
export const useQuote = (symbol, isLive = false) => {
  const [quote, setQuote] = useState(null);
  const intervalRef = useRef(null);

  const fetchQuote = useCallback(async () => {
    if (!symbol) return;
    
    try {
      const response = await axios.get(
        `${API}/market/quote/${encodeURIComponent(symbol)}`
      );
      setQuote(response.data);
    } catch (err) {
      console.error("Error fetching quote:", err);
    }
  }, [symbol]);

  useEffect(() => {
    fetchQuote();
  }, [fetchQuote]);

  // Live updates every 2 seconds
  useEffect(() => {
    if (isLive && symbol) {
      intervalRef.current = setInterval(fetchQuote, 2000);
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

// Hook for fetching candle data (non-live only)
export const useCandles = (symbol, resolution, isLive = false) => {
  const [candles, setCandles] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchCandles = useCallback(async () => {
    if (!symbol || isLive) return;
    
    setLoading(true);
    try {
      const response = await axios.get(
        `${API}/market/candles/${encodeURIComponent(symbol)}?resolution=${resolution}`
      );
      setCandles(response.data.candles);
    } catch (err) {
      console.error("Error fetching candles:", err);
    } finally {
      setLoading(false);
    }
  }, [symbol, resolution, isLive]);

  useEffect(() => {
    if (!isLive) {
      fetchCandles();
    }
  }, [fetchCandles, isLive]);

  return { candles, loading, setCandles };
};

// Hook for trading operations
export const useTrading = (token, onBalanceUpdate) => {
  const [loading, setLoading] = useState(false);

  const executeTrade = useCallback(async (tradeData) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/trade`, tradeData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success(response.data.message);
      onBalanceUpdate?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      const message = err.response?.data?.detail || "Erro ao executar ordem";
      toast.error(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [token, onBalanceUpdate]);

  return { executeTrade, loading };
};

// Hook for wallet operations
export const useWallet = (token, onBalanceUpdate) => {
  const [loading, setLoading] = useState(false);

  const deposit = useCallback(async (method, amount) => {
    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/wallet/deposit`,
        { method, amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(response.data.message);
      onBalanceUpdate?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao depositar");
      throw err;
    } finally {
      setLoading(false);
    }
  }, [token, onBalanceUpdate]);

  const withdraw = useCallback(async (amount) => {
    setLoading(true);
    try {
      const response = await axios.post(
        `${API}/wallet/withdraw`,
        { method: "pix", amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(response.data.message);
      onBalanceUpdate?.(response.data.new_balance);
      return response.data;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao sacar");
      throw err;
    } finally {
      setLoading(false);
    }
  }, [token, onBalanceUpdate]);

  return { deposit, withdraw, loading };
};

// WebSocket hook for live chart data (IQ Option style)
export const useLiveChart = (symbol, category, isLive) => {
  const [liveData, setLiveData] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const priceHistoryRef = useRef([]);
  const lastUpdateRef = useRef(Date.now());

  // Get WebSocket URL based on category
  const getWsUrl = useCallback(() => {
    if (category === "crypto") return "wss://socket.massive.com/crypto";
    if (category === "forex") return "wss://socket.massive.com/forex";
    return "wss://socket.massive.com/stocks";
  }, [category]);

  // Generate smooth price movement (simulated when WebSocket not available)
  const generateSmoothPrice = useCallback((basePrice) => {
    const now = Date.now();
    const timeDelta = (now - lastUpdateRef.current) / 1000;
    lastUpdateRef.current = now;

    // Smooth random walk
    const volatility = basePrice * 0.0002; // 0.02% volatility per tick
    const change = (Math.random() - 0.5) * volatility * Math.sqrt(timeDelta);
    
    return basePrice + change;
  }, []);

  // Initialize price history with smooth data
  const initializePriceHistory = useCallback((basePrice) => {
    const history = [];
    let price = basePrice;
    const now = Date.now();
    
    // Generate 60 points of historical data (1 per second)
    for (let i = 60; i >= 0; i--) {
      const time = now - (i * 1000); // 1 second intervals
      const volatility = price * 0.0003;
      price = price + (Math.random() - 0.5) * volatility;
      history.push({ time, value: price });
    }
    
    priceHistoryRef.current = history;
    return history;
  }, []);

  // Add new price point smoothly
  const addPricePoint = useCallback((price) => {
    const now = Date.now();
    const newPoint = { time: now, value: price };
    
    // Keep only unique timestamps (1 second granularity)
    const existingTimes = new Set(priceHistoryRef.current.map(p => Math.floor(p.time / 1000)));
    const newTime = Math.floor(now / 1000);
    
    if (!existingTimes.has(newTime)) {
      priceHistoryRef.current = [...priceHistoryRef.current.slice(-200), newPoint];
      setLiveData([...priceHistoryRef.current]);
    }
    setCurrentPrice(price);
  }, []);

  useEffect(() => {
    if (!isLive || !symbol) {
      // Clean up when not live
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      setLiveData([]);
      return;
    }

    // Base prices for simulation
    const basePrices = {
      "BINANCE:BTCUSDT": 95000,
      "BINANCE:ETHUSDT": 3500,
      "BINANCE:BNBUSDT": 600,
      "AAPL": 195,
      "MSFT": 420,
      "GOOGL": 175,
      "GC=F": 2050,
      "^GSPC": 5100,
    };

    const basePrice = basePrices[symbol] || Math.random() * 500 + 50;
    let currentPriceValue = basePrice;

    // Initialize with historical data
    const history = initializePriceHistory(basePrice);
    setLiveData(history);
    setCurrentPrice(basePrice);

    // Smooth update interval (1 update per second for clean timestamps)
    const updateInterval = setInterval(() => {
      currentPriceValue = generateSmoothPrice(currentPriceValue);
      addPricePoint(currentPriceValue);
    }, 1000); // Update every 1 second for clean timestamps

    // Try to connect to WebSocket
    try {
      const wsUrl = getWsUrl();
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connected:", wsUrl);
        // Subscribe to symbol
        ws.send(JSON.stringify({ action: "subscribe", symbol }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.price && data.symbol === symbol) {
            currentPriceValue = data.price;
          }
        } catch (e) {
          // Ignore parse errors
        }
      };

      ws.onerror = () => {
        // WebSocket not available, continue with simulation
        console.log("WebSocket not available, using simulation");
      };

      ws.onclose = () => {
        // Will continue with simulation
      };
    } catch (e) {
      // WebSocket not supported, continue with simulation
    }

    return () => {
      clearInterval(updateInterval);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [isLive, symbol, category, getWsUrl, initializePriceHistory, generateSmoothPrice, addPricePoint]);

  return { liveData, currentPrice };
};

// Hook for portfolio/acquired assets
export const usePortfolio = (token) => {
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchPortfolio = useCallback(async () => {
    if (!token) return;
    
    setLoading(true);
    try {
      const response = await axios.get(`${API}/portfolio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPositions(response.data.positions || []);
    } catch (err) {
      console.error("Error fetching portfolio:", err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  return { positions, loading, refetch: fetchPortfolio };
};
