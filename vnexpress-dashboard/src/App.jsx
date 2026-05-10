import { useState, useEffect } from 'react';
import Header from './components/Header';
import ArticleCard from './components/ArticleCard';
import ArticleModal from './components/ArticleModal';
import StatsPanel from './components/StatsPanel';
import CrawlControls from './components/CrawlControls';
import AutoPostPage from './components/AutoPostPage';
import TelegramPage from './components/TelegramPage';
import AssistantSettings from './components/AssistantSettings';
import './App.css';

function App() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSource, setSelectedSource] = useState('all');
  const [statistics, setStatistics] = useState(null);
  const [crawlStatus, setCrawlStatus] = useState(null);
  const [crawling, setCrawling] = useState(false);
  const [activeView, setActiveView] = useState('articles'); // 'articles', 'auto-post', 'telegram', 'assistant'

  const sources = [
    { key: 'all', name: 'Tất cả' },
    { key: 'the-gioi', name: 'Thế giới' },
    { key: 'kinh-doanh', name: 'Kinh doanh' },
    { key: 'thoi-su', name: 'Thời sự' },
    { key: 'giai-tri', name: 'Giải trí' }
  ];

  useEffect(() => {
    fetchStatistics();
    fetchArticles();
    checkCrawlStatus();
  }, []);

  useEffect(() => {
    if (activeView === 'articles') {
      fetchArticles();
    }
  }, [selectedSource, searchTerm, activeView]);

  const fetchStatistics = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/statistics');
      const data = await response.json();
      if (data.success) {
        setStatistics(data.data);
      }
    } catch (err) {
      console.error('Error fetching statistics:', err);
    }
  };

  const fetchArticles = async () => {
    try {
      setLoading(true);
      let url = 'http://localhost:3001/api/articles?limit=100';
      if (selectedSource !== 'all') {
        url += `&source=${selectedSource}`;
      }
      if (searchTerm) {
        url += `&search=${encodeURIComponent(searchTerm)}`;
      }
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.success) {
        setArticles(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('Không thể kết nối đến server.');
    } finally {
      setLoading(false);
    }
  };

  const checkCrawlStatus = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/crawl-status');
      const data = await response.json();
      if (data.success) {
        setCrawlStatus(data.data);
      }
    } catch (err) {
      console.error('Error checking crawl status:', err);
    }
  };

  const handleCrawlComplete = () => {
    fetchStatistics();
    fetchArticles();
    checkCrawlStatus();
  };

  const handleRefresh = () => {
    fetchStatistics();
    fetchArticles();
    checkCrawlStatus();
  };

  const filteredArticles = articles;

  // Render Assistant Settings page
  if (activeView === 'assistant') {
    return (
      <AssistantSettings onBack={() => setActiveView('articles')} />
    );
  }

  // Render Telegram page
  if (activeView === 'telegram') {
    return (
      <TelegramPage onBack={() => setActiveView('articles')} />
    );
  }

  // Render Auto Post page
  if (activeView === 'auto-post') {
    return (
      <AutoPostPage onBack={() => setActiveView('articles')} />
    );
  }

  if (loading && articles.length === 0) {
    return (
      <div className="app">
        <Header
          showAutoPost showTelegram showAssistant
          onAutoPost={() => setActiveView('auto-post')}
          onTelegram={() => setActiveView('telegram')}
          onAssistant={() => setActiveView('assistant')}
          isAutoPostActive={activeView === 'auto-post'}
          isTelegramActive={activeView === 'telegram'}
          isAssistantActive={activeView === 'assistant'}
        />
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Đang tải dữ liệu...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app">
        <Header
          showAutoPost showTelegram showAssistant
          onAutoPost={() => setActiveView('auto-post')}
          onTelegram={() => setActiveView('telegram')}
          onAssistant={() => setActiveView('assistant')}
          isAutoPostActive={activeView === 'auto-post'}
          isTelegramActive={activeView === 'telegram'}
          isAssistantActive={activeView === 'assistant'}
        />
        <div className="error-container">
          <h2>Đã xảy ra lỗi</h2>
          <p>{error}</p>
          <button onClick={fetchArticles}>Thử lại</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Header
        showAutoPost showTelegram showAssistant
        onAutoPost={() => setActiveView('auto-post')}
        onTelegram={() => setActiveView('telegram')}
        onAssistant={() => setActiveView('assistant')}
        isAutoPostActive={activeView === 'auto-post'}
        isTelegramActive={activeView === 'telegram'}
        isAssistantActive={activeView === 'assistant'}
      />

      <main className="main-content">
        {/* Crawl Status Banner */}
        {crawlStatus && (
          <div className={`crawl-status-banner ${crawlStatus.isFullyCrawled ? 'success' : 'pending'}`}>
            <div className="status-icon">
              {crawlStatus.isFullyCrawled ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
              )}
            </div>
            <div className="status-content">
              <span className="status-title">
                {crawlStatus.isFullyCrawled ? 'Đã cào đầy đủ hôm nay' : 'Chưa cào đầy đủ hôm nay'}
              </span>
              <span className="status-detail">
                {crawlStatus.totalToday} bài viết
                {crawlStatus.missing_sources.length > 0 && (
                  <span> - Thiếu: {crawlStatus.missing_sources.join(', ')}</span>
                )}
              </span>
            </div>
            {!crawlStatus.isFullyCrawled && (
              <button 
                className="status-btn"
                onClick={handleCrawlComplete}
                disabled={crawling}
              >
                {crawling ? 'Đang cào...' : 'Cào ngay'}
              </button>
            )}
          </div>
        )}

        {/* Stats Panel */}
        {statistics && <StatsPanel statistics={statistics} sources={sources} />}

        {/* Crawl Controls */}
        <CrawlControls 
          sources={sources} 
          onCrawlComplete={handleCrawlComplete}
          crawling={crawling}
          setCrawling={setCrawling}
        />

        {/* Filter Bar */}
        <div className="filter-bar">
          <div className="source-tabs">
            {sources.map(source => (
              <button
                key={source.key}
                className={`source-tab ${selectedSource === source.key ? 'active' : ''}`}
                onClick={() => setSelectedSource(source.key)}
              >
                {source.name}
                {statistics?.by_source[source.key] && (
                  <span className="source-count">{statistics.by_source[source.key].count}</span>
                )}
              </button>
            ))}
          </div>
          <div className="search-bar">
            <input
              type="text"
              placeholder="Tìm kiếm bài viết..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Articles Grid */}
        <div className="section-header">
          <h2>
            {selectedSource === 'all' ? 'Tất cả bài viết' : sources.find(s => s.key === selectedSource)?.name}
          </h2>
          <span className="result-count">{filteredArticles.length} bài viết</span>
        </div>

        <div className="articles-grid">
          {filteredArticles.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              onClick={() => setSelectedArticle(article)}
              showSource
            />
          ))}
        </div>

        {filteredArticles.length === 0 && (
          <div className="no-results">
            <p>Không tìm thấy bài viết nào</p>
          </div>
        )}
      </main>

      {selectedArticle && (
        <ArticleModal
          article={selectedArticle}
          onClose={() => setSelectedArticle(null)}
        />
      )}

      <footer className="footer">
        <p>VnExpress Admin Dashboard</p>
      </footer>
    </div>
  );
}

export default App;
