import sqlite3
import time

DB_PATH = "drive.db"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS folders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            parent_id INTEGER,
            created_at INTEGER NOT NULL
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            stored_name TEXT NOT NULL,
            folder_id INTEGER,
            size INTEGER NOT NULL,
            mime_type TEXT,
            created_at INTEGER NOT NULL
        )
    """)
    conn.commit()
    conn.close()
