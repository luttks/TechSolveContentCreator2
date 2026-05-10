"""
Create assistant_settings table for storing user preferences
"""
import psycopg2
from psycopg2.extras import RealDictCursor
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
    'database': os.environ.get('DB_NAME', 'vnexpress_news'),
    'user': os.environ.get('DB_USER', 'postgres'),
    'password': os.environ.get('DB_PASSWORD', '')
}

def create_table():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    
    # Create assistant_settings table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS assistant_settings (
            id SERIAL PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            model VARCHAR(50) DEFAULT 'llama-3.1-8b-instant',
            writing_style TEXT DEFAULT '',
            character_min INTEGER DEFAULT 100,
            character_max INTEGER DEFAULT 500,
            emojis TEXT DEFAULT '',
            hashtags TEXT DEFAULT '',
            system_prompt TEXT DEFAULT '',
            temperature FLOAT DEFAULT 0.7,
            max_tokens INTEGER DEFAULT 800,
            is_active BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    conn.commit()
    
    # Insert default assistant if not exists
    cur.execute("""
        INSERT INTO assistant_settings (name, model, writing_style, is_active)
        VALUES ('Mặc định', 'llama-3.1-8b-instant', 'Viết bài ngắn gọn, súc tích, dễ đọc. Sử dụng emoji phù hợp.', true)
        ON CONFLICT DO NOTHING
    """)
    
    conn.commit()
    cur.close()
    conn.close()
    print("Table assistant_settings created successfully!")

if __name__ == "__main__":
    create_table()
