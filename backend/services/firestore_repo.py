"""
Firestore Repository for Objective Quantitative State
Stores ONLY: screener_presets, backtests, forward_trades
NEVER stores: AI keys, prompts, LLM outputs, social feed snapshots
"""
import os
from typing import Dict, List, Optional, Any
from datetime import datetime, timezone

import firebase_admin
from firebase_admin import credentials, firestore


class QuantFirestoreRepo:
    """
    Repository for objective quantitative data in Firestore.
    Zero AI-sensitive data is persisted here.
    """
    
    def __init__(self, service_account_path: Optional[str] = None):
        """
        Initialize Firestore client.
        
        Args:
            service_account_path: Path to Firebase service account JSON.
                                 If None, app remains uninitialized (local mode).
        """
        self.db = None
        self.is_initialized = False
        
        if service_account_path and os.path.exists(service_account_path):
            try:
                # Check if already initialized
                if not firebase_admin._apps:
                    cred = credentials.Certificate(service_account_path)
                    firebase_admin.initialize_app(cred)
                
                self.db = firestore.client()
                self.is_initialized = True
                print(f"[INFO] Firestore initialized with service account: {service_account_path}")
            except Exception as e:
                print(f"[WARN] Failed to initialize Firestore: {e}. Running without cloud sync.")
    
    async def save_collection_doc(self, collection_name: str, doc_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Save or update a document in the specified collection.
        
        Args:
            collection_name: Collection name (e.g., 'screener_presets', 'forward_trades')
            doc_data: Document data with 'id' field required
        
        Returns:
            Saved document data with generated ID if none provided
        
        Raises:
            ValueError: If Firestore is not initialized or doc_data missing 'id'
        """
        if not self.is_initialized or not self.db:
            raise ValueError("Firestore not initialized. Configure FIREBASE_SERVICE_ACCOUNT.")
        
        doc_id = doc_data.get('id')
        if not doc_id:
            # Generate ID from collection prefix + timestamp
            doc_id = f"{collection_name[:3]}_{int(datetime.now(timezone.utc).timestamp())}"
            doc_data['id'] = doc_id
        
        # Add server timestamp
        clean_doc = {**doc_data, 'updated_at': datetime.now(timezone.utc)}
        
        # Write to Firestore
        self.db.collection(collection_name).document(doc_id).set(clean_doc, merge=True)
        
        return clean_doc
    
    async def get_collection_docs(self, collection_name: str, limit: int = 50) -> List[Dict[str, Any]]:
        """
        Retrieve documents from a collection.
        
        Args:
            collection_name: Collection name
            limit: Maximum number of documents to return
        
        Returns:
            List of document dictionaries
        """
        if not self.is_initialized or not self.db:
            return []
        
        try:
            docs_ref = self.db.collection(collection_name).limit(limit).stream()
            return [{'id': doc.id, **doc.to_dict()} for doc in docs_ref]
        except Exception as e:
            print(f"[ERROR] Failed to read {collection_name}: {e}")
            return []
    
    async def get_doc_by_id(self, collection_name: str, doc_id: str) -> Optional[Dict[str, Any]]:
        """
        Get a single document by ID.
        
        Args:
            collection_name: Collection name
            doc_id: Document ID
        
        Returns:
            Document data or None if not found
        """
        if not self.is_initialized or not self.db:
            return None
        
        try:
            doc_ref = self.db.collection(collection_name).document(doc_id)
            doc = doc_ref.get()
            if doc.exists:
                return {'id': doc.id, **doc.to_dict()}
            return None
        except Exception as e:
            print(f"[ERROR] Failed to get {collection_name}/{doc_id}: {e}")
            return None
    
    async def update_forward_trade_price(self, trade_id: str, current_price: float) -> bool:
        """
        Update current_price field for a forward trade (market tick simulation).
        
        Args:
            trade_id: Trade document ID
            current_price: New current price
        
        Returns:
            True if successful, False otherwise
        """
        if not self.is_initialized or not self.db:
            return False
        
        try:
            doc_ref = self.db.collection('forward_trades').document(trade_id)
            doc_ref.update({
                'current_price': current_price,
                'updated_at': datetime.now(timezone.utc)
            })
            return True
        except Exception as e:
            print(f"[ERROR] Failed to update trade {trade_id}: {e}")
            return False
