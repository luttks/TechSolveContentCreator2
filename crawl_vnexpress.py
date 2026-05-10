#!/usr/bin/env python3
"""
Script cào dữ liệu từ VnExpress RSS feed và lưu vào PostgreSQL
"""

import requests
from bs4 import BeautifulSoup
import psycopg2
from psycopg2 import sql
from datetime import datetime
import time
import re
import os

# Load environment variables from .env file
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # If dotenv not installed, rely on system environment variables

# Cấu hình database từ environment variables
DB_CONFIG = {
    'host': os.environ.get('DB_HOST', 'localhost'),
    'port': int(os.environ.get('DB_PORT', 5432)),
    'user': os.environ.get('DB_USER', 'postgres'),
    'password': os.environ.get('DB_PASSWORD', ''),
    'database': os.environ.get('DB_NAME', 'vnexpress_news')
}

RSS_URL = 'https://vnexpress.net/rss/kinh-doanh.rss'

def create_database():
    """Tạo database nếu chưa tồn tại"""
    try:
        # Kết nối vào database mặc định postgres
        conn = psycopg2.connect(
            host=DB_CONFIG['host'],
            port=DB_CONFIG['port'],
            user=DB_CONFIG['user'],
            password=DB_CONFIG['password'],
            database='postgres'
        )
        conn.autocommit = True
        cursor = conn.cursor()
        
        # Kiểm tra database đã tồn tại chưa
        cursor.execute("SELECT 1 FROM pg_database WHERE datname = %s", (DB_CONFIG['database'],))
        exists = cursor.fetchone()
        
        if not exists:
            cursor.execute(sql.SQL("CREATE DATABASE {}").format(
                sql.Identifier(DB_CONFIG['database'])
            ))
            print(f"Đã tạo database: {DB_CONFIG['database']}")
        else:
            print(f"Database {DB_CONFIG['database']} đã tồn tại")
        
        cursor.close()
        conn.close()
        return True
        
    except Exception as e:
        print(f"Lỗi khi tạo database: {e}")
        return False

def create_table():
    """Tạo bảng articles"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Tạo bảng articles - drop bảng cũ trước để update schema
        cursor.execute("DROP TABLE IF EXISTS articles CASCADE")
        create_table_sql = """
        CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            article_id VARCHAR(500) UNIQUE NOT NULL,
            crawl_date DATE NOT NULL,
            publish_date DATE,
            title TEXT,
            description TEXT,
            content TEXT,
            image_url TEXT,
            article_url TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
        
        cursor.execute(create_table_sql)
        conn.commit()
        print("Đã tạo bảng articles thành công")
        
        cursor.close()
        conn.close()
        return True
        
    except Exception as e:
        print(f"Lỗi khi tạo bảng: {e}")
        if conn:
            conn.close()
        return False

def parse_rss_feed():
    """Đọc và parse RSS feed"""
    articles = []
    try:
        print("Đang đọc RSS feed...")
        response = requests.get(RSS_URL, timeout=30)
        response.encoding = 'utf-8'
        
        soup = BeautifulSoup(response.text, 'xml')
        items = soup.find_all('item')
        
        for item in items:
            article = {}
            
            # Lấy title
            title_tag = item.find('title')
            article['title'] = title_tag.text.strip() if title_tag else ''
            
            # Lấy link
            link_tag = item.find('link')
            article['article_url'] = link_tag.text.strip() if link_tag else ''
            
            # Lấy guid (dùng làm article_id) - truncate nếu quá dài
            guid_tag = item.find('guid')
            if guid_tag:
                article_id = guid_tag.text.strip()
            else:
                article_id = article['article_url']
            
            # Truncate article_id nếu quá 200 ký tự
            if len(article_id) > 200:
                article_id = article_id[:200]
            article['article_id'] = article_id
            
            # Lấy description
            desc_tag = item.find('description')
            if desc_tag and desc_tag.text:
                # Parse HTML trong description
                desc_soup = BeautifulSoup(desc_tag.text, 'html.parser')
                article['description'] = desc_soup.get_text(strip=True)
                # Lấy image URL từ description
                img_tag = desc_soup.find('img')
                if img_tag and img_tag.get('src'):
                    article['image_url'] = img_tag.get('src')
                else:
                    article['image_url'] = None
            else:
                article['description'] = ''
                article['image_url'] = None
            
            # Lấy pubDate
            pubdate_tag = item.find('pubDate')
            if pubdate_tag:
                try:
                    pub_date = datetime.strptime(pubdate_tag.text.strip(), '%a, %d %b %Y %H:%M:%S %z')
                    article['publish_date'] = pub_date.strftime('%Y-%m-%d')
                except:
                    article['publish_date'] = None
            else:
                article['publish_date'] = None
            
            # Lấy enclosure (ảnh nếu có)
            enclosure_tag = item.find('enclosure')
            if enclosure_tag and not article.get('image_url'):
                article['image_url'] = enclosure_tag.get('url')
            
            articles.append(article)
        
        print(f"Đã đọc {len(articles)} bài viết từ RSS feed")
        return articles
        
    except Exception as e:
        print(f"Lỗi khi đọc RSS feed: {e}")
        return []

def crawl_article_detail(article_url):
    """Cào nội dung chi tiết từ bài viết"""
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
        }
        response = requests.get(article_url, headers=headers, timeout=30)
        response.encoding = 'utf-8'
        
        soup = BeautifulSoup(response.text, 'html.parser')
        
        # Tìm nội dung bài viết trong thẻ article
        article_content = ''
        
        # Thử nhiều selector khác nhau
        fck_detail = soup.find('article', {'id': 'fck_detail_gallery'})
        if fck_detail:
            article_content = str(fck_detail)
        else:
            fck_detail = soup.find('article', class_='fck_detail')
            if fck_detail:
                article_content = str(fck_detail)
            else:
                # Thử tìm trong thẻ div khác
                content_div = soup.find('div', class_='content-detail')
                if content_div:
                    article_content = str(content_div)
        
        return article_content
        
    except Exception as e:
        print(f"Lỗi khi cào bài viết {article_url}: {e}")
        return ''

def clean_html_content(html_content):
    """Làm sạch HTML và trả về text thuần"""
    if not html_content:
        return ''
    
    soup = BeautifulSoup(html_content, 'html.parser')
    
    # Loại bỏ các thẻ không cần thiết
    for tag in soup(['script', 'style', 'iframe', 'noscript', 'svg']):
        tag.decompose()
    
    # Lấy text
    text = soup.get_text(separator=' ', strip=True)
    
    # Loại bỏ khoảng trắng thừa
    text = re.sub(r'\s+', ' ', text)
    
    return text

def save_to_database(article, full_content):
    """Lưu bài viết vào database"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Làm sạch nội dung
        clean_content = clean_html_content(full_content)
        
        # Insert hoặc update bài viết
        insert_sql = """
        INSERT INTO articles (article_id, crawl_date, publish_date, title, description, content, image_url, article_url)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (article_id) DO UPDATE SET
            title = EXCLUDED.title,
            description = EXCLUDED.description,
            content = EXCLUDED.content,
            image_url = EXCLUDED.image_url
        """
        
        crawl_date = datetime.now().strftime('%Y-%m-%d')
        
        cursor.execute(insert_sql, (
            article['article_id'],
            crawl_date,
            article['publish_date'],
            article['title'],
            article.get('description', ''),
            clean_content,
            article.get('image_url'),
            article['article_url']
        ))
        
        conn.commit()
        return True
        
    except Exception as e:
        print(f"Lỗi khi lưu vào database: {e}")
        if conn:
            conn.rollback()
        return False
        
    finally:
        if conn:
            conn.close()

def main():
    """Hàm chính"""
    print("=" * 50)
    print("BẮT ĐẦU CÀO DỮ LIỆU VNEXPRESS")
    print("=" * 50)
    
    # Bước 1: Tạo database và table
    print("\n[1/4] Đang tạo database và bảng...")
    if not create_database():
        print("Không thể tạo database. Thoát.")
        return
    time.sleep(1)
    
    if not create_table():
        print("Không thể tạo bảng. Thoát.")
        return
    
    # Bước 2: Đọc RSS feed
    print("\n[2/4] Đang đọc RSS feed...")
    articles = parse_rss_feed()
    if not articles:
        print("Không có bài viết nào từ RSS feed. Thoát.")
        return
    
    # Bước 3: Cào nội dung từng bài viết
    print("\n[3/4] Đang cào nội dung chi tiết từng bài viết...")
    success_count = 0
    fail_count = 0
    
    for i, article in enumerate(articles, 1):
        print(f"\nĐang xử lý bài {i}/{len(articles)}: {article['title'][:50]}...")
        
        # Cào nội dung chi tiết
        full_content = crawl_article_detail(article['article_url'])
        
        if full_content:
            print(f"  - Đã lấy nội dung ({len(full_content)} ký tự HTML)")
        else:
            print(f"  - Không lấy được nội dung chi tiết, sử dụng mô tả RSS")
            full_content = article.get('description', '')
        
        # Lưu vào database
        if save_to_database(article, full_content):
            print(f"  - Đã lưu vào database thành công")
            success_count += 1
        else:
            print(f"  - Lưu vào database thất bại")
            fail_count += 1
        
        # Delay để tránh spam server
        time.sleep(1)
    
    # Bước 4: Hoàn tất
    print("\n[4/4] Hoàn tất!")
    print("=" * 50)
    print(f"TỔNG KẾT:")
    print(f"  - Tổng số bài viết: {len(articles)}")
    print(f"  - Thành công: {success_count}")
    print(f"  - Thất bại: {fail_count}")
    print("=" * 50)

if __name__ == '__main__':
    main()
