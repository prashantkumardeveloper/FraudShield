"""MongoDB connection manager with automatic demo fallback storage."""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Literal, Optional

logger = logging.getLogger("fraudshield.database")


class DatabaseManager:
    """
    Manages MongoDB persistence for transaction history and prediction results.
    Automatically falls back to an in-memory store if MONGODB_URI is absent or unreachable.
    """

    def __init__(self, mongodb_uri: str, db_name: str) -> None:
        self._uri = mongodb_uri.strip()
        self._db_name = db_name
        self._client: Any = None
        self._collection: Any = None
        self._memory_store: List[Dict[str, Any]] = []
        self.mode: Literal["mongodb", "demo_fallback"] = "demo_fallback"

    def connect(self) -> None:
        if not self._uri:
            logger.info("MONGODB_URI not configured; running in demo_fallback storage mode.")
            self.mode = "demo_fallback"
            return

        try:
            from pymongo import ASCENDING, DESCENDING, MongoClient
            from pymongo.errors import PyMongoError

            client = MongoClient(
                self._uri,
                serverSelectionTimeoutMS=2500,
                connectTimeoutMS=2500,
                socketTimeoutMS=2500,
            )
            client.admin.command("ping")
            db = client[self._db_name]
            collection = db["transactions"]
            collection.create_index([("transaction_id", ASCENDING)], unique=True)
            collection.create_index([("created_at", DESCENDING)])
            collection.create_index([("is_fraud", ASCENDING)])
            self._client = client
            self._collection = collection
            self.mode = "mongodb"
            logger.info("Connected to MongoDB database '%s'.", self._db_name)
        except Exception as exc:
            logger.warning("MongoDB unavailable (%s); falling back to demo_fallback mode.", exc)
            self._client = None
            self._collection = None
            self.mode = "demo_fallback"

    def close(self) -> None:
        if self._client is not None:
            self._client.close()
            self._client = None
            self._collection = None

    def count_transactions(self) -> int:
        if self.mode == "mongodb" and self._collection is not None:
            return int(self._collection.count_documents({}))
        return len(self._memory_store)

    def insert_transaction(self, doc: Dict[str, Any]) -> None:
        payload = {k: v for k, v in doc.items() if k != "_id"}
        if self.mode == "mongodb" and self._collection is not None:
            self._collection.update_one(
                {"transaction_id": payload["transaction_id"]},
                {"$set": payload},
                upsert=True,
            )
            return

        existing_idx = next(
            (i for i, row in enumerate(self._memory_store) if row["transaction_id"] == payload["transaction_id"]),
            None,
        )
        if existing_idx is not None:
            self._memory_store[existing_idx] = payload
        else:
            self._memory_store.append(payload)

    def get_transaction(self, transaction_id: str) -> Optional[Dict[str, Any]]:
        if self.mode == "mongodb" and self._collection is not None:
            doc = self._collection.find_one({"transaction_id": transaction_id}, {"_id": 0})
            return dict(doc) if doc else None

        for row in self._memory_store:
            if row["transaction_id"] == transaction_id:
                return dict(row)
        return None

    def list_all_transactions(self) -> List[Dict[str, Any]]:
        if self.mode == "mongodb" and self._collection is not None:
            from pymongo import DESCENDING

            cursor = self._collection.find({}, {"_id": 0}).sort("created_at", DESCENDING)
            return [dict(doc) for doc in cursor]

        return sorted(
            [dict(row) for row in self._memory_store],
            key=lambda r: r["created_at"],
            reverse=True,
        )
