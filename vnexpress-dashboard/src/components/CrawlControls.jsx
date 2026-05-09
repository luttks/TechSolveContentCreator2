import { useState } from 'react';
import './CrawlControls.css';

function CrawlControls({ sources, onCrawlComplete, crawling, setCrawling }) {
  const [crawlStatus, setCrawlStatus] = useState(null);
  const [crawlingSource, setCrawlingSource] = useState(null);

  const sourceColors = {
    'the-gioi': '#3498db',
    'kinh-doanh': '#e74c3c',
    'thoi-su': '#2ecc71',
    'giai-tri': '#f39c12'
  };

  const handleCrawl = async (source) => {
    if (crawling) return;

    try {
      setCrawling(true);
      setCrawlingSource(source);
      setCrawlStatus({ type: 'info', message: `Đang cào dữ liệu từ ${source === 'all' ? 'tất cả nguồn' : sources.find(s => s.key === source)?.name}...` });

      const response = await fetch('http://localhost:3001/api/crawl', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ source })
      });

      const data = await response.json();

      if (data.success) {
        setCrawlStatus({
          type: 'success',
          message: `Cào dữ liệu thành công! Tổng: ${data.statistics?.total || 0} bài viết`
        });
      } else {
        setCrawlStatus({
          type: 'error',
          message: `Có lỗi xảy ra: ${data.message}`
        });
      }

      onCrawlComplete();
    } catch (err) {
      setCrawlStatus({
        type: 'error',
        message: 'Không thể kết nối đến server để cào dữ liệu.'
      });
    } finally {
      setCrawling(false);
      setCrawlingSource(null);
      
      // Clear status after 5 seconds
      setTimeout(() => {
        setCrawlStatus(null);
      }, 5000);
    }
  };

  return (
    <div className="crawl-controls">
      <h2 className="panel-title">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 0 1 9-9"></path>
        </svg>
        Điều khiển Cào Dữ liệu
      </h2>

      <div className="crawl-buttons">
        <button 
          className="crawl-btn crawl-all"
          onClick={() => handleCrawl('all')}
          disabled={crawling}
        >
          {crawling && crawlingSource === 'all' ? (
            <>
              <span className="spinner"></span>
              Đang cào...
            </>
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="16"></line>
                <line x1="8" y1="12" x2="16" y2="12"></line>
              </svg>
              Cào tất cả nguồn
            </>
          )}
        </button>

        <div className="divider"></div>

        <div className="source-buttons">
          {sources.filter(s => s.key !== 'all').map(source => (
            <button
              key={source.key}
              className="crawl-btn crawl-source"
              style={{ 
                '--btn-color': sourceColors[source.key],
                borderColor: sourceColors[source.key]
              }}
              onClick={() => handleCrawl(source.key)}
              disabled={crawling}
            >
              {crawling && crawlingSource === source.key ? (
                <>
                  <span className="spinner"></span>
                  Đang cào...
                </>
              ) : (
                <>
                  <span className="source-dot" style={{ backgroundColor: sourceColors[source.key] }}></span>
                  {source.name}
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {crawlStatus && (
        <div className={`crawl-status ${crawlStatus.type}`}>
          {crawlStatus.type === 'success' && (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          )}
          {crawlStatus.type === 'error' && (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="15" y1="9" x2="9" y2="15"></line>
              <line x1="9" y1="9" x2="15" y2="15"></line>
            </svg>
          )}
          {crawlStatus.type === 'info' && (
            <span className="spinner small"></span>
          )}
          <span>{crawlStatus.message}</span>
        </div>
      )}

      <div className="crawl-info">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="16" x2="12" y2="12"></line>
          <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
        <span>Hệ thống sẽ tự động kiểm tra và bỏ qua các bài đã cào trước đó.</span>
      </div>
    </div>
  );
}

export default CrawlControls;
