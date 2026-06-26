"""Demo Bank Server — simulates a mock NPCI/UPI banking network.

Maintains a demo database of bank accounts (seeded from farmer registrations)
and processes DBT (Direct Benefit Transfer) transactions for subsidy payouts.

Endpoints:
  GET  /bank/accounts          — list all demo accounts (admin)
  GET  /bank/account/{acno}    — lookup account by account number
  POST /bank/transfer          — initiate a transfer (DBT)
  GET  /bank/transactions      — list all transactions
  GET  /bank/transactions/{id} — get a specific transaction
  POST /bank/register-account  — register a new demo account
"""

from __future__ import annotations

import hashlib
import logging
import random
import string
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from ..db import db
from ..security import require_admin, get_current_active_user

log = logging.getLogger(__name__)
router = APIRouter()

# ── Collections ──────────────────────────────────────────────────────────────
bank_accounts = db.demo_bank_accounts
bank_transactions = db.demo_bank_transactions

# ── Seed demo IFSC codes and bank data ───────────────────────────────────────
DEMO_BANKS = {
    "SBIN": {"name": "State Bank of India", "branch": "Demo Branch, New Delhi"},
    "HDFC": {"name": "HDFC Bank", "branch": "Demo Branch, Mumbai"},
    "ICIC": {"name": "ICICI Bank", "branch": "Demo Branch, Bangalore"},
    "PUNB": {"name": "Punjab National Bank", "branch": "Demo Branch, Chandigarh"},
    "UBIN": {"name": "Union Bank of India", "branch": "Demo Branch, Mumbai"},
    "BKID": {"name": "Bank of India", "branch": "Demo Branch, Mumbai"},
    "CNRB": {"name": "Canara Bank", "branch": "Demo Branch, Bangalore"},
    "ANDB": {"name": "Andhra Bank", "branch": "Demo Branch, Hyderabad"},
}


def _ref_id() -> str:
    return "TXN" + "".join(random.choices(string.digits, k=12))


def _npci_ref() -> str:
    return "NPCI" + "".join(random.choices(string.ascii_uppercase + string.digits, k=16))


def _hash_account(account_number: str, ifsc: str) -> str:
    return hashlib.sha256(f"{account_number}:{ifsc}".encode()).hexdigest()[:20]


# ── Request / Response models ─────────────────────────────────────────────────
class RegisterAccountRequest(BaseModel):
    account_number: str
    ifsc: str
    account_holder: str
    bank_name: str
    farmer_id: str | None = None
    initial_balance: float = 5000.0  # ₹5,000 demo starting balance


class TransferRequest(BaseModel):
    from_account: str | None = None  # None = government/MoA source
    to_account: str
    to_ifsc: str
    amount: float
    purpose: str = "Agricultural Subsidy DBT"
    application_id: str | None = None
    narration: str = "AGRI_SUBSIDY_DBT"


# ── Helpers ───────────────────────────────────────────────────────────────────
def _get_account(account_number: str, ifsc: str | None = None) -> dict:
    q: dict[str, Any] = {"account_number": account_number}
    if ifsc:
        q["ifsc"] = ifsc
    acc = bank_accounts.find_one(q)
    if not acc:
        raise HTTPException(404, f"Account {account_number} not found in demo bank")
    return acc


def _serialize(doc: dict) -> dict:
    doc = dict(doc)
    doc.pop("_id", None)
    for k, v in doc.items():
        if isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/register-account")
def register_account(body: RegisterAccountRequest):
    """Register a demo bank account. Called automatically when farmer saves bank details."""
    existing = bank_accounts.find_one({"account_number": body.account_number, "ifsc": body.ifsc})
    if existing:
        return {"message": "Account already registered", "account_id": existing.get("account_id")}

    prefix = body.ifsc[:4].upper() if len(body.ifsc) >= 4 else "DEMO"
    bank_info = DEMO_BANKS.get(prefix, {"name": body.bank_name, "branch": "Demo Branch"})

    account_id = "ACC-" + str(uuid4())[:8].upper()
    doc = {
        "account_id": account_id,
        "account_number": body.account_number,
        "account_masked": "XXXX" + body.account_number[-4:],
        "ifsc": body.ifsc.upper(),
        "account_holder": body.account_holder,
        "bank_name": bank_info["name"],
        "branch": bank_info["branch"],
        "farmer_id": body.farmer_id,
        "balance": body.initial_balance,
        "currency": "INR",
        "status": "active",
        "kyc_verified": True,
        "npci_linked": True,
        "created_at": datetime.now(timezone.utc),
        "account_hash": _hash_account(body.account_number, body.ifsc),
    }
    bank_accounts.insert_one(doc)
    log.info("Demo bank account registered: %s (%s)", account_id, body.account_number[-4:])
    return {"message": "Account registered", "account_id": account_id, "balance": body.initial_balance}


@router.post("/transfer")
def transfer(body: TransferRequest):
    """Execute a demo DBT transfer. Used by the subsidy disbursement pipeline."""
    to_acc = bank_accounts.find_one({"account_number": body.to_account, "ifsc": body.to_ifsc})
    if not to_acc:
        raise HTTPException(404, f"Beneficiary account {body.to_account} not registered in demo bank")

    if to_acc.get("status") != "active":
        raise HTTPException(400, "Beneficiary account is inactive or frozen")

    if body.amount <= 0:
        raise HTTPException(400, "Transfer amount must be positive")

    # Debit source (Government / MoA pool — always succeeds in demo mode)
    txn_id = _ref_id()
    npci_ref = _npci_ref()
    now = datetime.now(timezone.utc)

    # Credit beneficiary account
    new_balance = float(to_acc.get("balance", 0)) + body.amount
    bank_accounts.update_one(
        {"account_number": body.to_account},
        {"$set": {"balance": new_balance, "updated_at": now}},
    )

    # Record transaction
    txn = {
        "txn_id": txn_id,
        "npci_ref": npci_ref,
        "from_account": body.from_account or "GOV_AGRI_MoA",
        "to_account": body.to_account,
        "to_ifsc": body.to_ifsc,
        "to_account_masked": to_acc.get("account_masked"),
        "to_holder": to_acc.get("account_holder"),
        "bank_name": to_acc.get("bank_name"),
        "amount": body.amount,
        "currency": "INR",
        "purpose": body.purpose,
        "narration": body.narration,
        "application_id": body.application_id,
        "status": "SUCCESS",
        "timestamp": now,
        "balance_after": new_balance,
        "utr": "UTR" + "".join(random.choices(string.digits, k=18)),
    }
    bank_transactions.insert_one(txn)
    log.info("Demo transfer: ₹%.2f → %s (txn: %s)", body.amount, body.to_account[-4:], txn_id)

    return {
        "status": "SUCCESS",
        "txn_id": txn_id,
        "npci_ref": npci_ref,
        "amount": body.amount,
        "bank_name": to_acc.get("bank_name"),
        "to_account_masked": to_acc.get("account_masked"),
        "balance_after": new_balance,
        "utr": txn["utr"],
        "timestamp": now.isoformat(),
    }


@router.get("/account/{account_number}")
def get_account(account_number: str, current_user: dict = Depends(get_current_active_user)):
    """Look up a demo account by account number (masked for farmers, full for admin)."""
    acc = bank_accounts.find_one({"account_number": account_number})
    if not acc:
        # Try masked lookup
        acc = bank_accounts.find_one({"farmer_id": current_user["sub"]})
    if not acc:
        raise HTTPException(404, "Account not found")
    result = _serialize(acc)
    # Mask account number for non-admin
    if not current_user.get("is_admin"):
        result["account_number"] = result.get("account_masked", "XXXX")
    return result


@router.get("/my-account")
def my_account(current_user: dict = Depends(get_current_active_user)):
    """Get the logged-in farmer's demo bank account details."""
    acc = bank_accounts.find_one({"farmer_id": current_user["sub"]})
    if not acc:
        raise HTTPException(404, "No demo bank account found. Save your bank details first.")
    result = _serialize(acc)
    return result


@router.get("/my-transactions")
def my_transactions(current_user: dict = Depends(get_current_active_user)):
    """List all demo transactions for the logged-in farmer."""
    acc = bank_accounts.find_one({"farmer_id": current_user["sub"]})
    if not acc:
        return []
    txns = list(bank_transactions.find(
        {"to_account": acc["account_number"]},
        sort=[("timestamp", -1)],
        limit=50,
    ))
    return [_serialize(t) for t in txns]


@router.get("/accounts")
def list_accounts(_: dict = Depends(require_admin)):
    """Admin: list all demo bank accounts."""
    accs = list(bank_accounts.find({}, sort=[("created_at", -1)], limit=200))
    return [_serialize(a) for a in accs]


@router.get("/transactions")
def list_transactions(_: dict = Depends(require_admin)):
    """Admin: list all demo bank transactions."""
    txns = list(bank_transactions.find({}, sort=[("timestamp", -1)], limit=200))
    return [_serialize(t) for t in txns]


@router.get("/balance-summary")
def balance_summary(_: dict = Depends(require_admin)):
    """Admin: aggregate balance and transaction summary."""
    total_accounts = bank_accounts.count_documents({})
    total_txns = bank_transactions.count_documents({})
    pipeline = [{"$group": {"_id": None, "total_disbursed": {"$sum": "$amount"}}}]
    agg = list(bank_transactions.aggregate(pipeline))
    total_disbursed = agg[0]["total_disbursed"] if agg else 0
    return {
        "total_accounts": total_accounts,
        "total_transactions": total_txns,
        "total_disbursed_inr": round(total_disbursed, 2),
    }
