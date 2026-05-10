#!/usr/bin/env python3
"""
Script cào dữ liệu từ nhiều nguồn VnExpress RSS feed và lưu vào PostgreSQL
Hỗ trợ: Thế giới, Kinh doanh, Thời sự, Giải trí

Logic:
- Kiểm tra trùng theo (source, publish_date, title)
- Chỉ INSERT dữ liệu mới, không UPDATE
- Không xóa dữ liệu cũ
- Giữ nguyên database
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

# Danh sách các nguồn RSS
RSS_SOURCES = {
    'the-gioi': {
        'name': 'Thế giới',
        'url': 'https://vnexpress.net/rss/the-gioi.rss'
    },
    'kinh-doanh': {
        'name': 'Kinh doanh',
        'url': 'https://vnexpress.net/rss/kinh-doanh.rss'
    },
    'thoi-su': {
        'name': 'Thời sự',
        'url': 'https://vnexpress.net/rss/thoi-su.rss'
    },
    'giai-tri': {
        'name': 'Giải trí',
        'url': 'https://vnexpress.net/rss/giai-tri.rss'
    }
}

def create_database():
    """Tạo database nếu chưa tồn tại"""
    try:
        conn = psycopg2.connect(
            host=DB_CONFIG['host'],
            port=DB_CONFIG['port'],
            user=DB_CONFIG['user'],
            password=DB_CONFIG['password'],
            database='postgres'
        )
        conn.autocommit = True
        cursor = conn.cursor()
        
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
    """Tạo bảng articles với trường source (nếu chưa tồn tại)"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Kiểm tra bảng đã tồn tại chưa
        cursor.execute("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'articles'
            )
        """)
        table_exists = cursor.fetchone()[0]
        
        if not table_exists:
            # Tạo bảng mới nếu chưa có
            create_table_sql = """
            CREATE TABLE articles (
                id SERIAL PRIMARY KEY,
                article_id VARCHAR(500) UNIQUE NOT NULL,
                source VARCHAR(50) NOT NULL,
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
            
            # Tạo index để tăng tốc truy vấn
            cursor.execute("CREATE INDEX idx_articles_source ON articles(source)")
            cursor.execute("CREATE INDEX idx_articles_publish_date ON articles(publish_date DESC)")
            cursor.execute("CREATE INDEX idx_articles_title ON articles(title)")
            # Index cho kiểm tra trùng
            cursor.execute("CREATE INDEX idx_articles_source_date_title ON articles(source, publish_date, title)")
            
            print("Đã tạo bảng articles mới")
        else:
            # Kiểm tra bảng đã có trường source chưa
            cursor.execute("""
                SELECT column_name FROM information_schema.columns 
                WHERE table_name = 'articles' AND column_name = 'source'
            """)
            has_source = cursor.fetchone() is not None
            
            if not has_source:
                cursor.execute("ALTER TABLE articles ADD COLUMN source VARCHAR(50)")
                print("Đã thêm trường source vào bảng")
            else:
                print("Bảng articles đã tồn tại với đầy đủ trường")
        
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

def check_article_exists(source, publish_date, title):
    """
    Kiểm tra xem bài viết đã tồn tại chưa theo:
    - source (bắt buộc)
    - publish_date (nếu có)
    - title (bắt buộc)
    
    Nếu cùng source + publish_date + title đã tồn tại → return True
    """
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Kiểm tra theo source + publish_date + title
        # publish_date có thể NULL nên cần xử lý đặc biệt
        if publish_date:
            cursor.execute("""
                SELECT id FROM articles 
                WHERE source = %s 
                  AND publish_date = %s 
                  AND title = %s
                LIMIT 1
            """, (source, publish_date, title))
        else:
            cursor.execute("""
                SELECT id FROM articles 
                WHERE source = %s 
                  AND publish_date IS NULL 
                  AND title = %s
                LIMIT 1
            """, (source, title))
        
        result = cursor.fetchone()
        cursor.close()
        conn.close()
        
        return result is not None
        
    except Exception as e:
        print(f"Lỗi khi kiểm tra bài viết: {e}")
        if conn:
            conn.close()
        return False

def parse_rss_feed(source_key, source_info):
    """Đọc và parse RSS feed từ một nguồn"""
    articles = []
    try:
        print(f"  Đang đọc RSS: {source_info['name']}...")
        response = requests.get(source_info['url'], timeout=30)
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
            
            # Lấy guid (dùng làm article_id)
            guid_tag = item.find('guid')
            if guid_tag:
                article_id = guid_tag.text.strip()
            else:
                article_id = article['article_url']
            
            # Truncate article_id nếu quá 200 ký tự
            if len(article_id) > 200:
                article_id = article_id[:200]
            article['article_id'] = article_id
            
            # Gán source
            article['source'] = source_key
            
            # Lấy description
            desc_tag = item.find('description')
            if desc_tag and desc_tag.text:
                desc_soup = BeautifulSoup(desc_tag.text, 'html.parser')
                article['description'] = desc_soup.get_text(strip=True)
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
        
        print(f"  Đã đọc {len(articles)} bài từ {source_info['name']}")
        return articles
        
    except Exception as e:
        print(f"  Lỗi khi đọc RSS {source_info['name']}: {e}")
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
        
        fck_detail = soup.find('article', {'id': 'fck_detail_gallery'})
        if fck_detail:
            article_content = str(fck_detail)
        else:
            fck_detail = soup.find('article', class_='fck_detail')
            if fck_detail:
                article_content = str(fck_detail)
            else:
                content_div = soup.find('div', class_='content-detail')
                if content_div:
                    article_content = str(content_div)
        
        return article_content
        
    except Exception as e:
        print(f"  Lỗi khi cào bài viết {article_url}: {e}")
        return ''

def clean_html_content(html_content):
    """Làm sạch HTML và trả về text thuần"""
    if not html_content:
        return ''
    
    soup = BeautifulSoup(html_content, 'html.parser')
    
    for tag in soup(['script', 'style', 'iframe', 'noscript', 'svg']):
        tag.decompose()
    
    text = soup.get_text(separator=' ', strip=True)
    text = re.sub(r'\s+', ' ', text)
    
    return text

def save_to_database(article, full_content):
    """Lưu bài viết vào database - CHỈ INSERT, không UPDATE"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        clean_content = clean_html_content(full_content)
        
        # CHỈ INSERT - không UPDATE/REPLACE
        insert_sql = """
        INSERT INTO articles (article_id, source, crawl_date, publish_date, title, description, content, image_url, article_url)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (article_id) DO NOTHING
        """
        
        crawl_date = datetime.now().strftime('%Y-%m-%d')
        
        cursor.execute(insert_sql, (
            article['article_id'],
            article['source'],
            crawl_date,
            article['publish_date'],
            article['title'],
            article.get('description', ''),
            clean_content,
            article.get('image_url'),
            article['article_url']
        ))
        
        # Trả về True nếu insert thành công (affected rows > 0)
        inserted = cursor.rowcount > 0
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return inserted
        
    except Exception as e:
        print(f"  Lỗi khi lưu vào database: {e}")
        if conn:
            conn.rollback()
            conn.close()
        return False

def crawl_source(source_key, source_info, skip_existing=True):
    """Cào dữ liệu từ một nguồn cụ thể"""
    print(f"\n{'='*50}")
    print(f"CÀO DỮ LIỆU: {source_info['name']}")
    print(f"{'='*50}")
    
    # Đọc RSS feed
    articles = parse_rss_feed(source_key, source_info)
    if not articles:
        return 0, 0, 0
    
    new_count = 0
    skip_count = 0
    fail_count = 0
    
    for i, article in enumerate(articles, 1):
        # Kiểm tra bài viết đã tồn tại chưa theo (source, publish_date, title)
        if skip_existing and check_article_exists(
            article['source'], 
            article['publish_date'], 
            article['title']
        ):
            print(f"  [{i}/{len(articles)}] Bỏ qua (đã tồn tại): {article['title'][:50]}...")
            skip_count += 1
            continue
        
        print(f"  [{i}/{len(articles)}] Đang xử lý: {article['title'][:50]}...")
        
        # Cào nội dung chi tiết
        full_content = crawl_article_detail(article['article_url'])
        
        if not full_content:
            full_content = article.get('description', '')
        
        # Lưu vào database
        if save_to_database(article, full_content):
            print(f"    ✓ Đã lưu thành công")
            new_count += 1
        else:
            print(f"    ⚠ Đã tồn tại hoặc lưu thất bại")
            skip_count += 1
        
        # Delay để tránh spam server
        time.sleep(0.5)
    
    return new_count, skip_count, fail_count

def get_statistics():
    """Lấy thống kê từ database"""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Thống kê theo source
        cursor.execute("""
            SELECT source, COUNT(*) as count 
            FROM articles 
            GROUP BY source 
            ORDER BY count DESC
        """)
        by_source = dict(cursor.fetchall())
        
        # Tổng số
        cursor.execute("SELECT COUNT(*) FROM articles")
        total = cursor.fetchone()[0]
        
        # Thống kê theo ngày cào
        cursor.execute("""
            SELECT crawl_date, COUNT(*) as count 
            FROM articles 
            GROUP BY crawl_date 
            ORDER BY crawl_date DESC
            LIMIT 7
        """)
        by_crawl_date = cursor.fetchall()
        
        cursor.close()
        conn.close()
        
        return {
            'total': total,
            'by_source': by_source,
            'by_crawl_date': by_crawl_date
        }
        
    except Exception as e:
        print(f"Lỗi khi lấy thống kê: {e}")
        if conn:
            conn.close()
        return {'total': 0, 'by_source': {}, 'by_crawl_date': []}

def main(sources=None, skip_existing=True):
    """Hàm chính"""
    print("=" * 60)
    print("CÀO DỮ LIỆU VNEXPRESS - ĐA NGUỒN")
    print("=" * 60)
    
    # Bước 1: Tạo database và table (không xóa dữ liệu cũ)
    print("\n[1/4] Đang kiểm tra database và bảng...")
    if not create_database():
        print("Không thể tạo database. Thoát.")
        return
    time.sleep(1)
    
    if not create_table():
        print("Không thể tạo bảng. Thoát.")
        return
    
    # Bước 2: Cào dữ liệu từ các nguồn
    print("\n[2/4] Đang cào dữ liệu từ các nguồn...")
    
    if sources is None:
        sources = list(RSS_SOURCES.keys())
    elif sources == 'all':
        sources = list(RSS_SOURCES.keys())
    
    total_new = 0
    total_skip = 0
    total_fail = 0
    
    for source_key in sources:
        if source_key not in RSS_SOURCES:
            print(f"Nguồn '{source_key}' không hợp lệ. Bỏ qua.")
            continue
        
        source_info = RSS_SOURCES[source_key]
        new, skip, fail = crawl_source(source_key, source_info, skip_existing)
        total_new += new
        total_skip += skip
        total_fail += fail
    
    # Bước 3: Thống kê
    print("\n[3/4] Đang cập nhật thống kê...")
    stats = get_statistics()
    
    print("\n" + "=" * 60)
    print("TỔNG KẾT Crawl")
    print("=" * 60)
    print(f"Nguồn cào: {', '.join([RSS_SOURCES[s]['name'] for s in sources])}")
    print(f"Bài viết mới: {total_new}")
    print(f"Bài viết bỏ qua (đã tồn tại): {total_skip}")
    print(f"Lỗi: {total_fail}")
    print("-" * 60)
    print("THỐNG KÊ DATABASE (tổng cộng):")
    print(f"Tổng số bài viết: {stats['total']}")
    for source, count in stats['by_source'].items():
        source_name = RSS_SOURCES.get(source, {}).get('name', source)
        print(f"  - {source_name}: {count} bài")
    if stats['by_crawl_date']:
        print("-" * 60)
        print("Theo ngày cào:")
        for date, count in stats['by_crawl_date']:
            print(f"  - {date}: {count} bài")
    print("=" * 60)

def crawl_single_source(source_key):
    """Cào một nguồn cụ thể (dùng cho API)"""
    if source_key not in RSS_SOURCES:
        return {'success': False, 'message': f'Nguồn {source_key} không hợp lệ'}
    
    # Đảm bảo database và table tồn tại (không xóa dữ liệu cũ)
    create_database()
    create_table()
    
    # Cào dữ liệu
    new, skip, fail = crawl_source(source_key, RSS_SOURCES[source_key], skip_existing=True)
    
    # Lấy thống kê
    stats = get_statistics()
    
    return {
        'success': True,
        'source': source_key,
        'source_name': RSS_SOURCES[source_key]['name'],
        'new_articles': new,
        'skipped': skip,
        'failed': fail,
        'statistics': stats
    }

def crawl_all_sources():
    """Cào tất cả các nguồn (dùng cho API)"""
    # Đảm bảo database và table tồn tại (không xóa dữ liệu cũ)
    create_database()
    create_table()
    
    total_new = 0
    total_skip = 0
    total_fail = 0
    
    for source_key in RSS_SOURCES:
        new, skip, fail = crawl_source(source_key, RSS_SOURCES[source_key], skip_existing=True)
        total_new += new
        total_skip += skip
        total_fail += fail
    
    stats = get_statistics()
    
    return {
        'success': True,
        'new_articles': total_new,
        'skipped': total_skip,
        'failed': total_fail,
        'statistics': stats
    }

if __name__ == '__main__':
    import sys
    
    if len(sys.argv) > 1:
        source = sys.argv[1]
        if source == 'all':
            main(sources='all')
        elif source in RSS_SOURCES:
            main(sources=[source])
        else:
            print(f"Nguồn không hợp lệ. Các nguồn: {', '.join(RSS_SOURCES.keys())}")
    else:
        main(sources='all')
