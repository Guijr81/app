import { useEffect, useRef, useCallback, useMemo, useState } from "react";
import { createChart } from "lightweight-charts";

// Chart configuration for IQ Option style
const CHART_CONFIG = {
  layout: {
    background: { color: "transparent" },
    textColor: "#64748B",
    fontSize: 11,
  },
  grid: {
    vertLines: { visible: false },
    horzLines: { color: "#1E293B", style: 2 },
  },
  crosshair: {
    mode: 0,
    vertLine: {
      visible: false,
    },
    horzLine: {
      visible: true,
      color: "#48CAE4",
      width: 1,
      style: 2,
      labelBackgroundColor: "#023E8A",
    },
  },
  rightPriceScale: {
    borderVisible: false,
    scaleMargins: { top: 0.1, bottom: 0.1 },
    textColor: "#64748B",
  },
  timeScale: {
    visible: false,
    borderVisible: false,
  },
  localization: {
    locale: "en-US",
  },
  handleScroll: false,
  handleScale: false,
};

const CANDLESTICK_CONFIG = {
  upColor: "#10B981",
  downColor: "#F43F5E",
  borderDownColor: "#F43F5E",
  borderUpColor: "#10B981",
  wickDownColor: "#F43F5E",
  wickUpColor: "#10B981",
};

// Line series config for live chart (IQ Option style)
const LINE_CONFIG = {
  color: "#48CAE4",
  lineWidth: 2,
  crosshairMarkerVisible: false,
  lastValueVisible: true,
  priceLineVisible: true,
  priceLineColor: "#48CAE4",
  priceLineWidth: 1,
  priceLineStyle: 2,
};

// Area fill config
const AREA_CONFIG = {
  topColor: "rgba(72, 202, 228, 0.3)",
  bottomColor: "rgba(72, 202, 228, 0.0)",
  lineColor: "#48CAE4",
  lineWidth: 2,
  crosshairMarkerVisible: false,
  lastValueVisible: true,
  priceLineVisible: true,
  priceLineColor: "#48CAE4",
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

// Format line data for live chart (using UTC timestamp)
const formatLineData = (data) => {
  return data.map((point) => ({
    time: Math.floor(point.time / 1000), // Convert to seconds (integer)
    value: point.value,
  }));
};

// Standard chart component (for historical data)
export const PriceChart = ({ candles, loading }) => {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);

  const handleResize = useCallback(() => {
    if (chartContainerRef.current && chartRef.current) {
      chartRef.current.applyOptions({
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight,
      });
    }
  }, []);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      ...CHART_CONFIG,
      timeScale: {
        ...CHART_CONFIG.timeScale,
        visible: true,
        borderColor: "#1E293B",
        timeVisible: true,
        secondsVisible: false,
      },
      localization: {
        locale: "en-US",
      },
    });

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
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0A172A]/80 z-10">
          <div className="w-8 h-8 border-2 border-[#48CAE4] border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
      <div ref={chartContainerRef} className="w-full h-full" />
    </div>
  );
};

// Live chart component (IQ Option style - smooth line + neon tip)
export const LiveChart = ({ liveData, currentPrice }) => {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const isInitializedRef = useRef(false);
  const [tipPos, setTipPos] = useState(null); // {x, y} for the neon dot overlay
  const lastCommittedTimeRef = useRef(null);

  const handleResize = useCallback(() => {
    if (chartContainerRef.current && chartRef.current) {
      chartRef.current.applyOptions({
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight,
      });
    }
  }, []);

  // Initialize chart once
  useEffect(() => {
    if (!chartContainerRef.current || isInitializedRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      ...CHART_CONFIG,
      timeScale: {
        ...CHART_CONFIG.timeScale,
        visible: true,
        borderVisible: true,
        borderColor: "#1E293B",
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 5,
        barSpacing: 8,
        fixLeftEdge: false,
        fixRightEdge: false,
      },
      localization: {
        locale: "pt-BR",
        timeFormatter: (time) => {
          const date = new Date(time * 1000);
          const hh = String(date.getHours()).padStart(2, "0");
          const mm = String(date.getMinutes()).padStart(2, "0");
          const ss = String(date.getSeconds()).padStart(2, "0");
          return `${hh}:${mm}:${ss}`;
        },
      },
    });
    const areaSeries = chart.addAreaSeries(AREA_CONFIG);

    chartRef.current = chart;
    seriesRef.current = areaSeries;
    isInitializedRef.current = true;

    window.addEventListener("resize", handleResize);
    handleResize();

    return () => {
      window.removeEventListener("resize", handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = null;
        isInitializedRef.current = false;
      }
    };
  }, [handleResize]);

  // Update committed history when liveData changes (low frequency)
  useEffect(() => {
    if (!seriesRef.current || !liveData || liveData.length === 0) return;

    const sortedData = [...liveData]
      .sort((a, b) => a.time - b.time)
      .filter((item, index, arr) => {
        if (index === 0) return true;
        return Math.floor(item.time / 1000) !== Math.floor(arr[index - 1].time / 1000);
      });

    const formattedData = sortedData.map((point) => ({
      time: Math.floor(point.time / 1000),
      value: point.value,
    }));

    if (formattedData.length > 0) {
      seriesRef.current.setData(formattedData);
      lastCommittedTimeRef.current = formattedData[formattedData.length - 1].time;
      if (chartRef.current) {
        chartRef.current.timeScale().scrollToRealTime();
      }
    }
  }, [liveData]);

  // High-frequency (~30Hz) tip update: in-place series.update() + neon dot position
  useEffect(() => {
    if (!seriesRef.current || !chartRef.current || currentPrice == null) return;

    const lastCommitted = lastCommittedTimeRef.current;
    if (lastCommitted == null) return;

    // Use the committed second; lightweight-charts requires monotonic non-decreasing time
    seriesRef.current.update({ time: lastCommitted, value: currentPrice });

    // Compute pixel coordinates for the neon tip
    try {
      const y = seriesRef.current.priceToCoordinate(currentPrice);
      // Right edge is where the last point sits because we scrollToRealTime()
      const container = chartContainerRef.current;
      const rightX = container ? container.clientWidth - 8 : 0;
      if (typeof y === "number" && !isNaN(y)) {
        setTipPos({ x: rightX, y });
      }
    } catch (_) {
      // ignore coordinate errors during initial mount
    }
  }, [currentPrice]);

  // Memoize current price display
  const priceDisplay = useMemo(() => {
    if (!currentPrice) return null;
    return currentPrice.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: currentPrice < 1 ? 6 : 2,
    });
  }, [currentPrice]);

  return (
    <div className="relative w-full h-full min-h-[300px]">
      {/* Current price indicator */}
      {priceDisplay && (
        <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
          <span className="w-2 h-2 bg-[#10B981] rounded-full animate-pulse"></span>
          <span className="text-[#48CAE4] font-mono text-sm font-bold">
            {priceDisplay}
          </span>
        </div>
      )}
      <div ref={chartContainerRef} className="w-full h-full" />

      {/* Neon glowing dot at the line tip */}
      {tipPos && (
        <div
          data-testid="live-chart-tip"
          className="pointer-events-none absolute z-20"
          style={{
            left: `${tipPos.x - 7}px`,
            top: `${tipPos.y - 7}px`,
            width: "14px",
            height: "14px",
            transition: "top 90ms linear, left 90ms linear",
          }}
        >
          <span
            className="absolute inset-0 rounded-full animate-ping"
            style={{
              background: "rgba(72, 202, 228, 0.55)",
              boxShadow: "0 0 18px rgba(72,202,228,0.85)",
            }}
          />
          <span
            className="absolute inset-[3px] rounded-full"
            style={{
              background: "#48CAE4",
              boxShadow:
                "0 0 8px rgba(72,202,228,1), 0 0 18px rgba(72,202,228,0.85), 0 0 30px rgba(34,211,238,0.7)",
            }}
          />
        </div>
      )}
    </div>
  );
};

export default PriceChart;
