#!/usr/bin/env python3
"""
Trade Winner Backend API Testing
Tests all backend functionality including auth, market data, trading, and wallet operations.
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class TradeWinnerAPITester:
    def __init__(self, base_url: str = "https://asset-trading-pro-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_data = None
        self.tests_run = 0
        self.tests_passed = 0
        self.session = requests.Session()
        
        # Test credentials
        self.test_email = "trader@teste.com"
        self.test_password = "trader123"
        
    def log_test(self, name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED {details}")
        else:
            print(f"❌ {name} - FAILED {details}")
        return success

    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, 
                    expected_status: int = 200, use_auth: bool = False) -> tuple[bool, Dict]:
        """Make HTTP request and validate response"""
        url = f"{self.api_url}/{endpoint.lstrip('/')}"
        headers = {'Content-Type': 'application/json'}
        
        if use_auth and self.token:
            headers['Authorization'] = f'Bearer {self.token}'
            
        try:
            if method.upper() == 'GET':
                response = self.session.get(url, headers=headers)
            elif method.upper() == 'POST':
                response = self.session.post(url, json=data, headers=headers)
            elif method.upper() == 'PUT':
                response = self.session.put(url, json=data, headers=headers)
            elif method.upper() == 'DELETE':
                response = self.session.delete(url, headers=headers)
            else:
                return False, {"error": f"Unsupported method: {method}"}
                
            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}
                
            return success, response_data
            
        except Exception as e:
            return False, {"error": str(e)}

    def test_health_check(self) -> bool:
        """Test API health endpoints"""
        print("\n🔍 Testing Health Endpoints...")
        
        # Test root endpoint
        success1, data1 = self.make_request('GET', '/')
        result1 = self.log_test("Root endpoint", success1, f"- {data1.get('message', '')}")
        
        # Test health endpoint
        success2, data2 = self.make_request('GET', '/health')
        result2 = self.log_test("Health endpoint", success2, f"- Status: {data2.get('status', '')}")
        
        return result1 and result2

    def test_authentication(self) -> bool:
        """Test authentication endpoints"""
        print("\n🔍 Testing Authentication...")
        
        # Test login with existing user
        login_data = {
            "email": self.test_email,
            "password": self.test_password
        }
        
        success, response = self.make_request('POST', '/auth/login', login_data)
        
        if success and 'token' in response:
            self.token = response['token']
            self.user_data = response.get('user', {})
            result1 = self.log_test("Login with existing user", True, 
                                  f"- User: {self.user_data.get('name', 'Unknown')}")
        else:
            result1 = self.log_test("Login with existing user", False, 
                                  f"- Error: {response.get('detail', 'Unknown error')}")
        
        # Test /auth/me endpoint
        if self.token:
            success2, user_data = self.make_request('GET', '/auth/me', use_auth=True)
            result2 = self.log_test("Get current user", success2, 
                                  f"- Balance: R${user_data.get('balance', 0)}")
        else:
            result2 = False
            self.log_test("Get current user", False, "- No token available")
        
        # Test logout
        if self.token:
            success3, _ = self.make_request('POST', '/auth/logout', use_auth=True)
            result3 = self.log_test("Logout", success3)
            
            # Login again for subsequent tests
            success, response = self.make_request('POST', '/auth/login', login_data)
            if success:
                self.token = response['token']
        else:
            result3 = True
            
        return result1 and result2 and result3

    def test_market_data(self) -> bool:
        """Test market data endpoints"""
        print("\n🔍 Testing Market Data...")
        
        categories = ["forex", "crypto", "stocks", "index", "commodities"]
        results = []
        
        # Test each category
        for category in categories:
            success, data = self.make_request('GET', f'/market/assets/{category}')
            if success and 'assets' in data:
                asset_count = len(data['assets'])
                result = self.log_test(f"Assets for {category}", True, 
                                     f"- Found {asset_count} assets")
                results.append(result)
                
                # Test quote for first asset
                if data['assets']:
                    first_asset = data['assets'][0]['symbol']
                    success2, quote_data = self.make_request('GET', f'/market/quote/{first_asset}')
                    result2 = self.log_test(f"Quote for {first_asset}", success2,
                                          f"- Price: {quote_data.get('price', 'N/A')}")
                    results.append(result2)
                    
                    # Test candles for first asset
                    success3, candle_data = self.make_request('GET', f'/market/candles/{first_asset}?resolution=1M')
                    result3 = self.log_test(f"Candles for {first_asset}", success3,
                                          f"- Candles: {len(candle_data.get('candles', []))}")
                    results.append(result3)
            else:
                result = self.log_test(f"Assets for {category}", False, 
                                     f"- Error: {data.get('detail', 'Unknown error')}")
                results.append(result)
        
        # Test invalid category
        success, data = self.make_request('GET', '/market/assets/invalid', expected_status=400)
        result = self.log_test("Invalid category handling", success, "- Properly rejected")
        results.append(result)
        
        return all(results)

    def test_trading(self) -> bool:
        """Test trading functionality"""
        print("\n🔍 Testing Trading...")
        
        if not self.token:
            self.log_test("Trading tests", False, "- No authentication token")
            return False
            
        results = []
        
        # Get initial balance
        success, user_data = self.make_request('GET', '/auth/me', use_auth=True)
        if not success:
            self.log_test("Get user balance", False, "- Cannot get user data")
            return False
            
        initial_balance = user_data.get('balance', 0)
        
        # Test buy order
        trade_data = {
            "symbol": "AAPL",
            "asset_type": "stocks",
            "quantity": 1,
            "price": 195.0,
            "action": "buy"
        }
        
        success, response = self.make_request('POST', '/trade', trade_data, use_auth=True)
        result1 = self.log_test("Buy order", success, 
                              f"- New balance: R${response.get('new_balance', 'N/A')}")
        results.append(result1)
        
        # Test day trade up
        day_trade_data = {
            "symbol": "BINANCE:BTCUSDT",
            "asset_type": "crypto",
            "quantity": 0.01,
            "price": 95000.0,
            "action": "day_trade_up"
        }
        
        success, response = self.make_request('POST', '/trade', day_trade_data, use_auth=True)
        result2 = self.log_test("Day trade up", success,
                              f"- New balance: R${response.get('new_balance', 'N/A')}")
        results.append(result2)
        
        # Test day trade down
        day_trade_data["action"] = "day_trade_down"
        success, response = self.make_request('POST', '/trade', day_trade_data, use_auth=True)
        result3 = self.log_test("Day trade down", success,
                              f"- New balance: R${response.get('new_balance', 'N/A')}")
        results.append(result3)
        
        # Test insufficient balance
        large_trade = {
            "symbol": "AAPL",
            "asset_type": "stocks", 
            "quantity": 1000000,
            "price": 195.0,
            "action": "buy"
        }
        
        success, response = self.make_request('POST', '/trade', large_trade, 
                                            expected_status=400, use_auth=True)
        result4 = self.log_test("Insufficient balance handling", success, 
                              "- Properly rejected large order")
        results.append(result4)
        
        # Test portfolio
        success, portfolio = self.make_request('GET', '/portfolio', use_auth=True)
        result5 = self.log_test("Get portfolio", success,
                              f"- Positions: {len(portfolio.get('positions', []))}")
        results.append(result5)
        
        # Test trades history
        success, trades = self.make_request('GET', '/trades', use_auth=True)
        result6 = self.log_test("Get trades history", success,
                              f"- Trades: {len(trades.get('trades', []))}")
        results.append(result6)
        
        return all(results)

    def test_wallet(self) -> bool:
        """Test wallet operations"""
        print("\n🔍 Testing Wallet Operations...")
        
        if not self.token:
            self.log_test("Wallet tests", False, "- No authentication token")
            return False
            
        results = []
        
        # Test deposit
        deposit_data = {
            "method": "pix",
            "amount": 100.0
        }
        
        success, response = self.make_request('POST', '/wallet/deposit', deposit_data, use_auth=True)
        result1 = self.log_test("PIX deposit", success,
                              f"- New balance: R${response.get('new_balance', 'N/A')}")
        results.append(result1)
        
        # Test different deposit methods
        methods = ["boleto", "credit_card", "bank_transfer"]
        for method in methods:
            deposit_data["method"] = method
            success, response = self.make_request('POST', '/wallet/deposit', deposit_data, use_auth=True)
            result = self.log_test(f"{method} deposit", success,
                                 f"- New balance: R${response.get('new_balance', 'N/A')}")
            results.append(result)
        
        # Test withdraw
        withdraw_data = {
            "method": "pix",
            "amount": 50.0
        }
        
        success, response = self.make_request('POST', '/wallet/withdraw', withdraw_data, use_auth=True)
        result2 = self.log_test("PIX withdraw", success,
                              f"- New balance: R${response.get('new_balance', 'N/A')}")
        results.append(result2)
        
        # Test invalid deposit amount
        invalid_deposit = {
            "method": "pix",
            "amount": -100.0
        }
        
        success, response = self.make_request('POST', '/wallet/deposit', invalid_deposit,
                                            expected_status=400, use_auth=True)
        result3 = self.log_test("Invalid deposit amount", success, "- Properly rejected")
        results.append(result3)
        
        # Test invalid withdraw amount
        invalid_withdraw = {
            "method": "pix",
            "amount": 999999.0
        }
        
        success, response = self.make_request('POST', '/wallet/withdraw', invalid_withdraw,
                                            expected_status=400, use_auth=True)
        result4 = self.log_test("Insufficient balance withdraw", success, "- Properly rejected")
        results.append(result4)
        
        return all(results)

    def test_registration(self) -> bool:
        """Test user registration"""
        print("\n🔍 Testing User Registration...")
        
        # Test registration with new user
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        register_data = {
            "name": f"Test User {timestamp}",
            "username": f"testuser_{timestamp}",
            "cpf": "12345678901",
            "email": f"test_{timestamp}@example.com",
            "password": "testpass123"
        }
        
        success, response = self.make_request('POST', '/auth/register', register_data, expected_status=200)
        result1 = self.log_test("New user registration", success,
                              f"- User: {response.get('user', {}).get('name', 'Unknown')}")
        
        # Test duplicate email registration
        success, response = self.make_request('POST', '/auth/register', register_data, expected_status=400)
        result2 = self.log_test("Duplicate email handling", success, "- Properly rejected")
        
        # Test duplicate CPF
        register_data["email"] = f"test2_{timestamp}@example.com"
        success, response = self.make_request('POST', '/auth/register', register_data, expected_status=400)
        result3 = self.log_test("Duplicate CPF handling", success, "- Properly rejected")
        
        return result1 and result2 and result3

    def run_all_tests(self) -> bool:
        """Run all test suites"""
        print("🚀 Starting Trade Winner API Tests...")
        print(f"📍 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Run test suites
        health_ok = self.test_health_check()
        auth_ok = self.test_authentication()
        market_ok = self.test_market_data()
        trading_ok = self.test_trading()
        wallet_ok = self.test_wallet()
        register_ok = self.test_registration()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        print(f"✅ Health Check: {'PASS' if health_ok else 'FAIL'}")
        print(f"🔐 Authentication: {'PASS' if auth_ok else 'FAIL'}")
        print(f"📈 Market Data: {'PASS' if market_ok else 'FAIL'}")
        print(f"💰 Trading: {'PASS' if trading_ok else 'FAIL'}")
        print(f"💳 Wallet: {'PASS' if wallet_ok else 'FAIL'}")
        print(f"👤 Registration: {'PASS' if register_ok else 'FAIL'}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if success_rate >= 90:
            print("🎉 Excellent! API is working well.")
        elif success_rate >= 70:
            print("⚠️  Good, but some issues need attention.")
        else:
            print("❌ Critical issues found. Needs immediate attention.")
            
        return success_rate >= 70

def main():
    """Main test runner"""
    tester = TradeWinnerAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())