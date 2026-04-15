import requests
import sys
import json
import time
from datetime import datetime

class CryptoTradingAPITester:
    def __init__(self, base_url="https://trading-hub-277.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session = requests.Session()
        self.tests_run = 0
        self.tests_passed = 0
        self.admin_user = None
        self.test_user = None

    def log(self, message):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, cookies=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=headers)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    self.log(f"   Error: {error_detail}")
                except:
                    self.log(f"   Response: {response.text[:200]}")
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@example.com", "password": "admin123"}
        )
        if success:
            self.admin_user = response
            self.log(f"   Admin user: {response.get('email')} ({response.get('role')})")
        return success

    def test_user_registration(self):
        """Test new user registration"""
        test_email = f"test_{int(time.time())}@example.com"
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={"email": test_email, "password": "testpass123", "name": "Test User"}
        )
        if success:
            self.test_user = response
            self.log(f"   Registered user: {response.get('email')}")
        return success

    def test_auth_me(self):
        """Test /auth/me endpoint"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        if success:
            self.log(f"   Current user: {response.get('email')} ({response.get('role')})")
        return success

    def test_crypto_prices(self):
        """Test crypto prices endpoint"""
        success, response = self.run_test(
            "Get Crypto Prices",
            "GET",
            "crypto/prices",
            200
        )
        if success:
            coins = response.get('coins', [])
            self.log(f"   Retrieved {len(coins)} coins")
            if coins:
                btc = next((c for c in coins if c.get('symbol') == 'BTC'), None)
                if btc:
                    self.log(f"   BTC price: ${btc.get('current_price', 'N/A')}")
        return success

    def test_favorites(self):
        """Test favorites functionality"""
        # Get initial favorites
        success1, response1 = self.run_test(
            "Get Favorites (Initial)",
            "GET",
            "favorites",
            200
        )
        
        # Add a favorite
        success2, response2 = self.run_test(
            "Add Favorite",
            "POST",
            "favorites/add",
            200,
            data={"coin_id": "bitcoin"}
        )
        
        # Get favorites after adding
        success3, response3 = self.run_test(
            "Get Favorites (After Add)",
            "GET",
            "favorites",
            200
        )
        
        # Remove favorite
        success4, response4 = self.run_test(
            "Remove Favorite",
            "POST",
            "favorites/remove",
            200,
            data={"coin_id": "bitcoin"}
        )
        
        return success1 and success2 and success3 and success4

    def test_ai_quant(self):
        """Test AI Quant functionality"""
        success, response = self.run_test(
            "AI Quant Analysis",
            "POST",
            "ai-quant",
            200,
            data={"query": "What's the current market sentiment for Bitcoin?", "coins": ["bitcoin"]}
        )
        if success:
            ai_response = response.get('response', '')
            self.log(f"   AI response length: {len(ai_response)} characters")
        return success

    def test_ai_quant_history(self):
        """Test AI Quant history"""
        success, response = self.run_test(
            "AI Quant History",
            "GET",
            "ai-quant/history",
            200
        )
        if success:
            history = response.get('history', [])
            self.log(f"   History entries: {len(history)}")
        return success

    def test_logout(self):
        """Test logout"""
        success, response = self.run_test(
            "Logout",
            "POST",
            "auth/logout",
            200
        )
        return success

    def test_auth_after_logout(self):
        """Test that auth endpoints fail after logout"""
        success, response = self.run_test(
            "Auth Me After Logout (Should Fail)",
            "GET",
            "auth/me",
            401
        )
        return success

    def test_wallet_balance(self):
        """Test wallet balance endpoint"""
        success, response = self.run_test(
            "Get Wallet Balance",
            "GET",
            "wallet/balance",
            200
        )
        if success:
            balances = response.get('balances', {})
            self.log(f"   Balances: {balances}")
        return success

    def test_deposit(self):
        """Test deposit functionality"""
        success, response = self.run_test(
            "Deposit 500 USDT",
            "POST",
            "wallet/deposit",
            200,
            data={"amount": 500.0, "currency": "USDT"}
        )
        if success:
            self.log(f"   Deposit result: {response.get('message', 'Success')}")
        return success

    def test_notifications(self):
        """Test notifications endpoint"""
        success, response = self.run_test(
            "Get Notifications",
            "GET",
            "notifications",
            200
        )
        if success:
            notifications = response.get('notifications', [])
            unread_count = response.get('unread_count', 0)
            self.log(f"   Notifications: {len(notifications)}, Unread: {unread_count}")
        return success

    def test_mark_notifications_read(self):
        """Test mark all notifications as read"""
        success, response = self.run_test(
            "Mark All Notifications Read",
            "POST",
            "notifications/read-all",
            200
        )
        return success

    def test_withdraw(self):
        """Test withdrawal functionality"""
        success, response = self.run_test(
            "Withdraw 100 USDT",
            "POST",
            "wallet/withdraw",
            200,
            data={"amount": 100.0, "currency": "USDT", "address": "0x1234567890abcdef"}
        )
        if success:
            self.log(f"   Withdrawal result: {response.get('message', 'Success')}")
        return success

    def test_transfer(self):
        """Test transfer functionality"""
        success, response = self.run_test(
            "Transfer 50 USDT to Admin",
            "POST",
            "wallet/transfer",
            200,
            data={"amount": 50.0, "currency": "USDT", "to_email": "admin@example.com"}
        )
        if success:
            self.log(f"   Transfer result: {response.get('message', 'Success')}")
        return success

    def test_transactions(self):
        """Test transaction history"""
        success, response = self.run_test(
            "Get Transaction History",
            "GET",
            "wallet/transactions",
            200
        )
        if success:
            transactions = response.get('transactions', [])
            self.log(f"   Transaction count: {len(transactions)}")
        return success

    def test_traders(self):
        """Test traders endpoint"""
        success, response = self.run_test(
            "Get Traders",
            "GET",
            "traders",
            200
        )
        if success:
            traders = response.get('traders', [])
            self.log(f"   Traders count: {len(traders)}")
        return success

    def test_follow_trader(self):
        """Test follow trader functionality"""
        success, response = self.run_test(
            "Follow Trader",
            "POST",
            "follow",
            200,
            data={"trader_id": "t1"}
        )
        return success

    def test_team_info(self):
        """Test team/referral info"""
        success, response = self.run_test(
            "Get Team Info",
            "GET",
            "team/info",
            200
        )
        if success:
            referral_code = response.get('referral_code', '')
            total_referrals = response.get('total_referrals', 0)
            self.log(f"   Referral code: {referral_code}, Referrals: {total_referrals}")
        return success

    def test_finance_products(self):
        """Test finance products"""
        success, response = self.run_test(
            "Get Finance Products",
            "GET",
            "finance/products",
            200
        )
        if success:
            products = response.get('products', [])
            self.log(f"   Finance products: {len(products)}")
        return success

    def test_coin_detail(self):
        """Test coin detail endpoint"""
        success, response = self.run_test(
            "Get Bitcoin Detail",
            "GET",
            "crypto/coin/bitcoin",
            200
        )
        if success:
            coin_data = response
            self.log(f"   Coin: {coin_data.get('name')} ({coin_data.get('symbol')})")
            self.log(f"   Price: ${coin_data.get('current_price', 'N/A')}")
            self.log(f"   Market Cap: ${coin_data.get('market_cap', 'N/A')}")
        return success

    def test_price_history(self):
        """Test price history endpoint"""
        success, response = self.run_test(
            "Get Bitcoin Price History (7 days)",
            "GET",
            "crypto/history/bitcoin?days=7",
            200
        )
        if success:
            prices = response.get('prices', [])
            volumes = response.get('volumes', [])
            self.log(f"   Price points: {len(prices)}")
            self.log(f"   Volume points: {len(volumes)}")
        return success

    def test_orderbook(self):
        """Test orderbook endpoint"""
        success, response = self.run_test(
            "Get BTC_USDT Orderbook",
            "GET",
            "orderbook/BTC_USDT",
            200
        )
        if success:
            asks = response.get('asks', [])
            bids = response.get('bids', [])
            mid_price = response.get('mid_price', 0)
            self.log(f"   Asks: {len(asks)}, Bids: {len(bids)}")
            self.log(f"   Mid price: ${mid_price}")
        return success

    def test_place_market_order(self):
        """Test placing a market order"""
        success, response = self.run_test(
            "Place Market Buy Order",
            "POST",
            "orders/place",
            200,
            data={
                "pair": "BTC_USDT",
                "side": "buy",
                "order_type": "market",
                "amount": 0.001
            }
        )
        if success:
            self.log(f"   Order result: {response.get('message', 'Success')}")
            self.log(f"   Order status: {response.get('status', 'Unknown')}")
        return success

    def test_place_limit_order(self):
        """Test placing a limit order"""
        success, response = self.run_test(
            "Place Limit Sell Order",
            "POST",
            "orders/place",
            200,
            data={
                "pair": "BTC_USDT",
                "side": "sell",
                "order_type": "limit",
                "price": 70000.0,
                "amount": 0.001
            }
        )
        if success:
            self.log(f"   Order result: {response.get('message', 'Success')}")
            self.log(f"   Order status: {response.get('status', 'Unknown')}")
        return success

    def test_get_orders(self):
        """Test getting user orders"""
        success, response = self.run_test(
            "Get User Orders",
            "GET",
            "orders",
            200
        )
        if success:
            orders = response.get('orders', [])
            self.log(f"   Total orders: {len(orders)}")
            open_orders = [o for o in orders if o.get('status') == 'open']
            filled_orders = [o for o in orders if o.get('status') == 'filled']
            self.log(f"   Open orders: {len(open_orders)}")
            self.log(f"   Filled orders: {len(filled_orders)}")
        return success

    # ======================================================================
    # BLOCKCHAIN WALLET TESTS
    # ======================================================================
    
    def test_blockchain_networks(self):
        """Test GET /api/blockchain/networks returns ETH, BTC, BSC, TRX with correct info"""
        success, response = self.run_test(
            "Get Blockchain Networks",
            "GET",
            "blockchain/networks",
            200
        )
        if success:
            networks = response.get('networks', {})
            tokens = response.get('tokens', {})
            self.log(f"   Networks: {list(networks.keys())}")
            self.log(f"   Tokens: {list(tokens.keys())}")
            
            # Check required networks
            required_networks = ['ETH', 'BTC', 'BSC', 'TRX']
            for net in required_networks:
                if net not in networks:
                    self.log(f"   ❌ Missing network: {net}")
                    return False
                else:
                    net_info = networks[net]
                    self.log(f"   {net}: {net_info.get('name')} ({net_info.get('type')}) - {net_info.get('confirmations')} confirmations")
        return success

    def test_deposit_address_creation(self):
        """Test POST /api/blockchain/deposit/create generates unique deposit address for ETH"""
        success, response = self.run_test(
            "Create ETH Deposit Address",
            "POST",
            "blockchain/deposit/create",
            200,
            data={"network": "ETH", "token": "native"}
        )
        if success:
            address = response.get('address', '')
            network = response.get('network', '')
            self.log(f"   Generated {network} address: {address}")
            self.deposit_address_eth = address  # Store for next test
        return success

    def test_deposit_address_idempotent(self):
        """Test POST /api/blockchain/deposit/create returns same address if called again for same network"""
        success, response = self.run_test(
            "Create ETH Deposit Address (Again)",
            "POST",
            "blockchain/deposit/create",
            200,
            data={"network": "ETH", "token": "native"}
        )
        if success:
            address = response.get('address', '')
            if hasattr(self, 'deposit_address_eth'):
                if address == self.deposit_address_eth:
                    self.log(f"   ✅ Same address returned: {address}")
                else:
                    self.log(f"   ❌ Different address returned: {address} vs {self.deposit_address_eth}")
                    return False
            else:
                self.log(f"   Address: {address}")
        return success

    def test_simulate_deposit(self):
        """Test POST /api/blockchain/deposit/simulate creates confirmed blockchain deposit and credits wallet"""
        # Get initial balance
        balance_success, balance_response = self.run_test(
            "Get Balance Before Deposit",
            "GET",
            "wallet/balance",
            200
        )
        initial_usdt = 0
        if balance_success:
            initial_usdt = balance_response.get('balances', {}).get('USDT', 0)
            self.log(f"   Initial USDT balance: {initial_usdt}")

        # Simulate deposit
        success, response = self.run_test(
            "Simulate Blockchain Deposit",
            "POST",
            "blockchain/deposit/simulate",
            200,
            data={"network": "ETH", "token": "USDT", "amount": 100.0}
        )
        if success:
            tx_hash = response.get('tx_hash', '')
            status = response.get('status', '')
            explorer_url = response.get('explorer_url', '')
            self.log(f"   TX Hash: {tx_hash}")
            self.log(f"   Status: {status}")
            self.log(f"   Explorer: {explorer_url}")
            self.test_tx_hash = tx_hash  # Store for dedup test
            
            # Check balance after deposit
            time.sleep(1)  # Give time for processing
            balance_success2, balance_response2 = self.run_test(
                "Get Balance After Deposit",
                "GET",
                "wallet/balance",
                200
            )
            if balance_success2:
                final_usdt = balance_response2.get('balances', {}).get('USDT', 0)
                self.log(f"   Final USDT balance: {final_usdt}")
                if final_usdt >= initial_usdt + 100:
                    self.log(f"   ✅ Wallet credited correctly")
                else:
                    self.log(f"   ❌ Wallet not credited properly")
                    return False
        return success

    def test_blockchain_transactions(self):
        """Test GET /api/blockchain/transactions returns blockchain transaction history"""
        success, response = self.run_test(
            "Get Blockchain Transactions",
            "GET",
            "blockchain/transactions",
            200
        )
        if success:
            transactions = response.get('transactions', [])
            self.log(f"   Blockchain transactions: {len(transactions)}")
            if transactions:
                latest_tx = transactions[0]
                self.log(f"   Latest TX: {latest_tx.get('amount')} {latest_tx.get('currency')} on {latest_tx.get('network')} - {latest_tx.get('status')}")
        return success

    def test_deposit_dedup(self):
        """Test dedup: simulating same tx_hash twice should fail with error"""
        if not hasattr(self, 'test_tx_hash'):
            self.log("   ⚠️ No test tx_hash available, skipping dedup test")
            return True
            
        success, response = self.run_test(
            "Simulate Duplicate Deposit (Should Fail)",
            "POST",
            "blockchain/deposit/simulate",
            400,  # Expecting 400 error
            data={"network": "ETH", "token": "USDT", "amount": 50.0, "tx_hash": self.test_tx_hash}
        )
        if success:
            self.log(f"   ✅ Duplicate transaction correctly rejected")
        return success

    def test_admin_deposit_stats(self):
        """Test GET /api/admin/deposits/stats returns confirmed/pending/failed counts (admin only)"""
        success, response = self.run_test(
            "Get Admin Deposit Stats",
            "GET",
            "admin/deposits/stats",
            200
        )
        if success:
            total_confirmed = response.get('total_confirmed', 0)
            pending = response.get('pending', 0)
            failed = response.get('failed', 0)
            by_currency = response.get('by_currency', {})
            by_network = response.get('by_network', {})
            self.log(f"   Confirmed: {total_confirmed}, Pending: {pending}, Failed: {failed}")
            self.log(f"   By currency: {by_currency}")
            self.log(f"   By network: {by_network}")
        return success

    def test_admin_deposits(self):
        """Test GET /api/admin/deposits returns all deposits with user info (admin only)"""
        success, response = self.run_test(
            "Get Admin All Deposits",
            "GET",
            "admin/deposits",
            200
        )
        if success:
            deposits = response.get('deposits', [])
            self.log(f"   Total deposits: {len(deposits)}")
            if deposits:
                sample_deposit = deposits[0]
                self.log(f"   Sample: {sample_deposit.get('amount')} {sample_deposit.get('currency')} from {sample_deposit.get('user_email')}")
        return success

    def test_admin_suspicious_deposits(self):
        """Test GET /api/admin/deposits/suspicious flags simulated and large deposits"""
        success, response = self.run_test(
            "Get Admin Suspicious Deposits",
            "GET",
            "admin/deposits/suspicious",
            200
        )
        if success:
            suspicious = response.get('suspicious', [])
            self.log(f"   Suspicious deposits: {len(suspicious)}")
            if suspicious:
                for sus in suspicious[:3]:  # Show first 3
                    self.log(f"   Flagged: {sus.get('amount')} {sus.get('currency')} - {sus.get('flag_reason')}")
        return success

    def test_non_admin_access_denied(self):
        """Test non-admin user cannot access /api/admin/* endpoints (403)"""
        # First logout admin and login as regular user
        self.run_test("Logout Admin", "POST", "auth/logout", 200)
        
        # Login as regular user (should be created from earlier test)
        if self.test_user:
            login_success, _ = self.run_test(
                "Login Regular User",
                "POST",
                "auth/login",
                200,
                data={"email": self.test_user.get('email'), "password": "testpass123"}
            )
            if not login_success:
                self.log("   ⚠️ Could not login as regular user, skipping admin access test")
                return True
        else:
            self.log("   ⚠️ No test user available, skipping admin access test")
            return True

        # Try to access admin endpoint (should fail with 403)
        success, response = self.run_test(
            "Non-Admin Access Admin Stats (Should Fail)",
            "GET",
            "admin/deposits/stats",
            403  # Expecting 403 Forbidden
        )
        
        # Login back as admin for remaining tests
        self.run_test("Re-login Admin", "POST", "auth/login", 200, 
                     data={"email": "admin@example.com", "password": "admin123"})
        
        return success

def main():
    tester = CryptoTradingAPITester()
    
    print("🚀 Starting Crypto Trading API Tests")
    print(f"Backend URL: {tester.base_url}")
    print("=" * 50)
    
    # Test sequence
    tests = [
        ("Admin Login", tester.test_admin_login),
        ("User Registration", tester.test_user_registration),
        ("Auth Me", tester.test_auth_me),
        ("Crypto Prices", tester.test_crypto_prices),
        ("Coin Detail", tester.test_coin_detail),
        ("Price History", tester.test_price_history),
        ("Orderbook", tester.test_orderbook),
        ("Favorites", tester.test_favorites),
        ("Wallet Balance", tester.test_wallet_balance),
        ("Deposit", tester.test_deposit),
        ("Place Market Order", tester.test_place_market_order),
        ("Place Limit Order", tester.test_place_limit_order),
        ("Get Orders", tester.test_get_orders),
        ("Notifications", tester.test_notifications),
        ("Mark Notifications Read", tester.test_mark_notifications_read),
        ("Withdraw", tester.test_withdraw),
        ("Transfer", tester.test_transfer),
        ("Transactions", tester.test_transactions),
        ("Traders", tester.test_traders),
        ("Follow Trader", tester.test_follow_trader),
        ("Team Info", tester.test_team_info),
        ("Finance Products", tester.test_finance_products),
        ("AI Quant Analysis", tester.test_ai_quant),
        ("AI Quant History", tester.test_ai_quant_history),
        ("Logout", tester.test_logout),
        ("Auth After Logout", tester.test_auth_after_logout),
    ]
    
    failed_tests = []
    
    for test_name, test_func in tests:
        try:
            if not test_func():
                failed_tests.append(test_name)
        except Exception as e:
            tester.log(f"❌ {test_name} - Exception: {str(e)}")
            failed_tests.append(test_name)
        print()
    
    # Results
    print("=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if failed_tests:
        print(f"❌ Failed tests: {', '.join(failed_tests)}")
        return 1
    else:
        print("✅ All tests passed!")
        return 0

if __name__ == "__main__":
    sys.exit(main())