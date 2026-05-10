#!/usr/bin/env python3
"""
Script tạo bảng facebook_posts trong PostgreSQL
"""

import psycopg2
from psycopg2 import sql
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

def create_facebook_posts_table():
    """Tạo bảng facebook_posts để lưu bài đăng Facebook"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Kiểm tra bảng đã tồn tại chưa
        cursor.execute("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'facebook_posts'
            )
        """)
        table_exists = cursor.fetchone()[0]
        
        if not table_exists:
            # Tạo bảng mới
            create_table_sql = """
            CREATE TABLE facebook_posts (
                id SERIAL PRIMARY KEY,
                article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL,
                post_id VARCHAR(255) UNIQUE,
                content TEXT NOT NULL,
                image_url TEXT,
                original_title TEXT,
                original_content TEXT,
                ai_model VARCHAR(50) NOT NULL,
                status VARCHAR(20) NOT NULL DEFAULT 'draft',
                posted_at TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
            
            cursor.execute(create_table_sql)
            
            # Tạo indexes
            cursor.execute("CREATE INDEX idx_fb_posts_article_id ON facebook_posts(article_id)")
            cursor.execute("CREATE INDEX idx_fb_posts_status ON facebook_posts(status)")
            cursor.execute("CREATE INDEX idx_fb_posts_created_at ON facebook_posts(created_at DESC)")
            cursor.execute("CREATE INDEX idx_fb_posts_ai_model ON facebook_posts(ai_model)")
            
            print("✓ Đã tạo bảng facebook_posts")
        else:
            print("Bảng facebook_posts đã tồn tại")
        
        # Kiểm tra và thêm các cột còn thiếu
        cursor.execute("""
            SELECT column_name FROM information_schema.columns 
            WHERE table_name = 'facebook_posts'
        """)
        existing_columns = [col[0] for col in cursor.fetchall()]
        
        # Thêm cột hashtags nếu chưa có
        if 'hashtags' not in existing_columns:
            cursor.execute("ALTER TABLE facebook_posts ADD COLUMN hashtags TEXT")
            print("✓ Đã thêm cột hashtags")
        
        # Thêm cột scheduled_time nếu chưa có
        if 'scheduled_time' not in existing_columns:
            cursor.execute("ALTER TABLE facebook_posts ADD COLUMN scheduled_time TIMESTAMP")
            print("✓ Đã thêm cột scheduled_time")
        
        # Thêm cột error_message nếu chưa có
        if 'error_message' not in existing_columns:
            cursor.execute("ALTER TABLE facebook_posts ADD COLUMN error_message TEXT")
            print("✓ Đã thêm cột error_message")
        
        conn.commit()
        cursor.close()
        conn.close()
        return True
        
    except Exception as e:
        print(f"Lỗi khi tạo bảng: {e}")
        if conn:
            conn.rollback()
            conn.close()
        return False

if __name__ == '__main__':
    print("=" * 50)
    print("TẠO BẢNG FACEBOOK_POSTS")
    print("=" * 50)
    create_facebook_posts_table()
    print("=" * 50)
