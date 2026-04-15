from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
import secrets
import httpx
import json
import uuid
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# --- Password Utils ---
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- Pydantic Models ---
class RegisterInput(BaseModel):
    email: str
    password: str
    name: str

class LoginInput(BaseModel):
    email: str
    password: str

class ChatMessage(BaseModel):
    text: str

class AIQuantInput(BaseModel):
    query: str
    coins: Optional[List[str]] = None

class FavoriteInput(BaseModel):
    coin_id: str

class DepositInput(BaseModel):
    amount: float
    currency: str = "USDT"

class WithdrawInput(BaseModel):
    amount: float
    currency: str = "USDT"
    address: str

class TransferInput(BaseModel):
    amount: float
    currency: str = "USDT"
    to_email: str

class FollowInput(BaseModel):
    trader_id: str

# --- Notification Helper ---
async def create_notification(user_id: str, notif_type: str, title: str, message: str):
    doc = {
        "user_id": user_id,
        "type": notif_type,
        "title": title,
        "message": message,
        "read": False,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one({**doc})
    return doc

# --- Auth Endpoints ---
@api_router.post("/auth/register")
async def register(input_data: RegisterInput):
    email = input_data.email.strip().lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed = hash_password(input_data.password)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "name": input_data.name,
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "favorites": []
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    response = JSONResponse(content={
        "id": user_id, "email": email, "name": input_data.name, "role": "user"
    })
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.post("/auth/login")
async def login(input_data: LoginInput, request: Request):
    email = input_data.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    
    # Brute force check
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        locked_until = attempt.get("locked_until")
        if locked_until and datetime.now(timezone.utc) < datetime.fromisoformat(locked_until):
            raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
        else:
            await db.login_attempts.delete_one({"identifier": identifier})
    
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(input_data.password, user["password_hash"]):
        # Increment failed attempts
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"locked_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Clear failed attempts
    await db.login_attempts.delete_many({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    response = JSONResponse(content={
        "id": user_id, "email": email, "name": user.get("name", ""), "role": user.get("role", "user")
    })
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.post("/auth/logout")
async def logout():
    response = JSONResponse(content={"message": "Logged out"})
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return response

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        new_access = create_access_token(user_id, user["email"])
        response = JSONResponse(content={"message": "Token refreshed"})
        response.set_cookie(key="access_token", value=new_access, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return response
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# --- CoinGecko Crypto Prices ---
COINGECKO_BASE = "https://api.coingecko.com/api/v3"
COIN_IDS = "bitcoin,ethereum,binancecoin,bitcoin-cash,ethereum-classic,shiba-inu,tron,solana,dogecoin,ripple,cardano,polkadot,avalanche-2,chainlink,litecoin,uniswap"

@api_router.get("/crypto/prices")
async def get_crypto_prices():
    try:
        async with httpx.AsyncClient(timeout=10) as http_client:
            resp = await http_client.get(
                f"{COINGECKO_BASE}/coins/markets",
                params={
                    "vs_currency": "usdt",
                    "ids": COIN_IDS,
                    "order": "market_cap_desc",
                    "per_page": 20,
                    "page": 1,
                    "sparkline": False,
                    "price_change_percentage": "24h"
                }
            )
            if resp.status_code == 200:
                data = resp.json()
                coins = []
                for coin in data:
                    coins.append({
                        "id": coin.get("id", ""),
                        "symbol": coin.get("symbol", "").upper(),
                        "name": coin.get("name", ""),
                        "image": coin.get("image", ""),
                        "current_price": coin.get("current_price", 0),
                        "price_change_percentage_24h": coin.get("price_change_percentage_24h", 0),
                        "market_cap": coin.get("market_cap", 0),
                        "total_volume": coin.get("total_volume", 0),
                        "high_24h": coin.get("high_24h", 0),
                        "low_24h": coin.get("low_24h", 0),
                    })
                return {"coins": coins}
            else:
                # Fallback mock data
                return {"coins": get_mock_prices()}
    except Exception as e:
        logger.error(f"CoinGecko API error: {e}")
        return {"coins": get_mock_prices()}

def get_mock_prices():
    return [
        {"id": "bitcoin", "symbol": "BTC", "name": "Bitcoin", "image": "https://assets.coingecko.com/coins/images/1/large/bitcoin.png", "current_price": 66655.51, "price_change_percentage_24h": -0.54, "market_cap": 1310000000000, "total_volume": 28000000000, "high_24h": 67200, "low_24h": 66100},
        {"id": "ethereum", "symbol": "ETH", "name": "Ethereum", "image": "https://assets.coingecko.com/coins/images/279/large/ethereum.png", "current_price": 1991.64, "price_change_percentage_24h": -1.71, "market_cap": 240000000000, "total_volume": 15000000000, "high_24h": 2030, "low_24h": 1975},
        {"id": "binancecoin", "symbol": "BNB", "name": "BNB", "image": "https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png", "current_price": 610.96, "price_change_percentage_24h": -1.03, "market_cap": 90000000000, "total_volume": 2000000000, "high_24h": 618, "low_24h": 605},
        {"id": "bitcoin-cash", "symbol": "BCH", "name": "Bitcoin Cash", "image": "https://assets.coingecko.com/coins/images/780/large/bitcoin-cash-circle.png", "current_price": 479.77, "price_change_percentage_24h": -0.56, "market_cap": 9500000000, "total_volume": 400000000, "high_24h": 485, "low_24h": 475},
        {"id": "ethereum-classic", "symbol": "ETC", "name": "Ethereum Classic", "image": "https://assets.coingecko.com/coins/images/453/large/ethereum-classic-logo.png", "current_price": 7.99, "price_change_percentage_24h": -2.46, "market_cap": 1150000000, "total_volume": 150000000, "high_24h": 8.2, "low_24h": 7.85},
        {"id": "shiba-inu", "symbol": "SHIB", "name": "Shiba Inu", "image": "https://assets.coingecko.com/coins/images/11939/large/shiba.png", "current_price": 0.00000578, "price_change_percentage_24h": -2.69, "market_cap": 3400000000, "total_volume": 200000000, "high_24h": 0.000006, "low_24h": 0.0000057},
        {"id": "tron", "symbol": "TRX", "name": "TRON", "image": "https://assets.coingecko.com/coins/images/1094/large/tron-logo.png", "current_price": 0.1234, "price_change_percentage_24h": 0.45, "market_cap": 10800000000, "total_volume": 500000000, "high_24h": 0.125, "low_24h": 0.122},
        {"id": "solana", "symbol": "SOL", "name": "Solana", "image": "https://assets.coingecko.com/coins/images/4128/large/solana.png", "current_price": 148.32, "price_change_percentage_24h": 1.2, "market_cap": 64000000000, "total_volume": 3000000000, "high_24h": 150, "low_24h": 146},
        {"id": "dogecoin", "symbol": "DOGE", "name": "Dogecoin", "image": "https://assets.coingecko.com/coins/images/5/large/dogecoin.png", "current_price": 0.164, "price_change_percentage_24h": -1.1, "market_cap": 23000000000, "total_volume": 1500000000, "high_24h": 0.167, "low_24h": 0.162},
        {"id": "ripple", "symbol": "XRP", "name": "XRP", "image": "https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png", "current_price": 0.532, "price_change_percentage_24h": -0.8, "market_cap": 28500000000, "total_volume": 1200000000, "high_24h": 0.54, "low_24h": 0.528},
    ]

# --- Favorites ---
@api_router.post("/favorites/add")
async def add_favorite(input_data: FavoriteInput, request: Request):
    user = await get_current_user(request)
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$addToSet": {"favorites": input_data.coin_id}})
    return {"message": "Added to favorites"}

@api_router.post("/favorites/remove")
async def remove_favorite(input_data: FavoriteInput, request: Request):
    user = await get_current_user(request)
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$pull": {"favorites": input_data.coin_id}})
    return {"message": "Removed from favorites"}

@api_router.get("/favorites")
async def get_favorites(request: Request):
    user = await get_current_user(request)
    full_user = await db.users.find_one({"_id": ObjectId(user["_id"])}, {"favorites": 1, "_id": 0})
    return {"favorites": full_user.get("favorites", [])}

# --- Chat Room (WebSocket) ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[dict] = []

    async def connect(self, websocket: WebSocket, user_name: str):
        await websocket.accept()
        self.active_connections.append({"ws": websocket, "name": user_name})

    def disconnect(self, websocket: WebSocket):
        self.active_connections = [c for c in self.active_connections if c["ws"] != websocket]

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection["ws"].send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

@app.websocket("/api/ws/chat")
async def websocket_chat(websocket: WebSocket):
    user_name = websocket.query_params.get("name", "Anonymous")
    await manager.connect(websocket, user_name)
    # Send last 50 messages
    messages = await db.chat_messages.find({}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(50)
    messages.reverse()
    for msg in messages:
        await websocket.send_json(msg)
    # Broadcast join
    await manager.broadcast({"type": "system", "text": f"{user_name} joined the chat", "timestamp": datetime.now(timezone.utc).isoformat()})
    try:
        while True:
            data = await websocket.receive_text()
            parsed = json.loads(data)
            msg_doc = {
                "type": "message",
                "name": user_name,
                "text": parsed.get("text", ""),
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            await db.chat_messages.insert_one({**msg_doc})
            await manager.broadcast(msg_doc)
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        await manager.broadcast({"type": "system", "text": f"{user_name} left the chat", "timestamp": datetime.now(timezone.utc).isoformat()})

# --- AI Quant ---
@api_router.post("/ai-quant")
async def ai_quant_analysis(input_data: AIQuantInput, request: Request):
    user = await get_current_user(request)
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        api_key = os.environ.get("EMERGENT_LLM_KEY", "")
        chat = LlmChat(
            api_key=api_key,
            session_id=f"quant-{user['_id']}-{uuid.uuid4().hex[:8]}",
            system_message="You are an expert cryptocurrency quantitative analyst. Provide concise, actionable trading insights based on technical analysis, market sentiment, and on-chain metrics. Include risk warnings. Format responses with clear sections: Analysis, Strategy, Risk Level, and Key Levels."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        coins_context = ""
        if input_data.coins:
            coins_context = f" Focus on these coins: {', '.join(input_data.coins)}."
        
        user_message = UserMessage(text=f"{input_data.query}{coins_context}")
        response = await chat.send_message(user_message)
        
        # Store in DB
        await db.ai_quant_history.insert_one({
            "user_id": user["_id"],
            "query": input_data.query,
            "response": response,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        return {"response": response}
    except Exception as e:
        logger.error(f"AI Quant error: {e}")
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")

@api_router.get("/ai-quant/history")
async def ai_quant_history(request: Request):
    user = await get_current_user(request)
    history = await db.ai_quant_history.find(
        {"user_id": user["_id"]}, {"_id": 0}
    ).sort("timestamp", -1).limit(20).to_list(20)
    return {"history": history}

# --- Notifications ---
@api_router.get("/notifications")
async def get_notifications(request: Request):
    user = await get_current_user(request)
    notifs = await db.notifications.find(
        {"user_id": user["_id"]}, {"_id": 0}
    ).sort("timestamp", -1).limit(50).to_list(50)
    unread = await db.notifications.count_documents({"user_id": user["_id"], "read": False})
    return {"notifications": notifs, "unread_count": unread}

@api_router.post("/notifications/read-all")
async def mark_all_read(request: Request):
    user = await get_current_user(request)
    await db.notifications.update_many({"user_id": user["_id"], "read": False}, {"$set": {"read": True}})
    return {"message": "All notifications marked as read"}

# --- Wallet / Transactions ---
@api_router.get("/wallet/balance")
async def get_balance(request: Request):
    user = await get_current_user(request)
    wallet = await db.wallets.find_one({"user_id": user["_id"]}, {"_id": 0})
    if not wallet:
        wallet = {"user_id": user["_id"], "balances": {"USDT": 0.0, "BTC": 0.0, "ETH": 0.0}}
        await db.wallets.insert_one({**wallet})
    return {"balances": wallet.get("balances", {})}

@api_router.post("/wallet/deposit")
async def deposit(input_data: DepositInput, request: Request):
    user = await get_current_user(request)
    if input_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    wallet = await db.wallets.find_one({"user_id": user["_id"]})
    if not wallet:
        await db.wallets.insert_one({"user_id": user["_id"], "balances": {"USDT": 0.0, "BTC": 0.0, "ETH": 0.0}})
    await db.wallets.update_one(
        {"user_id": user["_id"]},
        {"$inc": {f"balances.{input_data.currency}": input_data.amount}}
    )
    tx = {
        "user_id": user["_id"],
        "type": "deposit",
        "amount": input_data.amount,
        "currency": input_data.currency,
        "status": "completed",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one({**tx})
    await create_notification(
        user["_id"], "deposit",
        "Deposit Received",
        f"Your deposit of {input_data.amount} {input_data.currency} has been credited to your account."
    )
    return {"message": f"Deposited {input_data.amount} {input_data.currency}", "status": "completed"}

@api_router.post("/wallet/withdraw")
async def withdraw(input_data: WithdrawInput, request: Request):
    user = await get_current_user(request)
    if input_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    wallet = await db.wallets.find_one({"user_id": user["_id"]})
    current_balance = wallet.get("balances", {}).get(input_data.currency, 0) if wallet else 0
    if current_balance < input_data.amount:
        raise HTTPException(status_code=400, detail=f"Insufficient {input_data.currency} balance")
    await db.wallets.update_one(
        {"user_id": user["_id"]},
        {"$inc": {f"balances.{input_data.currency}": -input_data.amount}}
    )
    tx = {
        "user_id": user["_id"],
        "type": "withdrawal",
        "amount": input_data.amount,
        "currency": input_data.currency,
        "address": input_data.address,
        "status": "completed",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.transactions.insert_one({**tx})
    await create_notification(
        user["_id"], "withdrawal",
        "Withdrawal Successful",
        f"Your withdrawal of {input_data.amount} {input_data.currency} to {input_data.address[:10]}... has been processed."
    )
    return {"message": f"Withdrew {input_data.amount} {input_data.currency}", "status": "completed"}

@api_router.post("/wallet/transfer")
async def transfer(input_data: TransferInput, request: Request):
    user = await get_current_user(request)
    if input_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    recipient = await db.users.find_one({"email": input_data.to_email.strip().lower()})
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")
    if str(recipient["_id"]) == user["_id"]:
        raise HTTPException(status_code=400, detail="Cannot transfer to yourself")
    wallet = await db.wallets.find_one({"user_id": user["_id"]})
    current_balance = wallet.get("balances", {}).get(input_data.currency, 0) if wallet else 0
    if current_balance < input_data.amount:
        raise HTTPException(status_code=400, detail=f"Insufficient {input_data.currency} balance")
    # Debit sender
    await db.wallets.update_one(
        {"user_id": user["_id"]},
        {"$inc": {f"balances.{input_data.currency}": -input_data.amount}}
    )
    # Credit recipient
    rec_wallet = await db.wallets.find_one({"user_id": str(recipient["_id"])})
    if not rec_wallet:
        await db.wallets.insert_one({"user_id": str(recipient["_id"]), "balances": {"USDT": 0.0, "BTC": 0.0, "ETH": 0.0}})
    await db.wallets.update_one(
        {"user_id": str(recipient["_id"])},
        {"$inc": {f"balances.{input_data.currency}": input_data.amount}}
    )
    ts = datetime.now(timezone.utc).isoformat()
    await db.transactions.insert_one({"user_id": user["_id"], "type": "transfer_out", "amount": input_data.amount, "currency": input_data.currency, "to_email": input_data.to_email, "status": "completed", "timestamp": ts})
    await db.transactions.insert_one({"user_id": str(recipient["_id"]), "type": "transfer_in", "amount": input_data.amount, "currency": input_data.currency, "from_email": user["email"], "status": "completed", "timestamp": ts})
    await create_notification(user["_id"], "transfer", "Transfer Sent", f"You sent {input_data.amount} {input_data.currency} to {input_data.to_email}.")
    await create_notification(str(recipient["_id"]), "transfer", "Transfer Received", f"You received {input_data.amount} {input_data.currency} from {user['email']}.")
    return {"message": f"Transferred {input_data.amount} {input_data.currency} to {input_data.to_email}", "status": "completed"}

@api_router.get("/wallet/transactions")
async def get_transactions(request: Request):
    user = await get_current_user(request)
    txs = await db.transactions.find({"user_id": user["_id"]}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(50)
    return {"transactions": txs}

# --- Follow / Traders ---
@api_router.get("/traders")
async def get_traders(request: Request):
    await get_current_user(request)
    traders = await db.traders.find({}, {"_id": 0}).to_list(50)
    if not traders:
        traders = [
            {"id": "t1", "name": "CryptoWhale", "pnl_30d": 12.5, "win_rate": 68, "followers": 1240, "avatar": "CW"},
            {"id": "t2", "name": "BitMaster", "pnl_30d": 8.3, "win_rate": 72, "followers": 890, "avatar": "BM"},
            {"id": "t3", "name": "SatoshiFan", "pnl_30d": 15.1, "win_rate": 61, "followers": 2100, "avatar": "SF"},
            {"id": "t4", "name": "AltHunter", "pnl_30d": -2.1, "win_rate": 55, "followers": 430, "avatar": "AH"},
            {"id": "t5", "name": "DeFiPro", "pnl_30d": 22.7, "win_rate": 74, "followers": 3200, "avatar": "DP"},
        ]
    return {"traders": traders}

@api_router.post("/follow")
async def follow_trader(input_data: FollowInput, request: Request):
    user = await get_current_user(request)
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$addToSet": {"following": input_data.trader_id}})
    await create_notification(user["_id"], "follow", "New Follow", f"You are now following trader {input_data.trader_id}.")
    return {"message": "Followed successfully"}

@api_router.post("/unfollow")
async def unfollow_trader(input_data: FollowInput, request: Request):
    user = await get_current_user(request)
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$pull": {"following": input_data.trader_id}})
    return {"message": "Unfollowed successfully"}

@api_router.get("/following")
async def get_following(request: Request):
    user = await get_current_user(request)
    full_user = await db.users.find_one({"_id": ObjectId(user["_id"])}, {"following": 1, "_id": 0})
    return {"following": full_user.get("following", [])}

# --- Team / Referral ---
@api_router.get("/team/info")
async def get_team_info(request: Request):
    user = await get_current_user(request)
    referral_code = user.get("referral_code")
    if not referral_code:
        referral_code = f"REF{user['_id'][-6:].upper()}"
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": {"referral_code": referral_code}})
    referrals = await db.users.count_documents({"referred_by": user["_id"]})
    return {"referral_code": referral_code, "total_referrals": referrals, "total_earnings": referrals * 5.0}

# --- Finance Products ---
@api_router.get("/finance/products")
async def get_finance_products(request: Request):
    await get_current_user(request)
    products = [
        {"id": "f1", "name": "USDT Flexible Savings", "apy": 4.5, "min_amount": 10, "currency": "USDT", "lock_period": "Flexible", "type": "savings"},
        {"id": "f2", "name": "BTC Staking", "apy": 2.1, "min_amount": 0.001, "currency": "BTC", "lock_period": "30 days", "type": "staking"},
        {"id": "f3", "name": "ETH 2.0 Staking", "apy": 3.8, "min_amount": 0.01, "currency": "ETH", "lock_period": "90 days", "type": "staking"},
        {"id": "f4", "name": "USDT Fixed Deposit", "apy": 8.2, "min_amount": 100, "currency": "USDT", "lock_period": "60 days", "type": "fixed"},
        {"id": "f5", "name": "BNB Launchpool", "apy": 12.0, "min_amount": 1, "currency": "BNB", "lock_period": "14 days", "type": "launchpool"},
    ]
    return {"products": products}

# --- Crypto Price History (for charts) ---
@api_router.get("/crypto/history/{coin_id}")
async def get_price_history(coin_id: str, days: int = 7):
    try:
        async with httpx.AsyncClient(timeout=10) as http_client:
            resp = await http_client.get(
                f"{COINGECKO_BASE}/coins/{coin_id}/market_chart",
                params={"vs_currency": "usd", "days": days, "interval": "daily" if days > 2 else "hourly"}
            )
            if resp.status_code == 200:
                data = resp.json()
                prices = [{"time": p[0], "price": p[1]} for p in data.get("prices", [])]
                volumes = [{"time": v[0], "volume": v[1]} for v in data.get("total_volumes", [])]
                return {"prices": prices, "volumes": volumes}
    except Exception as e:
        logger.error(f"Price history error: {e}")
    # Fallback mock data
    import random
    now = datetime.now(timezone.utc)
    base_prices = {"bitcoin": 66500, "ethereum": 1990, "binancecoin": 610, "solana": 148, "dogecoin": 0.164}
    base = base_prices.get(coin_id, 100)
    prices = []
    volumes = []
    points = days * 24 if days <= 2 else days
    for i in range(points):
        ts = (now - timedelta(hours=(points - i) * (1 if days <= 2 else 24))).timestamp() * 1000
        drift = random.uniform(-0.02, 0.02)
        base = base * (1 + drift)
        prices.append({"time": ts, "price": round(base, 2)})
        volumes.append({"time": ts, "volume": round(random.uniform(1e8, 5e9), 0)})
    return {"prices": prices, "volumes": volumes}

# --- Order Book & Trading ---
class PlaceOrderInput(BaseModel):
    pair: str
    side: str  # buy or sell
    order_type: str  # limit or market
    price: Optional[float] = None
    amount: float

@api_router.get("/orderbook/{pair}")
async def get_orderbook(pair: str):
    import random
    symbol = pair.split("_")[0].upper() if "_" in pair else pair.upper()
    base_prices = {"BTC": 66500, "ETH": 1990, "BNB": 610, "SOL": 148, "DOGE": 0.164, "XRP": 0.532}
    mid = base_prices.get(symbol, 100)
    asks = []
    bids = []
    for i in range(15):
        spread = mid * 0.0002 * (i + 1)
        ask_price = round(mid + spread, 2 if mid > 1 else 6)
        bid_price = round(mid - spread, 2 if mid > 1 else 6)
        asks.append({"price": ask_price, "amount": round(random.uniform(0.01, 5.0), 4), "total": 0})
        bids.append({"price": bid_price, "amount": round(random.uniform(0.01, 5.0), 4), "total": 0})
    # Calculate cumulative totals
    cum = 0
    for a in asks:
        cum += a["amount"]
        a["total"] = round(cum, 4)
    cum = 0
    for b in bids:
        cum += b["amount"]
        b["total"] = round(cum, 4)
    return {"asks": asks, "bids": bids, "mid_price": mid}

@api_router.post("/orders/place")
async def place_order(input_data: PlaceOrderInput, request: Request):
    user = await get_current_user(request)
    if input_data.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    if input_data.side not in ("buy", "sell"):
        raise HTTPException(status_code=400, detail="Side must be buy or sell")
    if input_data.order_type == "limit" and (not input_data.price or input_data.price <= 0):
        raise HTTPException(status_code=400, detail="Limit order requires a positive price")
    order = {
        "user_id": user["_id"],
        "pair": input_data.pair,
        "side": input_data.side,
        "order_type": input_data.order_type,
        "price": input_data.price,
        "amount": input_data.amount,
        "status": "filled" if input_data.order_type == "market" else "open",
        "filled_at": datetime.now(timezone.utc).isoformat() if input_data.order_type == "market" else None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.orders.insert_one({**order})
    side_label = "bought" if input_data.side == "buy" else "sold"
    await create_notification(
        user["_id"], "trade",
        f"Order {order['status'].capitalize()}",
        f"You {side_label} {input_data.amount} {input_data.pair.replace('_', '/')} via {input_data.order_type} order."
    )
    return {"message": f"Order placed: {input_data.side} {input_data.amount} {input_data.pair}", "status": order["status"]}

@api_router.get("/orders")
async def get_orders(request: Request):
    user = await get_current_user(request)
    orders = await db.orders.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return {"orders": orders}

@api_router.get("/crypto/coin/{coin_id}")
async def get_coin_detail(coin_id: str):
    try:
        async with httpx.AsyncClient(timeout=10) as http_client:
            resp = await http_client.get(f"{COINGECKO_BASE}/coins/{coin_id}", params={"localization": "false", "tickers": "false", "community_data": "false", "developer_data": "false"})
            if resp.status_code == 200:
                d = resp.json()
                md = d.get("market_data", {})
                return {
                    "id": d.get("id"), "symbol": d.get("symbol", "").upper(), "name": d.get("name"),
                    "image": d.get("image", {}).get("large", ""),
                    "current_price": md.get("current_price", {}).get("usd", 0),
                    "price_change_24h": md.get("price_change_percentage_24h", 0),
                    "market_cap": md.get("market_cap", {}).get("usd", 0),
                    "total_volume": md.get("total_volume", {}).get("usd", 0),
                    "high_24h": md.get("high_24h", {}).get("usd", 0),
                    "low_24h": md.get("low_24h", {}).get("usd", 0),
                    "circulating_supply": md.get("circulating_supply", 0),
                    "total_supply": md.get("total_supply", 0),
                    "ath": md.get("ath", {}).get("usd", 0),
                    "atl": md.get("atl", {}).get("usd", 0),
                    "description": d.get("description", {}).get("en", "")[:300],
                }
    except Exception as e:
        logger.error(f"Coin detail error: {e}")
    # Fallback
    mock_map = {c["id"]: c for c in get_mock_prices()}
    if coin_id in mock_map:
        c = mock_map[coin_id]
        return {**c, "circulating_supply": 0, "total_supply": 0, "ath": 0, "atl": 0, "description": ""}
    raise HTTPException(status_code=404, detail="Coin not found")

# ======================================================================
# BLOCKCHAIN WALLET SYSTEM
# ======================================================================
import hmac
import hashlib

ALCHEMY_API_KEY = os.environ.get("ALCHEMY_API_KEY", "")
ALCHEMY_WEBHOOK_SECRET = os.environ.get("ALCHEMY_WEBHOOK_SECRET", "")
COINBASE_CDP_KEY_ID = os.environ.get("COINBASE_CDP_KEY_ID", "")

SUPPORTED_NETWORKS = {
    "ETH": {"name": "Ethereum", "chain": "ETH", "explorer": "https://etherscan.io/tx/", "confirmations": 12, "type": "ERC-20"},
    "BTC": {"name": "Bitcoin", "chain": "BTC", "explorer": "https://blockchain.info/tx/", "confirmations": 3, "type": "Native"},
    "BSC": {"name": "BNB Smart Chain", "chain": "BSC", "explorer": "https://bscscan.com/tx/", "confirmations": 15, "type": "BEP-20"},
    "TRX": {"name": "TRON", "chain": "TRX", "explorer": "https://tronscan.org/#/transaction/", "confirmations": 19, "type": "TRC-20"},
}

SUPPORTED_TOKENS = {
    "BTC": {"symbol": "BTC", "network": "BTC", "decimals": 8},
    "ETH": {"symbol": "ETH", "network": "ETH", "decimals": 18},
    "USDT_ERC20": {"symbol": "USDT", "network": "ETH", "decimals": 6, "contract": "0xdAC17F958D2ee523a2206206994597C13D831ec7"},
    "USDT_TRC20": {"symbol": "USDT", "network": "TRX", "decimals": 6, "contract": "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"},
    "USDT_BEP20": {"symbol": "USDT", "network": "BSC", "decimals": 18, "contract": "0x55d398326f99059fF775485246999027B3197955"},
    "BNB": {"symbol": "BNB", "network": "BSC", "decimals": 18},
}

# --- Pydantic Models for Wallet ---
class CreateDepositRequest(BaseModel):
    network: str  # ETH, BTC, BSC, TRX
    token: str = "native"  # native, USDT, etc

class BlockchainTxUpdate(BaseModel):
    tx_hash: str
    status: str  # pending, confirming, confirmed, failed
    confirmations: int = 0

# --- Generate deposit address for user ---
def generate_deposit_address(user_id: str, network: str) -> str:
    """Generate a deterministic deposit address per user per network.
    In production, use HD wallet derivation or Coinbase Commerce."""
    seed = f"{user_id}:{network}:{os.environ.get('JWT_SECRET', 'salt')}"
    h = hashlib.sha256(seed.encode()).hexdigest()
    if network == "ETH" or network == "BSC":
        return "0x" + h[:40]
    elif network == "BTC":
        return "bc1q" + h[:38]
    elif network == "TRX":
        return "T" + h[:33].upper()
    return "0x" + h[:40]

# --- Blockchain Deposit Endpoints ---
@api_router.post("/blockchain/deposit/create")
async def create_deposit_address(input_data: CreateDepositRequest, request: Request):
    user = await get_current_user(request)
    network = input_data.network.upper()
    if network not in SUPPORTED_NETWORKS:
        raise HTTPException(status_code=400, detail=f"Unsupported network: {network}")

    # Check if user already has address for this network
    existing = await db.deposit_addresses.find_one({"user_id": user["_id"], "network": network})
    if existing:
        existing.pop("_id", None)
        return existing

    address = generate_deposit_address(user["_id"], network)
    net_info = SUPPORTED_NETWORKS[network]
    doc = {
        "user_id": user["_id"],
        "network": network,
        "network_name": net_info["name"],
        "token_type": net_info["type"],
        "address": address,
        "confirmations_required": net_info["confirmations"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "active": True,
    }
    await db.deposit_addresses.insert_one({**doc})
    return doc

@api_router.get("/blockchain/deposit/addresses")
async def get_deposit_addresses(request: Request):
    user = await get_current_user(request)
    addresses = await db.deposit_addresses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(20)
    return {"addresses": addresses}

# --- Blockchain Transaction Tracking ---
@api_router.get("/blockchain/transactions")
async def get_blockchain_transactions(request: Request):
    user = await get_current_user(request)
    txs = await db.blockchain_txs.find(
        {"user_id": user["_id"]}, {"_id": 0}
    ).sort("timestamp", -1).limit(100).to_list(100)
    return {"transactions": txs}

@api_router.get("/blockchain/transaction/{tx_hash}")
async def get_transaction_detail(tx_hash: str, request: Request):
    user = await get_current_user(request)
    tx = await db.blockchain_txs.find_one({"tx_hash": tx_hash, "user_id": user["_id"]}, {"_id": 0})
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx

# --- Internal: Credit user after confirmed deposit ---
async def credit_deposit(user_id: str, amount: float, currency: str, tx_hash: str, network: str):
    """Credit user wallet after blockchain confirmation. Dedup by tx_hash."""
    existing_tx = await db.blockchain_txs.find_one({"tx_hash": tx_hash, "status": "confirmed"})
    if existing_tx:
        logger.warning(f"Duplicate credit attempt for tx {tx_hash}")
        return False

    # Credit wallet
    wallet = await db.wallets.find_one({"user_id": user_id})
    if not wallet:
        await db.wallets.insert_one({"user_id": user_id, "balances": {"USDT": 0.0, "BTC": 0.0, "ETH": 0.0}})
    await db.wallets.update_one(
        {"user_id": user_id},
        {"$inc": {f"balances.{currency}": amount}}
    )

    # Update tx status
    await db.blockchain_txs.update_one(
        {"tx_hash": tx_hash},
        {"$set": {"status": "confirmed", "confirmed_at": datetime.now(timezone.utc).isoformat()}}
    )

    # Create notification
    net_info = SUPPORTED_NETWORKS.get(network, {})
    explorer_url = net_info.get("explorer", "") + tx_hash
    await create_notification(
        user_id, "deposit",
        "Deposit Confirmed",
        f"Your deposit of {amount} {currency} on {network} has been confirmed. TX: {tx_hash[:16]}..."
    )

    # Log to transactions collection too
    await db.transactions.insert_one({
        "user_id": user_id,
        "type": "blockchain_deposit",
        "amount": amount,
        "currency": currency,
        "network": network,
        "tx_hash": tx_hash,
        "status": "completed",
        "timestamp": datetime.now(timezone.utc).isoformat()
    })

    logger.info(f"Credited {amount} {currency} to user {user_id} | tx: {tx_hash}")
    return True

# --- Coinbase Commerce Webhook ---
@app.post("/api/webhooks/coinbase")
async def coinbase_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("X-CC-Webhook-Signature", "")

    # Verify signature if secret is configured
    webhook_secret = os.environ.get("COINBASE_WEBHOOK_SECRET", "")
    if webhook_secret and sig:
        computed = hmac.new(webhook_secret.encode(), body, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(computed, sig):
            logger.warning("Invalid Coinbase webhook signature")
            raise HTTPException(status_code=401, detail="Invalid signature")

    try:
        payload = json.loads(body)
        event_type = payload.get("type", "")
        charge_data = payload.get("data", {})
        charge_id = charge_data.get("id", "")

        # Store raw webhook
        await db.webhook_logs.insert_one({
            "provider": "coinbase",
            "event_type": event_type,
            "charge_id": charge_id,
            "payload": charge_data,
            "received_at": datetime.now(timezone.utc).isoformat()
        })

        if event_type == "charge:confirmed":
            # Find the charge in our DB
            charge = await db.coinbase_charges.find_one({"charge_id": charge_id})
            if charge:
                payments = charge_data.get("payments", [])
                for payment in payments:
                    tx_hash = payment.get("transaction_id", "") or payment.get("transaction_hash", "")
                    crypto_amount = payment.get("value", {}).get("crypto", {})
                    amount = float(crypto_amount.get("amount", 0))
                    currency = crypto_amount.get("currency", "").upper()
                    network = payment.get("network", "ethereum")
                    net_map = {"ethereum": "ETH", "bitcoin": "BTC", "binance_smart_chain": "BSC", "tron": "TRX"}
                    mapped_net = net_map.get(network, "ETH")

                    if tx_hash and amount > 0:
                        # Record blockchain tx
                        await db.blockchain_txs.update_one(
                            {"tx_hash": tx_hash},
                            {"$set": {
                                "user_id": charge["user_id"],
                                "tx_hash": tx_hash,
                                "amount": amount,
                                "currency": currency,
                                "network": mapped_net,
                                "status": "confirmed",
                                "source": "coinbase_commerce",
                                "charge_id": charge_id,
                                "confirmations": 99,
                                "timestamp": datetime.now(timezone.utc).isoformat(),
                                "confirmed_at": datetime.now(timezone.utc).isoformat(),
                            }},
                            upsert=True
                        )
                        await credit_deposit(charge["user_id"], amount, currency, tx_hash, mapped_net)

                # Update charge status
                await db.coinbase_charges.update_one(
                    {"charge_id": charge_id},
                    {"$set": {"status": "confirmed", "confirmed_at": datetime.now(timezone.utc).isoformat()}}
                )

        elif event_type == "charge:pending":
            await db.coinbase_charges.update_one(
                {"charge_id": charge_id},
                {"$set": {"status": "pending_confirmation"}}
            )

        elif event_type == "charge:failed":
            await db.coinbase_charges.update_one(
                {"charge_id": charge_id},
                {"$set": {"status": "failed", "failed_at": datetime.now(timezone.utc).isoformat()}}
            )
            charge = await db.coinbase_charges.find_one({"charge_id": charge_id})
            if charge:
                await create_notification(charge["user_id"], "deposit", "Deposit Failed", f"Your deposit (charge {charge_id[:8]}...) has failed.")

        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Coinbase webhook error: {e}")
        raise HTTPException(status_code=500, detail="Webhook processing error")

# --- Alchemy Address Activity Webhook ---
@app.post("/api/webhooks/alchemy")
async def alchemy_webhook(request: Request):
    body = await request.body()

    # Verify signature if configured
    alchemy_secret = os.environ.get("ALCHEMY_WEBHOOK_SECRET", "")
    if alchemy_secret:
        sig = request.headers.get("X-Alchemy-Signature", "")
        if sig:
            computed = hmac.new(alchemy_secret.encode(), body, hashlib.sha256).hexdigest()
            if not hmac.compare_digest(computed, sig):
                raise HTTPException(status_code=401, detail="Invalid Alchemy signature")

    try:
        payload = json.loads(body)
        event = payload.get("event", {})
        activity = event.get("activity", [])

        await db.webhook_logs.insert_one({
            "provider": "alchemy",
            "payload": payload,
            "received_at": datetime.now(timezone.utc).isoformat()
        })

        for act in activity:
            to_address = act.get("toAddress", "").lower()
            tx_hash = act.get("hash", "")
            value = float(act.get("value", 0))
            asset = act.get("asset", "ETH").upper()
            category = act.get("category", "")

            if not tx_hash or value <= 0:
                continue

            # Check if to_address belongs to a user
            deposit_addr = await db.deposit_addresses.find_one({"address": {"$regex": to_address, "$options": "i"}, "network": "ETH"})
            if not deposit_addr:
                continue

            user_id = deposit_addr["user_id"]

            # Dedup check
            existing = await db.blockchain_txs.find_one({"tx_hash": tx_hash})
            if existing and existing.get("status") == "confirmed":
                continue

            # Record transaction
            await db.blockchain_txs.update_one(
                {"tx_hash": tx_hash},
                {"$set": {
                    "user_id": user_id,
                    "tx_hash": tx_hash,
                    "amount": value,
                    "currency": asset,
                    "network": "ETH",
                    "status": "confirming",
                    "source": "alchemy_webhook",
                    "to_address": to_address,
                    "category": category,
                    "confirmations": 0,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }},
                upsert=True
            )

            await create_notification(
                user_id, "deposit",
                "Deposit Detected",
                f"Incoming {value} {asset} detected on Ethereum. Waiting for confirmations..."
            )

            # For simplicity, auto-confirm after detection (in production, poll for confirmations)
            await credit_deposit(user_id, value, asset, tx_hash, "ETH")

        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Alchemy webhook error: {e}")
        raise HTTPException(status_code=500, detail="Webhook processing error")

# --- Simulate Blockchain Deposit (for testing) ---
class SimulateDepositInput(BaseModel):
    network: str
    token: str
    amount: float
    tx_hash: Optional[str] = None

@api_router.post("/blockchain/deposit/simulate")
async def simulate_deposit(input_data: SimulateDepositInput, request: Request):
    """Simulate a blockchain deposit for testing purposes."""
    user = await get_current_user(request)
    tx_hash = input_data.tx_hash or f"0x{uuid.uuid4().hex}{uuid.uuid4().hex[:24]}"
    network = input_data.network.upper()
    if network not in SUPPORTED_NETWORKS:
        raise HTTPException(status_code=400, detail="Unsupported network")

    # Dedup
    existing = await db.blockchain_txs.find_one({"tx_hash": tx_hash})
    if existing:
        raise HTTPException(status_code=400, detail="Transaction already processed")

    net_info = SUPPORTED_NETWORKS[network]
    # Get or create deposit address
    addr = await db.deposit_addresses.find_one({"user_id": user["_id"], "network": network})
    to_address = addr["address"] if addr else generate_deposit_address(user["_id"], network)

    # Record as pending first
    tx_doc = {
        "user_id": user["_id"],
        "tx_hash": tx_hash,
        "amount": input_data.amount,
        "currency": input_data.token.upper(),
        "network": network,
        "status": "pending",
        "source": "simulated",
        "to_address": to_address,
        "confirmations": 0,
        "confirmations_required": net_info["confirmations"],
        "explorer_url": net_info["explorer"] + tx_hash,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    await db.blockchain_txs.insert_one({**tx_doc})

    await create_notification(
        user["_id"], "deposit", "Deposit Detected",
        f"Incoming {input_data.amount} {input_data.token.upper()} on {net_info['name']}. Waiting for {net_info['confirmations']} confirmations..."
    )

    # Simulate confirmation (in production this comes from webhooks)
    await db.blockchain_txs.update_one(
        {"tx_hash": tx_hash},
        {"$set": {"status": "confirming", "confirmations": net_info["confirmations"] // 2}}
    )

    # Final confirmation
    await credit_deposit(user["_id"], input_data.amount, input_data.token.upper(), tx_hash, network)
    await db.blockchain_txs.update_one(
        {"tx_hash": tx_hash},
        {"$set": {"confirmations": net_info["confirmations"]}}
    )

    return {
        "message": f"Deposit of {input_data.amount} {input_data.token.upper()} confirmed on {network}",
        "tx_hash": tx_hash,
        "explorer_url": net_info["explorer"] + tx_hash,
        "status": "confirmed"
    }

# --- Networks & Tokens Info ---
@api_router.get("/blockchain/networks")
async def get_supported_networks():
    return {"networks": SUPPORTED_NETWORKS, "tokens": SUPPORTED_TOKENS}

# ======================================================================
# ADMIN DASHBOARD
# ======================================================================
async def require_admin(request: Request):
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

@api_router.get("/admin/deposits")
async def admin_get_deposits(request: Request):
    await require_admin(request)
    txs = await db.blockchain_txs.find({}, {"_id": 0}).sort("timestamp", -1).limit(200).to_list(200)
    # Enrich with user info
    for tx in txs:
        user = await db.users.find_one({"_id": ObjectId(tx["user_id"]) if ObjectId.is_valid(tx.get("user_id", "")) else None}, {"email": 1, "name": 1, "_id": 0})
        tx["user_email"] = user.get("email", "unknown") if user else "unknown"
        tx["user_name"] = user.get("name", "unknown") if user else "unknown"
    return {"deposits": txs}

@api_router.get("/admin/deposits/stats")
async def admin_deposit_stats(request: Request):
    await require_admin(request)
    total_deposits = await db.blockchain_txs.count_documents({"status": "confirmed"})
    pending_deposits = await db.blockchain_txs.count_documents({"status": {"$in": ["pending", "confirming"]}})
    failed_deposits = await db.blockchain_txs.count_documents({"status": "failed"})

    # Sum by currency
    pipeline = [
        {"$match": {"status": "confirmed"}},
        {"$group": {"_id": "$currency", "total": {"$sum": "$amount"}, "count": {"$sum": 1}}}
    ]
    by_currency = await db.blockchain_txs.aggregate(pipeline).to_list(20)

    # Sum by network
    net_pipeline = [
        {"$match": {"status": "confirmed"}},
        {"$group": {"_id": "$network", "total": {"$sum": "$amount"}, "count": {"$sum": 1}}}
    ]
    by_network = await db.blockchain_txs.aggregate(net_pipeline).to_list(20)

    return {
        "total_confirmed": total_deposits,
        "pending": pending_deposits,
        "failed": failed_deposits,
        "by_currency": {item["_id"]: {"total": item["total"], "count": item["count"]} for item in by_currency},
        "by_network": {item["_id"]: {"total": item["total"], "count": item["count"]} for item in by_network},
    }

@api_router.get("/admin/deposits/suspicious")
async def admin_suspicious_deposits(request: Request):
    await require_admin(request)
    # Flag: very large deposits, rapid succession, or simulated
    suspicious = await db.blockchain_txs.find(
        {"$or": [
            {"amount": {"$gte": 10000}},
            {"source": "simulated"},
        ]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(50).to_list(50)
    for tx in suspicious:
        user = await db.users.find_one({"_id": ObjectId(tx["user_id"]) if ObjectId.is_valid(tx.get("user_id", "")) else None}, {"email": 1, "_id": 0})
        tx["user_email"] = user.get("email", "unknown") if user else "unknown"
        tx["flag_reason"] = "large_amount" if tx.get("amount", 0) >= 10000 else "simulated"
    return {"suspicious": suspicious}

@api_router.get("/admin/webhooks")
async def admin_get_webhooks(request: Request):
    await require_admin(request)
    logs = await db.webhook_logs.find({}, {"_id": 0}).sort("received_at", -1).limit(100).to_list(100)
    return {"webhooks": logs}

@api_router.get("/admin/users")
async def admin_get_users(request: Request):
    await require_admin(request)
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(200)
    # Add wallet info
    for u in users:
        wallet = await db.wallets.find_one({"user_id": u.get("email", "")}, {"_id": 0})
        if not wallet:
            # Try by checking if user_id is stored differently
            pass
        u["balances"] = wallet.get("balances", {}) if wallet else {}
    return {"users": users}

# --- Startup ---
@app.on_event("startup")
async def startup():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.chat_messages.create_index("timestamp")
    await db.notifications.create_index([("user_id", 1), ("timestamp", -1)])
    await db.transactions.create_index([("user_id", 1), ("timestamp", -1)])
    await db.wallets.create_index("user_id", unique=True)
    await db.orders.create_index([("user_id", 1), ("created_at", -1)])
    await db.blockchain_txs.create_index("tx_hash", unique=True)
    await db.blockchain_txs.create_index([("user_id", 1), ("timestamp", -1)])
    await db.blockchain_txs.create_index("status")
    await db.deposit_addresses.create_index([("user_id", 1), ("network", 1)], unique=True)
    await db.coinbase_charges.create_index("charge_id", unique=True)
    await db.webhook_logs.create_index("received_at")
    
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "name": "Admin",
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "favorites": []
        })
        logger.info(f"Admin user seeded: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info("Admin password updated")
    
    # Write test credentials
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/refresh\n")

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
