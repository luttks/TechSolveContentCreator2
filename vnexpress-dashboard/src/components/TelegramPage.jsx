import { useState, useEffect } from 'react';
import Header from './Header';
import './TelegramPage.css';

function TelegramPage({ onBack }) {
  const [botInfo, setBotInfo] = useState(null);
  const [chatInfo, setChatInfo] = useState(null);
  const [availableArticles, setAvailableArticles] = useState([]);
  const [sentPosts, setSentPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [generatedContent, setGeneratedContent] = useState(null);
  const [activeTab, setActiveTab] = useState('available');
  const [scheduleStatus, setScheduleStatus] = useState(null);
  const [scheduleInterval, setScheduleInterval] = useState(30);
  const [selectedSource, setSelectedSource] = useState('all');

  // Model and format options
  const [models, setModels] = useState([
    { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Nhanh)' },
    { id: 'llama-3.1-70b-versatile', name: 'Llama 3.1 70B (Mạnh)' }
  ]);
  const [formats, setFormats] = useState([
    { id: 'news', name: 'Tin tức' },
    { id: 'viral', name: 'Câu view' },
    { id: 'thread', name: 'Thread' },
    { id: 'short', name: 'Ngắn gọn' },
    { id: 'detailed', name: 'Chi tiết' }
  ]);
  const [selectedModel, setSelectedModel] = useState('llama-3.1-8b-instant');
  const [selectedFormat, setSelectedFormat] = useState('news');

  const sources = [
    { key: 'all', name: 'Tất cả' },
    { key: 'the-gioi', name: 'Thế giới' },
    { key: 'kinh-doanh', name: 'Kinh doanh' },
    { key: 'thoi-su', name: 'Thời sự' },
    { key: 'giai-tri', name: 'Giải trí' }
  ];

  useEffect(() => {
    fetchBotInfo();
    fetchAvailableArticles();
    fetchSentPosts();
    fetchScheduleStatus();
    fetchModelsAndFormats();
  }, []);

  const fetchBotInfo = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/bot-info');
      const data = await response.json();
      if (data.success) {
        setBotInfo(data.bot);
        setChatInfo(data.chat);
      }
    } catch (err) {
      console.error('Error fetching bot info:', err);
    }
  };

  const fetchModelsAndFormats = async () => {
    try {
      const [modelsRes, formatsRes] = await Promise.all([
        fetch('http://localhost:3001/api/telegram/models'),
        fetch('http://localhost:3001/api/telegram/formats')
      ]);
      const modelsData = await modelsRes.json();
      const formatsData = await formatsRes.json();
      if (modelsData.success) setModels(modelsData.models);
      if (formatsData.success) setFormats(formatsData.formats);
    } catch (err) {
      console.error('Error fetching models/formats:', err);
    }
  };

  const fetchAvailableArticles = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:3001/api/telegram/available-articles');
      const data = await response.json();
      if (data.success) {
        setAvailableArticles(data.posts);
      }
    } catch (err) {
      console.error('Error fetching articles:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSentPosts = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/posts');
      const data = await response.json();
      if (data.success) {
        setSentPosts(data.posts);
      }
    } catch (err) {
      console.error('Error fetching posts:', err);
    }
  };

  const fetchScheduleStatus = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/schedule-status');
      const data = await response.json();
      if (data.success) {
        setScheduleStatus(data);
      }
    } catch (err) {
      console.error('Error fetching schedule status:', err);
    }
  };

  const handleGenerateContent = async () => {
    if (!selectedArticle) return;

    setGenerating(true);
    setGeneratedContent(null);
    try {
      const response = await fetch('http://localhost:3001/api/telegram/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article: selectedArticle,
          model: selectedModel,
          format: selectedFormat
        })
      });
      const data = await response.json();
      if (data.success) {
        setGeneratedContent(data.content);
      } else {
        alert('Lỗi: ' + data.error);
      }
    } catch (err) {
      console.error('Error generating content:', err);
      alert('Lỗi kết nối server');
    } finally {
      setGenerating(false);
    }
  };

  const handleSendNow = async () => {
    if (!selectedArticle) return;

    if (!confirm('Gửi bài viết này đến Telegram ngay?')) return;

    try {
      const response = await fetch('http://localhost:3001/api/telegram/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          article: selectedArticle,
          content: generatedContent
        })
      });
      const data = await response.json();
      if (data.success) {
        alert('Đã gửi đến Telegram!');
        setSelectedArticle(null);
        setGeneratedContent(null);
        fetchAvailableArticles();
        fetchSentPosts();
      } else {
        alert('Lỗi: ' + data.error);
      }
    } catch (err) {
      console.error('Error sending:', err);
      alert('Lỗi kết nối server');
    }
  };

  const handleSaveDraft = async () => {
    if (!generatedContent) return;

    try {
      const response = await fetch('http://localhost:3001/api/telegram/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId: selectedArticle.id,
          content: generatedContent.post_content,
          hashtags: generatedContent.hashtags
        })
      });
      const data = await response.json();
      if (data.success) {
        alert('Đã lưu bản nháp!');
      }
    } catch (err) {
      console.error('Error saving draft:', err);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!confirm('Xóa bài đăng này?')) return;

    try {
      const response = await fetch(`http://localhost:3001/api/telegram/posts/${postId}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (data.success) {
        fetchSentPosts();
      }
    } catch (err) {
      console.error('Error deleting:', err);
    }
  };

  const handleStartSchedule = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/schedule/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval: scheduleInterval })
      });
      const data = await response.json();
      if (data.success) {
        alert(`Đã bật auto post! Mỗi ${scheduleInterval} phút gửi 1 bài.`);
        fetchScheduleStatus();
      }
    } catch (err) {
      console.error('Error starting schedule:', err);
    }
  };

  const handleStopSchedule = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/schedule/stop', {
        method: 'POST'
      });
      const data = await response.json();
      if (data.success) {
        alert('Đã tắt auto post!');
        fetchScheduleStatus();
      }
    } catch (err) {
      console.error('Error stopping schedule:', err);
    }
  };

  const handlePostNow = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/telegram/schedule/post-now', {
        method: 'POST'
      });
      const data = await response.json();
      if (data.success) {
        alert('Đã gửi 1 bài viết!');
        fetchAvailableArticles();
        fetchSentPosts();
      } else {
        alert(data.message || data.error);
      }
    } catch (err) {
      console.error('Error posting now:', err);
    }
  };

  const filteredArticles = selectedSource === 'all'
    ? availableArticles
    : availableArticles.filter(a => a.source === selectedSource);

  return (
    <div className="telegram-page">
      {/* Header */}
      <Header>
        <div className="page-nav">
          <button className="back-btn" onClick={onBack}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            Quay lại
          </button>
          <div className="page-title">
            <div className="page-title-icon telegram-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
              </svg>
            </div>
            <h1>Telegram Bot</h1>
          </div>
        </div>
      </Header>

      {/* Bot Info Bar */}
      <div className="bot-info-bar">
        <div className="bot-info-container">
          {chatInfo ? (
            <div className="chat-info">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#0088cc">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295l.213-3.053 5.56-5.023c.242-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.64-.203-.658-.64.135-.954l11.566-4.458c.538-.196 1.006.128.832.941z"/>
              </svg>
              <span className="chat-name">{chatInfo.title}</span>
              <span className="chat-members">{chatInfo.member_count?.toLocaleString()} thành viên</span>
            </div>
          ) : botInfo ? (
            <span className="bot-name">Bot: @{botInfo.username}</span>
          ) : (
            <span className="bot-loading">Đang kết nối...</span>
          )}

          {/* Schedule Controls */}
          <div className="schedule-controls">
            <span className="schedule-label">Auto Post:</span>
            {scheduleStatus?.isRunning ? (
              <>
                <span className="schedule-active">
                  <span className="pulse"></span>
                  Đang chạy ({scheduleStatus.interval}p)
                </span>
                <button className="schedule-btn stop" onClick={handleStopSchedule}>
                  Dừng
                </button>
              </>
            ) : (
              <>
                <select
                  value={scheduleInterval}
                  onChange={(e) => setScheduleInterval(Number(e.target.value))}
                  className="interval-select"
                >
                  <option value={10}>10 phút</option>
                  <option value={20}>20 phút</option>
                  <option value={30}>30 phút</option>
                  <option value={40}>40 phút</option>
                  <option value={50}>50 phút</option>
                  <option value={60}>60 phút</option>
                  <option value={90}>90 phút</option>
                  <option value={120}>120 phút</option>
                </select>
                <button className="schedule-btn start" onClick={handleStartSchedule}>
                  Bật Auto
                </button>
              </>
            )}
            <button className="post-now-btn" onClick={handlePostNow}>
              Gửi ngay 1 bài
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'available' ? 'active' : ''}`}
          onClick={() => setActiveTab('available')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
          Bài viết có sẵn
          <span className="badge">{filteredArticles.length}</span>
        </button>
        <button
          className={`tab ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 2L11 13"></path>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
          Đã gửi
          <span className="badge">{sentPosts.length}</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'available' && (
          <div className="content-layout">
            {/* Articles List */}
            <div className="articles-section">
              <div className="section-header">
                <h3>Bài viết chưa gửi</h3>
                <select
                  value={selectedSource}
                  onChange={(e) => setSelectedSource(e.target.value)}
                  className="source-filter"
                >
                  {sources.map(s => (
                    <option key={s.key} value={s.key}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="articles-list">
                {loading ? (
                  <div className="loading">Đang tải...</div>
                ) : filteredArticles.length === 0 ? (
                  <div className="no-data">Không có bài viết nào</div>
                ) : (
                  filteredArticles.map(article => (
                    <div
                      key={article.id}
                      className={`article-item ${selectedArticle?.id === article.id ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedArticle(article);
                        setGeneratedContent(null);
                      }}
                    >
                      {article.image_url && (
                        <div className="article-thumb">
                          <img src={article.image_url} alt="" />
                        </div>
                      )}
                      <div className="article-info">
                        <span className="article-source">{article.source}</span>
                        <h4 className="article-title">{article.title}</h4>
                        <span className="article-date">
                          {new Date(article.publish_date || article.created_at).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Generator Options */}
            <div className="generator-section">
              <h3>Cài đặt</h3>

              {/* Model Selection */}
              <div className="option-group">
                <label>Model AI</label>
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="option-select"
                >
                  {models.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              {/* Format Selection */}
              <div className="option-group">
                <label>Format</label>
                <select
                  value={selectedFormat}
                  onChange={(e) => setSelectedFormat(e.target.value)}
                  className="option-select"
                >
                  {formats.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              {/* Generate Button */}
              <button
                className="generate-btn"
                onClick={handleGenerateContent}
                disabled={!selectedArticle || generating}
              >
                {generating ? (
                  <>
                    <div className="spinner"></div>
                    Đang tạo...
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                    </svg>
                    Tạo nội dung
                  </>
                )}
              </button>
            </div>

            {/* Preview */}
            <div className="preview-section">
              <h3>Xem trước & Gửi</h3>
              {selectedArticle ? (
                <>
                  <div className="selected-article-preview">
                    {selectedArticle.image_url && (
                      <img src={selectedArticle.image_url} alt="" />
                    )}
                    <h4>{selectedArticle.title}</h4>
                    <a href={selectedArticle.article_url} target="_blank" rel="noopener noreferrer">
                      Xem bài gốc
                    </a>
                  </div>

                  {generatedContent ? (
                    <div className="generated-content">
                      <div className="content-preview">
                        <p>{generatedContent.post_content}</p>
                      </div>
                      {generatedContent.hashtags && generatedContent.hashtags.length > 0 && (
                        <div className="hashtags">
                          {generatedContent.hashtags.map((tag, i) => (
                            <span key={i} className="hashtag">{tag}</span>
                          ))}
                        </div>
                      )}
                      <div className="action-buttons">
                        <button className="save-draft-btn" onClick={handleSaveDraft}>
                          Lưu nháp
                        </button>
                        <button className="post-btn" onClick={handleSendNow}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                          </svg>
                          Gửi ngay
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="no-preview">
                      {generating ? (
                        <p>Đang tạo nội dung...</p>
                      ) : (
                        <p>Chọn format và nhấn "Tạo nội dung"</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="no-preview">
                  <p>Chọn một bài viết để xem trước</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'posts' && (
          <div className="posts-list">
            {sentPosts.length === 0 ? (
              <div className="no-data">Chưa có bài nào được gửi</div>
            ) : (
              sentPosts.map(post => (
                <div key={post.id} className="post-item">
                  <div className="post-header">
                    <span className="post-date">
                      {new Date(post.sent_at).toLocaleString('vi-VN')}
                    </span>
                    <button className="delete-btn" onClick={() => handleDeletePost(post.id)}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  </div>
                  <div className="post-content">
                    <p>{post.content}</p>
                  </div>
                  {post.hashtags && (
                    <div className="hashtags">
                      {post.hashtags.split(' ').filter(t => t).map((tag, i) => (
                        <span key={i} className="hashtag">{tag}</span>
                      ))}
                    </div>
                  )}
                  {post.article_url && (
                    <div className="post-source">
                      <a href={post.article_url} target="_blank" rel="noopener noreferrer">
                        Xem bài gốc
                      </a>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default TelegramPage;
