"""Tamper-Proof Audit Log.

Every audit entry is hashed with SHA-256 over the canonical JSON of the
full entry (application_id + states + timestamp + payload_hash).  The
`entry_hash` is stored with each document.

`verify_chain(application_id)` re-derives every stored entry_hash from the
raw fields and returns a per-entry pass/fail list — any mismatch signals
tampering.

Insert-only: no update/delete path exists.
"""

import hashlib
import json
import logging
from datetime import datetime, timezone
from typing import Any, Optional

from ..db import audit_log
from ..utils.hashing import hash_payload
from . import events


log = logging.getLogger(__name__)


def _canonical_json(entry: dict) -> str:
    """Return a deterministic JSON string for hashing (excluding _id and entry_hash itself)."""
    keys = ["application_id", "from_state", "to_state", "triggered_by", "timestamp", "payload_hash", "note"]
    snap: dict[str, Any] = {}
    for k in keys:
        v = entry.get(k)
        if isinstance(v, datetime):
            v = v.isoformat()
        snap[k] = v
    return json.dumps(snap, sort_keys=True, default=str)


def _sha256(data: str) -> str:
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def log(
    application_id: str,
    from_state: Optional[str],
    to_state: str,
    triggered_by: str,
    payload: Optional[dict[str, Any]] = None,
    note: Optional[str] = None,
) -> None:
    """Append an SHA-256 hashed audit entry AND publish a Redis event for live WS listeners.

    Insert-only; no update/delete path exists.
    """
    now = datetime.now(timezone.utc)
    payload_hash = hash_payload(payload) if payload is not None else None

    # Build the base entry
    entry: dict[str, Any] = {
        "application_id": application_id,
        "from_state": from_state,
        "to_state": to_state,
        "triggered_by": triggered_by,
        "timestamp": now,
        "payload_hash": payload_hash,
    }
    if note:
        entry["note"] = note

    # Compute tamper-proof entry hash (SHA-256 of canonical JSON)
    entry["entry_hash"] = _sha256(_canonical_json(entry))

    audit_log.insert_one(entry)

    events.publish(
        application_id,
        {
            "type": "state_change",
            "application_id": application_id,
            "from_state": from_state,
            "to_state": to_state,
            "triggered_by": triggered_by,
            "timestamp": now.isoformat(),
            "note": note,
        },
    )


def get_trail(application_id: str) -> list[dict]:
    cursor = audit_log.find({"application_id": application_id}).sort("timestamp", 1)
    out = []
    for row in cursor:
        row["_id"] = str(row["_id"])
        if isinstance(row.get("timestamp"), datetime):
            row["timestamp"] = row["timestamp"].isoformat()
        out.append(row)
    return out


def verify_chain(application_id: str) -> list[dict]:
    """Re-derive entry_hash for each audit record and compare against stored value.

    Returns a list of dicts with keys:
        index, to_state, timestamp, stored_hash, computed_hash, ok (bool)
    """
    results = []
    cursor = audit_log.find({"application_id": application_id}).sort("timestamp", 1)
    for i, row in enumerate(cursor):
        # Rebuild the same snapshot used at write time
        snap: dict[str, Any] = {
            "application_id": row.get("application_id"),
            "from_state": row.get("from_state"),
            "to_state": row.get("to_state"),
            "triggered_by": row.get("triggered_by"),
            "timestamp": row.get("timestamp"),
            "payload_hash": row.get("payload_hash"),
            "note": row.get("note"),
        }
        computed = _sha256(_canonical_json(snap))
        stored = row.get("entry_hash")
        ts = row.get("timestamp")
        if isinstance(ts, datetime):
            ts = ts.isoformat()
        results.append({
            "index": i,
            "to_state": row.get("to_state"),
            "timestamp": ts,
            "stored_hash": stored,
            "computed_hash": computed,
            "ok": stored == computed,
        })
    return results
