#!/usr/bin/env python3
"""
Create Telegram posts table in PostgreSQL database
"""

import psycopg2
import os

# Load environment variables from .env file
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # If dotenv not installed, rely on system environment variables

DB_CONFIG = {
    'host': os.environ.get('DB_HOST', 'localhost'),
    'port': int(os.environ.get('DB_PORT', 5432)),
    'user': os.environ.get('DB_USER', 'postgres'),
    'password': os.environ.get('DB_PASSWORD', ''),
    'database': os.environ.get('DB_NAME', 'vnexpress_news')
}

def create_telegram_table():
    """Create telegram_posts table in PostgreSQL"""

    conn = psycopg2.connect(**DB_CONFIG)
    cursor = conn.cursor()

    # Create telegram_posts table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS telegram_posts (
            id SERIAL PRIMARY KEY,
            article_id INTEGER NOT NULL REFERENCES articles(id),
            content TEXT,
            image_url TEXT,
            hashtags TEXT,
            status VARCHAR(20) DEFAULT 'pending',
            message_id VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            sent_at TIMESTAMP
        )
    ''')

    # Create indexes for faster queries
    cursor.execute('''
        CREATE INDEX IF NOT EXISTS idx_telegram_article_id
        ON telegram_posts(article_id)
    ''')

    cursor.execute('''
        CREATE INDEX IF NOT EXISTS idx_telegram_status
        ON telegram_posts(status)
    ''')

    conn.commit()
    cursor.close()
    conn.close()

    print("Telegram posts table created successfully in PostgreSQL!")

if __name__ == '__main__':
    create_telegram_table()
