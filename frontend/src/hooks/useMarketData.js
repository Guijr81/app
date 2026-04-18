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

// Hook for fetching candle data
export const useCandles = (symbol, resolution, isLive = false) => {
  const [candles, setCandles] = useState([]);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef(null);

  const fetchCandles = useCallback(async () => {
    if (!symbol) return;
    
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
  }, [symbol, resolution]);

  useEffect(() => {
    fetchCandles();
  }, [fetchCandles]);

  // Live updates every 2 seconds
  useEffect(() => {
    if (isLive && symbol) {
      intervalRef.current = setInterval(fetchCandles, 2000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isLive, symbol, fetchCandles]);

  return { candles, loading };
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
