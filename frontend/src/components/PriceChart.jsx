import { useEffect, useRef, useCallback } from "react";
import { createChart } from "lightweight-charts";

// Chart configuration constants
const CHART_CONFIG = {
  layout: {
    background: { color: "transparent" },
    textColor: "#94A3B8",
  },
  grid: {
    vertLines: { color: "#1E293B" },
    horzLines: { color: "#1E293B" },
  },
  crosshair: {
    mode: 1,
    vertLine: {
      color: "#48CAE4",
      width: 1,
      style: 2,
      labelBackgroundColor: "#023E8A",
    },
    horzLine: {
      color: "#48CAE4",
      width: 1,
      style: 2,
      labelBackgroundColor: "#023E8A",
    },
  },
  rightPriceScale: {
    borderColor: "#1E293B",
    scaleMargins: { top: 0.1, bottom: 0.1 },
  },
  timeScale: {
    borderColor: "#1E293B",
    timeVisible: true,
    secondsVisible: false,
  },
  localization: {
    locale: "pt-BR",
    dateFormat: "dd/MM/yyyy",
  },
  handleScroll: {
    mouseWheel: true,
    pressedMouseMove: true,
    horzTouchDrag: true,
    vertTouchDrag: true,
  },
  handleScale: {
    mouseWheel: true,
    pinch: true,
    axisPressedMouseMove: true,
  },
};

const CANDLESTICK_CONFIG = {
  upColor: "#10B981",
  downColor: "#F43F5E",
  borderDownColor: "#F43F5E",
  borderUpColor: "#10B981",
  wickDownColor: "#F43F5E",
  wickUpColor: "#10B981",
};

// Format candle data for chart
const formatCandleData = (candles) => {
  return candles.map((candle) => ({
    time: candle.time,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  }));
};

// Loading overlay component
const LoadingOverlay = () => (
  <div className="absolute inset-0 flex items-center justify-center bg-[#0A172A]/80 z-10">
    <div className="w-8 h-8 border-2 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
  </div>
);

const PriceChart = ({ candles, loading }) => {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);

  // Handle window resize
  const handleResize = useCallback(() => {
    if (chartContainerRef.current && chartRef.current) {
      chartRef.current.applyOptions({
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight,
      });
    }
  }, []);

  // Initialize chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, CHART_CONFIG);
    const candlestickSeries = chart.addCandlestickSeries(CANDLESTICK_CONFIG);

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    window.addEventListener("resize", handleResize);
    handleResize();

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [handleResize]);

  // Update chart data
  useEffect(() => {
    if (!seriesRef.current || !candles || candles.length === 0) return;

    const formattedData = formatCandleData(candles);
    seriesRef.current.setData(formattedData);

    if (chartRef.current) {
      chartRef.current.timeScale().fitContent();
    }
  }, [candles]);

  return (
    <div className="relative w-full h-full min-h-[300px]">
      {loading && <LoadingOverlay />}
      <div ref={chartContainerRef} className="w-full h-full" />
    </div>
  );
};

export default PriceChart;
