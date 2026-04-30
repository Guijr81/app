"""Tests for /api/trades and /api/portfolio endpoints used by Ativos Adquiridos page."""
import os
import pytest
import requests

BASE_URL = os.environ.get(
    "REACT_APP_BACKEND_URL",
    "https://asset-trading-pro-1.preview.emergentagent.com",
).rstrip("/")

# Test credentials are read from the environment to avoid hardcoded secrets.
# When running locally they default to the seeded test trader account.
TEST_EMAIL: str = os.environ.get("TEST_USER_EMAIL", "trader@teste.com")
TEST_PASSWORD: str = os.environ.get("TEST_USER_PASSWORD", "trader123")


@pytest.fixture(scope="module")
def auth_token() -> str:
    r = requests.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
        timeout=20,
    )
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    token = data.get("token") or data.get("access_token")
    assert token, f"No token in login response: {data}"
    return token


@pytest.fixture(scope="module")
def headers(auth_token) -> dict:
    return {"Authorization": f"Bearer {auth_token}"}


def test_portfolio_endpoint(headers: dict) -> None:
    r = requests.get(f"{BASE_URL}/api/portfolio", headers=headers, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "positions" in data
    assert isinstance(data["positions"], list)
    # Validate shape if any
    if data["positions"]:
        p = data["positions"][0]
        for k in ["symbol", "quantity", "avg_price", "asset_type"]:
            assert k in p, f"Missing {k} in position"


def test_trades_endpoint(headers: dict) -> None:
    r = requests.get(f"{BASE_URL}/api/trades", headers=headers, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "trades" in data
    assert isinstance(data["trades"], list)
    if data["trades"]:
        t = data["trades"][0]
        for k in ["trade_id", "symbol", "action", "quantity", "price", "total", "created_at"]:
            assert k in t, f"Missing {k} in trade"


def test_trades_requires_auth() -> None:
    r = requests.get(f"{BASE_URL}/api/trades", timeout=20)
    assert r.status_code in (401, 403), f"Expected auth error, got {r.status_code}"


def test_portfolio_requires_auth() -> None:
    r = requests.get(f"{BASE_URL}/api/portfolio", timeout=20)
    assert r.status_code in (401, 403)
