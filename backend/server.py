from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from supabase import create_client, Client
import os
import logging
from pathlib import Path
from pydantic import BaseModel
from typing import Dict, Any, Optional, List
import uuid
from datetime import datetime, timezone, timedelta
import finnhub
import bcrypt
import re
import html as html_lib
import time as time_module
import feedparser
from jose import JWTError, jwt
import random  # noqa: S311  used only for non-security mock market data

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# ====================== CONFIGURATION ======================

SUPABASE_URL = os.environ.get('SUPABASE_URL')
SUPABASE_KEY = os.environ.get('SUPABASE_KEY')
FINNHUB_API_KEY = os.environ.get('FINNHUB_API_KEY', '')
JWT_SECRET = os.environ.get('JWT_SECRET', 'tradewinner-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24 * 7

# Initialize clients
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
finnhub_client = finnhub.Client(api_key=FINNHUB_API_KEY) if FINNHUB_API_KEY else None

# Create FastAPI app and router
app = FastAPI(title="Trade Winner API")
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ====================== MODELS ======================

class UserCreate(BaseModel):
    name: str
    username: str
    cpf: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    token: str
    user: Dict[str, Any]

class TradeRequest(BaseModel):
    symbol: str
    asset_type: str
    quantity: float
    price: float
    action: str
    # Optional day-trade metadata
    mode: Optional[str] = None  # "binary" | "cfd"
    expiry_seconds: Optional[int] = None  # for binary options
    take_profit: Optional[float] = None  # for CFD
    stop_loss: Optional[float] = None  # for CFD

class DepositRequest(BaseModel):
    method: str
    amount: float

class WithdrawRequest(BaseModel):
    method: str = "pix"
    amount: float

# ====================== AUTH HELPERS ======================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str, email: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_jwt_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido")

def extract_token_from_request(request: Request) -> str:
    """Extract session token from cookies or Authorization header."""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    return session_token

async def get_current_user(request: Request) -> Dict[str, Any]:
    """Get current authenticated user from request."""
    session_token = extract_token_from_request(request)
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    
    try:
        payload = decode_jwt_token(session_token)
        result = supabase.table("users").select("*").eq("user_id", payload["user_id"]).execute()
        
        if result.data and len(result.data) > 0:
            user = result.data[0]
            user.pop("password_hash", None)
            return user
    except Exception as e:
        logger.error(f"Auth error: {e}")
    
    raise HTTPException(status_code=401, detail="Sessão inválida")

# ====================== USER VALIDATION HELPERS ======================

def check_user_exists(field: str, value: str, error_message: str):
    """Check if a user with given field value exists."""
    result = supabase.table("users").select("*").eq(field, value).execute()
    if result.data and len(result.data) > 0:
        raise HTTPException(status_code=400, detail=error_message)

def create_user_document(user_data: UserCreate, user_id: str) -> Dict[str, Any]:
    """Create a user document for database insertion."""
    return {
        "user_id": user_id,
        "name": user_data.name,
        "username": user_data.username,
        "cpf": user_data.cpf,
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "balance": 10000.0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }

# ====================== AUTH ROUTES ======================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Validate unique fields
    check_user_exists("email", user_data.email, "Email já cadastrado")
    check_user_exists("cpf", user_data.cpf, "CPF já cadastrado")
    check_user_exists("username", user_data.username, "Usuário já existe")
    
    # Create user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = create_user_document(user_data, user_id)
    supabase.table("users").insert(user_doc).execute()
    
    # Generate token and response
    token = create_jwt_token(user_id, user_data.email)
    user_response = {k: v for k, v in user_doc.items() if k != "password_hash"}
    
    return TokenResponse(token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin, response: Response):
    result = supabase.table("users").select("*").eq("email", credentials.email).execute()
    
    if not result.data or len(result.data) == 0:
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    user = result.data[0]
    
    if not verify_password(credentials.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Email ou senha incorretos")
    
    token = create_jwt_token(user["user_id"], user["email"])
    
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=JWT_EXPIRATION_HOURS * 3600,
        path="/"
    )
    
    user_response = {k: v for k, v in user.items() if k != "password_hash"}
    return TokenResponse(token=token, user=user_response)

@api_router.get("/auth/me")
async def get_me(user: Dict = Depends(get_current_user)):
    return user

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logout realizado com sucesso"}

# ====================== MARKET DATA CONSTANTS ======================

ASSET_LISTS = {
    "forex": [
        "OANDA:EUR_USD", "OANDA:GBP_USD", "OANDA:USD_JPY", "OANDA:USD_CHF", "OANDA:AUD_USD",
        "OANDA:NZD_USD", "OANDA:USD_CAD", "OANDA:EUR_GBP", "OANDA:EUR_JPY", "OANDA:GBP_JPY",
        "OANDA:EUR_CHF", "OANDA:AUD_JPY", "OANDA:EUR_AUD", "OANDA:GBP_AUD", "OANDA:EUR_CAD",
        "OANDA:GBP_CAD", "OANDA:AUD_CAD", "OANDA:NZD_JPY", "OANDA:CHF_JPY", "OANDA:EUR_NZD",
        "OANDA:GBP_NZD", "OANDA:AUD_NZD", "OANDA:CAD_JPY", "OANDA:NZD_CAD", "OANDA:USD_SGD",
        "OANDA:USD_HKD", "OANDA:USD_MXN", "OANDA:USD_ZAR", "OANDA:USD_TRY", "OANDA:USD_SEK",
        "OANDA:USD_NOK", "OANDA:USD_DKK", "OANDA:EUR_SEK", "OANDA:EUR_NOK", "OANDA:EUR_DKK",
        "OANDA:GBP_CHF", "OANDA:EUR_PLN", "OANDA:USD_PLN", "OANDA:EUR_HUF", "OANDA:USD_HUF",
        "OANDA:EUR_CZK", "OANDA:USD_CZK", "OANDA:USD_THB", "OANDA:USD_INR", "OANDA:USD_CNH",
        "OANDA:AUD_CHF", "OANDA:NZD_CHF", "OANDA:CAD_CHF", "OANDA:SGD_JPY", "OANDA:HKD_JPY"
    ],
    "crypto": [
        "BINANCE:BTCUSDT", "BINANCE:ETHUSDT", "BINANCE:BNBUSDT", "BINANCE:XRPUSDT", "BINANCE:ADAUSDT",
        "BINANCE:SOLUSDT", "BINANCE:DOGEUSDT", "BINANCE:DOTUSDT", "BINANCE:MATICUSDT", "BINANCE:LTCUSDT",
        "BINANCE:AVAXUSDT", "BINANCE:LINKUSDT", "BINANCE:ATOMUSDT", "BINANCE:UNIUSDT", "BINANCE:XLMUSDT",
        "BINANCE:VETUSDT", "BINANCE:FILUSDT", "BINANCE:TRXUSDT", "BINANCE:ETCUSDT", "BINANCE:XMRUSDT",
        "BINANCE:AAVEUSDT", "BINANCE:ALGOUSDT", "BINANCE:AXSUSDT", "BINANCE:SANDUSDT", "BINANCE:MANAUSDT",
        "BINANCE:THETAUSDT", "BINANCE:FTMUSDT", "BINANCE:ICPUSDT", "BINANCE:NEARUSDT", "BINANCE:FLOWUSDT",
        "BINANCE:EOSUSDT", "BINANCE:XTZUSDT", "BINANCE:MKRUSDT", "BINANCE:COMPUSDT", "BINANCE:SNXUSDT",
        "BINANCE:CRVUSDT", "BINANCE:SUSHIUSDT", "BINANCE:YFIUSDT", "BINANCE:1INCHUSDT", "BINANCE:GRTUSDT",
        "BINANCE:ENJUSDT", "BINANCE:LRCUSDT", "BINANCE:BATUSDT", "BINANCE:ZRXUSDT", "BINANCE:RENUSDT",
        "BINANCE:ANKRUSDT", "BINANCE:IOTAUSDT", "BINANCE:ZILUSDT", "BINANCE:ONTUSDT", "BINANCE:NEOUSDT"
    ],
    "stocks": [
        "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA", "BRK.B", "UNH", "JNJ",
        "V", "XOM", "JPM", "WMT", "PG", "MA", "HD", "CVX", "MRK", "ABBV",
        "LLY", "PEP", "KO", "COST", "AVGO", "TMO", "MCD", "WFC", "CSCO", "ACN",
        "ABT", "DHR", "NEE", "LIN", "ADBE", "TXN", "PM", "VZ", "CRM", "NKE",
        "UNP", "RTX", "QCOM", "BMY", "MS", "HON", "ORCL", "T", "LOW", "AMGN"
    ],
    "index": [
        "^GSPC", "^DJI", "^IXIC", "^RUT", "^VIX", "^FTSE", "^GDAXI", "^FCHI", "^N225", "^HSI",
        "^BSESN", "^NSEI", "^AXJO", "^STOXX50E", "^IBEX", "^AEX", "^BFX", "^SSMI", "^MXX", "^BVSP",
        "^GSPTSE", "^NYA", "^XAX", "^SOX", "^BKX", "^HGX", "^OSX", "^UTY", "^DRG", "^XOI",
        "^NBI", "^TRAN", "^W5000", "^MID", "^SP400", "^OEX", "^NDX", "^DJT", "^DJU", "^XMI",
        "^XAU", "^HUI", "^IXBK", "^IXK", "^IXTR", "^IXU", "^NWX", "^IXCO", "^RUI", "^RAY"
    ],
    "commodities": [
        "GC=F", "SI=F", "CL=F", "NG=F", "HG=F", "PL=F", "PA=F", "ZC=F", "ZS=F", "ZW=F",
        "KC=F", "SB=F", "CC=F", "CT=F", "OJ=F", "LBS=F", "LC=F", "LH=F", "FC=F", "HE=F",
        "RB=F", "HO=F", "BZ=F", "ZL=F", "ZM=F", "ZO=F", "ZR=F", "ZN=F", "ZT=F", "ZF=F",
        "ZB=F", "GE=F", "DX=F", "BTC=F", "ETH=F", "6E=F", "6B=F", "6J=F", "6C=F", "6A=F",
        "6N=F", "6S=F", "ES=F", "NQ=F", "YM=F", "RTY=F", "EMD=F", "VX=F", "ZQ=F", "NIY=F"
    ]
}

ASSET_NAMES = {
    "OANDA:EUR_USD": "Euro/Dólar", "OANDA:GBP_USD": "Libra/Dólar", "OANDA:USD_JPY": "Dólar/Iene",
    "OANDA:USD_CHF": "Dólar/Franco Suíço", "OANDA:AUD_USD": "Dólar Australiano/Dólar",
    "BINANCE:BTCUSDT": "Bitcoin", "BINANCE:ETHUSDT": "Ethereum", "BINANCE:BNBUSDT": "BNB",
    "BINANCE:XRPUSDT": "XRP", "BINANCE:ADAUSDT": "Cardano", "BINANCE:SOLUSDT": "Solana",
    "BINANCE:DOGEUSDT": "Dogecoin", "BINANCE:DOTUSDT": "Polkadot",
    "AAPL": "Apple Inc.", "MSFT": "Microsoft", "GOOGL": "Alphabet", "AMZN": "Amazon",
    "NVDA": "NVIDIA", "META": "Meta", "TSLA": "Tesla",
    "^GSPC": "S&P 500", "^DJI": "Dow Jones", "^IXIC": "NASDAQ", "^RUT": "Russell 2000",
    "^VIX": "VIX", "^BVSP": "Ibovespa",
    "GC=F": "Ouro", "SI=F": "Prata", "CL=F": "Petróleo WTI", "NG=F": "Gás Natural",
    "HG=F": "Cobre", "PL=F": "Platina", "ZC=F": "Milho", "ZS=F": "Soja", "ZW=F": "Trigo",
}

BASE_PRICES = {
    "BINANCE:BTCUSDT": 95000, "BINANCE:ETHUSDT": 3500, "BINANCE:BNBUSDT": 600,
    "AAPL": 195, "MSFT": 420, "GOOGL": 175, "AMZN": 185, "NVDA": 140, "TSLA": 250,
    "GC=F": 2050, "SI=F": 24, "CL=F": 75, "^GSPC": 5100, "^DJI": 39500,
}

RESOLUTION_CONFIG = {
    "5Y": (365 * 5, 60),
    "1Y": (365, 52),
    "6M": (180, 26),
    "1M": (30, 30),
    "1W": (7, 84),
}

# ====================== MARKET DATA HELPERS ======================

def get_asset_name(symbol: str) -> str:
    """Get human-readable name for asset symbol."""
    if symbol in ASSET_NAMES:
        return ASSET_NAMES[symbol]
    return symbol.replace("OANDA:", "").replace("BINANCE:", "").replace("_", "/").replace("USDT", "")

def generate_mock_quote(symbol: str) -> Dict[str, Any]:
    """Generate mock quote data for a symbol."""
    base_price = BASE_PRICES.get(symbol, random.uniform(10, 500))
    variation = random.uniform(-0.03, 0.03)
    price = base_price * (1 + variation)
    change = price - base_price
    
    return {
        "symbol": symbol,
        "name": get_asset_name(symbol),
        "price": round(price, 2),
        "change": round(change, 2),
        "changePercent": round((change / max(price - change, 0.01)) * 100, 2),
        "high": round(price * 1.02, 2),
        "low": round(price * 0.98, 2),
        "open": round(price * 0.995, 2),
        "previousClose": round(price - change, 2),
        "volume": random.randint(100000, 10000000),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

def generate_candle(base_price: float, timestamp: int) -> Dict[str, Any]:
    """Generate a single candle data point."""
    open_price = base_price + random.uniform(-base_price * 0.01, base_price * 0.01)
    close_price = open_price + random.uniform(-base_price * 0.015, base_price * 0.015)
    high_price = max(open_price, close_price) + random.uniform(0, base_price * 0.005)
    low_price = min(open_price, close_price) - random.uniform(0, base_price * 0.005)
    
    return {
        "time": timestamp,
        "open": round(open_price, 2),
        "high": round(high_price, 2),
        "low": round(low_price, 2),
        "close": round(close_price, 2),
        "volume": random.randint(10000, 1000000)
    }

def generate_candles(symbol: str, resolution: str) -> list:
    """Generate mock candle data for a symbol and resolution."""
    now = datetime.now(timezone.utc)
    
    # Get resolution config or default
    days, num_candles = RESOLUTION_CONFIG.get(resolution, (0.5, 144))
    from_dt = now - timedelta(days=days) if days >= 1 else now - timedelta(hours=12)
    
    base_price = BASE_PRICES.get(symbol, random.uniform(50, 500))
    time_step = int((now - from_dt).total_seconds() / num_candles)
    
    candles = []
    for i in range(num_candles):
        t = int(from_dt.timestamp()) + (i * time_step)
        trend = random.uniform(-0.02, 0.025)
        base_price = base_price * (1 + trend)
        candles.append(generate_candle(base_price, t))
    
    return candles

# ====================== MARKET DATA ROUTES ======================

@api_router.get("/market/assets/{category}")
async def get_assets_by_category(category: str):
    if category not in ASSET_LISTS:
        raise HTTPException(status_code=400, detail=f"Categoria inválida: {category}")
    
    symbols = ASSET_LISTS[category]
    assets = [{"symbol": s, "name": get_asset_name(s), "category": category} for s in symbols]
    
    return {"category": category, "assets": assets}

@api_router.get("/market/quote/{symbol:path}")
async def get_quote(symbol: str):
    quote_data = generate_mock_quote(symbol)
    
    # Try to get real data from Finnhub for supported symbols
    if finnhub_client and not symbol.startswith("OANDA:") and not symbol.startswith("BINANCE:") and not symbol.startswith("^"):
        try:
            clean_symbol = symbol.replace("_", "")
            quote = finnhub_client.quote(clean_symbol)
            if quote and quote.get('c', 0) > 0:
                price = quote.get('c', quote_data["price"])
                change = price - quote.get('pc', price)
                quote_data.update({
                    "price": round(price, 2),
                    "change": round(change, 2),
                    "changePercent": round((change / max(quote.get('pc', 1), 0.01)) * 100, 2),
                })
        except Exception as e:
            logger.warning(f"Finnhub error for {symbol}: {e}")
    
    return quote_data

@api_router.get("/market/candles/{symbol:path}")
async def get_candles(symbol: str, resolution: str = "D"):
    candles = generate_candles(symbol, resolution)
    return {"symbol": symbol, "candles": candles}

@api_router.get("/market/ws-token")
async def get_ws_token(user: Dict = Depends(get_current_user)):
    """Return the Finnhub websocket token.
    Requires auth so the token isn't publicly scrapable.
    The frontend uses it to open wss://ws.finnhub.io?token=... for live trade ticks.
    """
    if not FINNHUB_API_KEY:
        raise HTTPException(status_code=503, detail="WebSocket feed not configured")
    return {"token": FINNHUB_API_KEY, "url": "wss://ws.finnhub.io"}


INFOMONEY_FEED_URL = "https://www.infomoney.com.br/feed/"
_news_cache: Dict[str, Any] = {"timestamp": 0, "items": []}
_NEWS_CACHE_TTL = 300  # 5 minutes

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _clean_html(raw: str) -> str:
    """Strip HTML tags from an InfoMoney description and unescape entities."""
    text = _HTML_TAG_RE.sub("", raw or "")
    return html_lib.unescape(text).strip()


def _fetch_infomoney_news(limit: int = 12) -> List[Dict[str, Any]]:
    """Fetch and parse the InfoMoney RSS feed, returning normalized news items.
    Uses a 5-minute in-memory cache to avoid hammering the feed.
    """
    now = time_module.time()
    if (now - _news_cache["timestamp"]) < _NEWS_CACHE_TTL and _news_cache["items"]:
        return _news_cache["items"][:limit]

    try:
        feed = feedparser.parse(INFOMONEY_FEED_URL)
    except Exception as e:
        logger.warning(f"InfoMoney fetch failed: {e}")
        return _news_cache["items"][:limit]

    items: List[Dict[str, Any]] = []
    for idx, entry in enumerate(feed.entries[:limit]):
        published_struct = entry.get("published_parsed") or entry.get("updated_parsed")
        ts = int(time_module.mktime(published_struct)) if published_struct else 0
        categories = [t.get("term", "") for t in entry.get("tags", []) if t.get("term")]
        items.append({
            "id": entry.get("id") or entry.get("link") or f"infomoney_{idx}",
            "headline": _clean_html(entry.get("title", "")),
            "source": "InfoMoney",
            "url": entry.get("link", ""),
            "datetime": ts,
            "summary": _clean_html(entry.get("summary", ""))[:240],
            "image": "",
            "category": categories[0] if categories else "general",
            "author": entry.get("author", ""),
        })

    _news_cache["timestamp"] = now
    _news_cache["items"] = items
    return items


@api_router.get("/market/news")
async def get_market_news(limit: int = 12):
    """Return latest market news from InfoMoney (PT-BR).
    Public (no auth) so the news widget can render fast on the dashboard.
    Cached for 5 minutes server-side.
    """
    news = _fetch_infomoney_news(limit=limit)
    return {"news": news, "source": "InfoMoney"}

# ====================== TRADING HELPERS ======================

def create_trade_document(user_id: str, trade: TradeRequest, total_cost: float) -> Dict[str, Any]:
    """Create a trade document for database insertion."""
    doc = {
        "trade_id": f"trade_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "symbol": trade.symbol,
        "asset_type": trade.asset_type,
        "quantity": trade.quantity,
        "price": trade.price,
        "total": total_cost,
        "action": trade.action,
        "status": "executed",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    # Add optional day-trade metadata if provided
    if trade.mode:
        doc["mode"] = trade.mode
    if trade.expiry_seconds is not None:
        doc["expiry_seconds"] = trade.expiry_seconds
    if trade.take_profit is not None:
        doc["take_profit"] = trade.take_profit
    if trade.stop_loss is not None:
        doc["stop_loss"] = trade.stop_loss
    return doc

# Columns we will fall back to dropping if Supabase rejects them (schema not migrated yet)
OPTIONAL_TRADE_COLUMNS = ("mode", "expiry_seconds", "take_profit", "stop_loss")

def insert_trade_safe(trade_doc: Dict[str, Any]) -> Dict[str, Any]:
    """Insert a trade into Supabase. If optional columns don't exist yet, retry without them."""
    try:
        supabase.table("trades").insert(trade_doc).execute()
        return trade_doc
    except Exception as e:
        msg = str(e).lower()
        # Postgres/PostgREST emits messages like "column \"mode\" of relation ..." when missing
        if any(col in msg for col in OPTIONAL_TRADE_COLUMNS):
            logger.warning(f"Trade columns missing in schema, retrying without metadata: {e}")
            cleaned = {k: v for k, v in trade_doc.items() if k not in OPTIONAL_TRADE_COLUMNS}
            supabase.table("trades").insert(cleaned).execute()
            return cleaned
        raise

def update_user_balance(user_id: str, new_balance: float):
    """Update user's balance in database."""
    supabase.table("users").update({"balance": new_balance}).eq("user_id", user_id).execute()

def update_portfolio_buy(user_id: str, trade: TradeRequest):
    """Update portfolio after a buy trade."""
    existing = supabase.table("portfolio").select("*").eq("user_id", user_id).eq("symbol", trade.symbol).execute()
    
    if existing.data and len(existing.data) > 0:
        pos = existing.data[0]
        new_qty = pos["quantity"] + trade.quantity
        new_avg = ((pos["quantity"] * pos["avg_price"]) + (trade.quantity * trade.price)) / new_qty
        supabase.table("portfolio").update({"quantity": new_qty, "avg_price": new_avg}).eq("user_id", user_id).eq("symbol", trade.symbol).execute()
    else:
        supabase.table("portfolio").insert({
            "position_id": f"pos_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "symbol": trade.symbol,
            "asset_type": trade.asset_type,
            "quantity": trade.quantity,
            "avg_price": trade.price,
            "created_at": datetime.now(timezone.utc).isoformat()
        }).execute()

def update_portfolio_sell(user_id: str, trade: TradeRequest):
    """Update portfolio after a sell trade."""
    existing = supabase.table("portfolio").select("*").eq("user_id", user_id).eq("symbol", trade.symbol).execute()
    
    if not existing.data or len(existing.data) == 0 or existing.data[0]["quantity"] < trade.quantity:
        raise HTTPException(status_code=400, detail="Quantidade insuficiente para venda")
    
    pos = existing.data[0]
    new_qty = pos["quantity"] - trade.quantity
    
    if new_qty <= 0:
        supabase.table("portfolio").delete().eq("user_id", user_id).eq("symbol", trade.symbol).execute()
    else:
        supabase.table("portfolio").update({"quantity": new_qty}).eq("user_id", user_id).eq("symbol", trade.symbol).execute()

# ====================== TRADING ROUTES ======================

@api_router.post("/trade")
async def execute_trade(trade: TradeRequest, user: Dict = Depends(get_current_user)):
    user_id = user["user_id"]
    balance = user.get("balance", 0)
    total_cost = trade.quantity * trade.price
    
    if trade.action in ["buy", "day_trade_up", "day_trade_down"]:
        if total_cost > balance:
            raise HTTPException(status_code=400, detail="Saldo insuficiente")
        
        new_balance = balance - total_cost
        update_user_balance(user_id, new_balance)
        
        trade_doc = create_trade_document(user_id, trade, total_cost)
        trade_doc = insert_trade_safe(trade_doc)
        
        update_portfolio_buy(user_id, trade)
        
        return {"message": "Ordem executada com sucesso", "trade": trade_doc, "new_balance": new_balance}
    
    elif trade.action == "sell":
        update_portfolio_sell(user_id, trade)
        
        new_balance = balance + total_cost
        update_user_balance(user_id, new_balance)
        
        trade_doc = create_trade_document(user_id, trade, total_cost)
        trade_doc = insert_trade_safe(trade_doc)
        
        return {"message": "Venda executada com sucesso", "trade": trade_doc, "new_balance": new_balance}
    
    raise HTTPException(status_code=400, detail="Ação inválida")

@api_router.get("/portfolio")
async def get_portfolio(user: Dict = Depends(get_current_user)):
    result = supabase.table("portfolio").select("*").eq("user_id", user["user_id"]).execute()
    return {"positions": result.data or []}

@api_router.get("/trades")
async def get_trades(user: Dict = Depends(get_current_user)):
    result = supabase.table("trades").select("*").eq("user_id", user["user_id"]).order("created_at", desc=True).limit(100).execute()
    return {"trades": result.data or []}

# ====================== BINARY OPTIONS ======================

BINARY_PAYOUT_RATIO = 0.85  # 85% profit on a winning binary trade

class BinarySettleRequest(BaseModel):
    trade_id: str
    symbol: str
    asset_type: str
    direction: str  # "up" | "down"
    entry_price: float
    exit_price: float
    investment: float

def _evaluate_binary_outcome(direction: str, entry_price: float, exit_price: float) -> bool:
    """Return True if the binary option won based on direction and price movement.
    Raises HTTPException if the direction is invalid.
    """
    if direction == "up":
        return exit_price > entry_price
    if direction == "down":
        return exit_price < entry_price
    raise HTTPException(status_code=400, detail="Direção inválida")


def _compute_binary_settlement(won: bool, balance: float, investment: float) -> Dict[str, float]:
    """Return payout, profit and new_balance for a binary settlement."""
    if won:
        payout = investment * (1 + BINARY_PAYOUT_RATIO)
        profit = investment * BINARY_PAYOUT_RATIO
        new_balance = balance + payout
    else:
        payout = 0.0
        profit = -investment
        new_balance = balance
    return {"payout": payout, "profit": profit, "new_balance": new_balance}


@api_router.post("/trade/binary/settle")
async def settle_binary(req: BinarySettleRequest, user: Dict = Depends(get_current_user)):
    """Settle a binary option after the countdown expires.
    On win: credits investment * (1 + payout_ratio) back to balance.
    On loss: balance unchanged (investment was already deducted on open).
    Saves a settlement row in the trades table.
    """
    user_id = user["user_id"]
    balance = user.get("balance", 0)

    won = _evaluate_binary_outcome(req.direction, req.entry_price, req.exit_price)
    money = _compute_binary_settlement(won, balance, req.investment)
    payout = money["payout"]
    profit = money["profit"]
    new_balance = money["new_balance"]

    update_user_balance(user_id, new_balance)

    settle_doc = {
        "trade_id": f"settle_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "symbol": req.symbol,
        "asset_type": req.asset_type,
        "quantity": 1,
        "price": req.exit_price,
        "total": profit,  # signed: + on win, - on loss
        "action": "binary_win" if won else "binary_loss",
        "status": "won" if won else "lost",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        supabase.table("trades").insert(settle_doc).execute()
    except Exception as e:
        logger.warning(f"Could not save settlement row: {e}")

    return {
        "result": "win" if won else "loss",
        "profit": round(profit, 2),
        "payout": round(payout, 2),
        "new_balance": round(new_balance, 2),
        "settlement": settle_doc,
    }

# ====================== WALLET ROUTES ======================

def create_transaction_document(user_id: str, type_: str, method: str, amount: float) -> Dict[str, Any]:
    """Create a transaction document for database insertion."""
    return {
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "type": type_,
        "method": method,
        "amount": amount,
        "status": "completed",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

@api_router.post("/wallet/deposit")
async def deposit(request: DepositRequest, user: Dict = Depends(get_current_user)):
    if request.amount <= 0:
        raise HTTPException(status_code=400, detail="Valor deve ser positivo")
    
    valid_methods = ["pix", "boleto", "credit_card", "bank_transfer"]
    if request.method not in valid_methods:
        raise HTTPException(status_code=400, detail="Método de depósito inválido")
    
    user_id = user["user_id"]
    new_balance = user.get("balance", 0) + request.amount
    
    update_user_balance(user_id, new_balance)
    
    transaction_doc = create_transaction_document(user_id, "deposit", request.method, request.amount)
    supabase.table("transactions").insert(transaction_doc).execute()
    
    return {"message": "Depósito realizado com sucesso", "new_balance": new_balance, "transaction": transaction_doc}

@api_router.post("/wallet/withdraw")
async def withdraw(request: WithdrawRequest, user: Dict = Depends(get_current_user)):
    if request.amount <= 0:
        raise HTTPException(status_code=400, detail="Valor deve ser positivo")
    
    user_id = user["user_id"]
    balance = user.get("balance", 0)
    
    if request.amount > balance:
        raise HTTPException(status_code=400, detail="Saldo insuficiente")
    
    new_balance = balance - request.amount
    
    update_user_balance(user_id, new_balance)
    
    transaction_doc = create_transaction_document(user_id, "withdraw", "pix", request.amount)
    supabase.table("transactions").insert(transaction_doc).execute()
    
    return {"message": "Saque realizado com sucesso", "new_balance": new_balance, "transaction": transaction_doc}

# ====================== HEALTH ROUTES ======================

@api_router.get("/")
async def root():
    return {"message": "Trade Winner API", "status": "healthy"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# ====================== APP SETUP ======================

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
