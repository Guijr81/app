import { ScrollArea } from "./ui/scroll-area";

const AssetList = ({ assets, selectedAsset, onSelectAsset, categoryLabel }) => {
  const formatSymbol = (symbol) => {
    return symbol.replace("OANDA:", "").replace("BINANCE:", "");
  };

  return (
    <div className="col-span-1 md:col-span-3 h-full overflow-hidden border border-[#1E293B] bg-[#0A172A]/50">
      <div className="p-3 border-b border-[#1E293B]">
        <h3 className="text-sm font-medium text-[#94A3B8]">
          {categoryLabel} - {assets.length} ativos
        </h3>
      </div>
      <ScrollArea className="h-[calc(100%-48px)]">
        <div className="divide-y divide-[#1E293B]">
          {assets.map((asset) => (
            <button
              key={asset.symbol}
              onClick={() => onSelectAsset(asset)}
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
                    {formatSymbol(asset.symbol)}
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
  );
};

export default AssetList;
