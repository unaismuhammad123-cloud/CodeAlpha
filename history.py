# backend/history.py
# Saves and loads translation history to/from a JSON file

import json
import os
from datetime import datetime

HISTORY_FILE = "translations_history.json"
MAX_RECORDS  = 50


class HistoryManager:
    def __init__(self):
        self.records = []
        self._load()

    def add(self, source: str, target: str, source_text: str, translated: str):
        """Add a new record, avoid consecutive duplicates, trim to MAX_RECORDS."""
        record = {
            "timestamp":   datetime.now().strftime("%Y-%m-%d %H:%M"),
            "source_lang": source,
            "target_lang": target,
            "source_text": source_text.strip(),
            "translated":  translated.strip(),
        }
        # Skip duplicate back-to-back
        if self.records and self.records[-1]["source_text"] == source_text.strip():
            return

        self.records.append(record)
        if len(self.records) > MAX_RECORDS:
            self.records = self.records[-MAX_RECORDS:]
        self._save()

    def get_all(self) -> list:
        """Return all records newest first."""
        return list(reversed(self.records))

    def clear(self):
        self.records = []
        self._save()

    def _load(self):
        if os.path.exists(HISTORY_FILE):
            try:
                with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                    self.records = json.load(f)
            except Exception:
                self.records = []

    def _save(self):
        try:
            with open(HISTORY_FILE, "w", encoding="utf-8") as f:
                json.dump(self.records, f, ensure_ascii=False, indent=2)
        except Exception:
            pass