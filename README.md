	# VnExpress News Crawler

Công cụ cào dữ liệu tin tức từ VnExpress với dashboard quản lý trực quan.

## Tính năng

- Cào dữ liệu từ 4 nguồn: Thế giới, Kinh doanh, Thời sự, Giải trí
- Dashboard React đẹp mắt
- API RESTful đầy đủ
- Lưu trữ PostgreSQL
- Kiểm tra trùng lặp thông minh
- Không ghi đè dữ liệu cũ

## Yêu cầu hệ thống

- Python 3.8+
- Node.js 18+
- PostgreSQL 14+

## Cài đặt

### 1. Cài đặt PostgreSQL

**macOS:**
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

**Windows:** Tải từ [postgresql.org](https://www.postgresql.org/download/windows/)

### 2. Tạo Database

```bash
psql -U postgres
```

```sql
CREATE DATABASE vnexpress_news;
\q
```

### 3. Cài đặt Python

```bash
# Tạo virtual environment
python3 -m venv venv
source venv/bin/activate  # macOS/Linux

# Cài thư viện
pip install requests beautifulsoup4 psycopg2-binary lxml
```

### 4. Cài đặt API Server

```bash
cd vnexpress-api
npm install
```

### 5. Cấu hình Database

Chỉnh sửa `vnexpress-api/server.js`:

```javascript
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',           // Thay bằng username của bạn
  password: 'YOUR_PASSWORD',   // Thay bằng password của bạn
  database: 'vnexpress_news'
});
```

## Sử dụng

### Khởi động API Server

```bash
cd vnexpress-api
node server.js
```

API chạy tại: http://localhost:3001

### Khởi động Dashboard

```bash
cd vnexpress-dashboard
npm install
npm run dev
```

Dashboard chạy tại: http://localhost:5173

### Crawl bằng Command Line

```bash
# Cào tất cả các nguồn
python3 crawl_vnexpress_multi.py all

# Cào một nguồn cụ thể
python3 crawl_vnexpress_multi.py the-gioi
python3 crawl_vnexpress_multi.py kinh-doanh
python3 crawl_vnexpress_multi.py thoi-su
python3 crawl_vnexpress_multi.py giai-tri
```

## API Endpoints

| Method | Endpoint | Mô tả |
|--------|----------|--------|
| GET | `/api/articles` | Lấy danh sách bài viết |
| GET | `/api/articles/:id` | Lấy bài viết theo ID |
| GET | `/api/statistics` | Lấy thống kê |
| POST | `/api/crawl` | Trigger crawl |
| GET | `/api/crawl-status` | Kiểm tra trạng thái crawl |
| GET | `/api/health` | Health check |

## Cấu trúc project

```
TechSolveContentCreator2/
├── crawl_vnexpress_multi.py   # Script crawl chính
├── requirements.txt            # Python dependencies
├── vnexpress-api/
│   ├── server.js              # API Server
│   └── package.json
├── vnexpress-dashboard/
│   ├── src/
│   │   ├── App.jsx            # Dashboard React
│   │   └── components/        # Components
│   └── package.json
├── .env.example               # Template cấu hình
├── .gitignore                 # Git ignore
└── README.md                  # File này
```

## Xử lý sự cố

### PostgreSQL không chạy

```bash
# macOS
brew services list | grep postgresql

# Linux
sudo systemctl status postgresql
```

### Cổng bị chiếm

```bash
# Kill process trên cổng
lsof -ti:3001 | xargs kill -9  # API
lsof -ti:5173 | xargs kill -9   # Dashboard
```

## Lịch crawl đề xuất

Chạy crawl 2 lần/ngày để cập nhật tin tức mới:

```bash
# Cron job - chạy lúc 6h sáng và 18h tối
0 6,18 * * * /path/to/python3 /path/to/crawl_vnexpress_multi.py all
```

## License

MIT License
