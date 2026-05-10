import { useState, useEffect } from 'react';
import Header from './Header';
import './Header.css';
import './AutoPostPage.css';

function AutoPostPage({ onBack }) {
  const [articles, setArticles] = useState([]);
  const [fbPosts, setFbPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [generatedContent, setGeneratedContent] = useState(null);
  const [activeTab, setActiveTab] = useState('available');
  const [pageInfo, setPageInfo] = useState(null);
  
  // Filter options
  const [selectedSource, setSelectedSource] = useState('all');
  const [selectedModel, setSelectedModel] = useState('llama-3.1-8b-instant');
  const [selectedTone, setSelectedTone] = useState('professional');
  const [maxLength, setMaxLength] = useState(500);
  const [addHashtags, setAddHashtags] = useState(true);
  const [addEmoji, setAddEmoji] = useState(false);

  const sources = [
    { key: 'all', name: 'Tất cả' },
    { key: 'the-gioi', name: 'Thế giới' },
    { key: 'kinh-doanh', name: 'Kinh doanh' },
    { key: 'thoi-su', name: 'Thời sự' },
    { key: 'giai-tri', name: 'Giải trí' }
  ];

  const models = [
    { key: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Nhanh)', desc: 'Miễn phí, cực nhanh - Khuyến nghị' },
    { key: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B (Mạnh)', desc: 'Chất lượng cao hơn' },
    { key: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B', desc: 'Cân bằng tốc độ và chất lượng' }
  ];

  const tones = [
    { key: 'professional', name: 'Chuyên nghiệp', desc: 'Phù hợp cho page tin tức' },
    { key: 'casual', name: 'Thân mật', desc: 'Gần gũi, đời thường' },
    { key: 'news', name: 'Tin tức', desc: 'Trang trọng, khách quan' },
    { key: 'sensational', name: 'Hấp dẫn', desc: 'Kích thích sự tò mò' }
  ];

  useEffect(() => {
    fetchPageInfo();
    fetchAvailableArticles();
    fetchFbPosts();
  }, []);

  const fetchPageInfo = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/facebook/page-info');
      const data = await response.json();
      if (data.success) {
        setPageInfo(data.data);
      }
    } catch (err) {
      console.error('Error fetching page info:', err);
    }
  };

  const fetchAvailableArticles = async () => {
    try {
      setLoading(true);
      let url = 'http://localhost:3001/api/facebook/available-articles?limit=30';
      if (selectedSource !== 'all') {
        url += `&source=${selectedSource}`;
      }
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setArticles(data.data);
      }
    } catch (err) {
      console.error('Error fetching articles:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFbPosts = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/facebook/posts?limit=50');
      const data = await response.json();
      if (data.success) {
        setFbPosts(data.data);
      }
    } catch (err) {
      console.error('Error fetching FB posts:', err);
    }
  };

  const handleSelectArticle = (article) => {
    setSelectedArticle(article);
    setGeneratedContent(null);
  };

  const handleGenerate = async () => {
    if (!selectedArticle) return;

    try {
      setGenerating(true);
      const response = await fetch('http://localhost:3001/api/facebook/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId: selectedArticle.id,
          options: {
            model: selectedModel,
            tone: selectedTone,
            maxLength: maxLength,
            addHashtags: addHashtags,
            addEmoji: addEmoji
          }
        })
      });

      const data = await response.json();
      if (data.success) {
        setGeneratedContent(data.data);
      } else {
        alert('Lỗi: ' + (data.message || data.error));
      }
    } catch (err) {
      console.error('Error generating content:', err);
      alert('Lỗi kết nối server');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!generatedContent) return;

    try {
      const response = await fetch('http://localhost:3001/api/facebook/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId: selectedArticle.id,
          content: generatedContent.content,
          imageUrl: selectedArticle.image_url,
          aiModel: generatedContent.model,
          hashtags: generatedContent.hashtags?.join(' ')
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('Đã lưu bản nháp!');
        fetchFbPosts();
        fetchAvailableArticles();
      }
    } catch (err) {
      console.error('Error saving draft:', err);
    }
  };

  const handlePost = async () => {
    if (!generatedContent) return;

    if (!confirm('Đăng bài lên Facebook?')) return;

    try {
      const response = await fetch('http://localhost:3001/api/facebook/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: generatedContent.content,
          imageUrl: selectedArticle.image_url,
          articleId: selectedArticle.id
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('Đăng bài thành công!');
        setSelectedArticle(null);
        setGeneratedContent(null);
        fetchFbPosts();
        fetchAvailableArticles();
      } else {
        alert('Lỗi: ' + data.error);
      }
    } catch (err) {
      console.error('Error posting:', err);
      alert('Lỗi kết nối server');
    }
  };

  const handleDeletePost = async (postId) => {
    if (!confirm('Xóa bài đăng này?')) return;

    try {
      const response = await fetch(`http://localhost:3001/api/facebook/posts/${postId}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      if (data.success) {
        fetchFbPosts();
        fetchAvailableArticles();
      }
    } catch (err) {
      console.error('Error deleting post:', err);
    }
  };

  return (
    <div className="auto-post-page">
      {/* Header với logo */}
      <Header>
        <div className="page-nav">
          <button className="back-btn" onClick={onBack}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
            Quay lại
          </button>
          <div className="page-title">
            <div className="page-title-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13"></path>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </div>
            <h1>Auto Post Facebook</h1>
          </div>
        </div>
      </Header>

      {/* Page Info - Facebook Page */}
      {pageInfo && (
        <div className="facebook-page-info">
          <img src={pageInfo.picture} alt={pageInfo.name} className="page-avatar" />
          <div className="page-details">
            <span className="page-name">{pageInfo.name}</span>
            <span className="page-stats">{pageInfo.followersCount?.toLocaleString()} followers</span>
          </div>
        </div>
      )}

      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'available' ? 'active' : ''}`}
          onClick={() => setActiveTab('available')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="12" y1="18" x2="12" y2="12"></line>
            <line x1="9" y1="15" x2="15" y2="15"></line>
          </svg>
          Bài viết có sẵn
          <span className="badge">{articles.length}</span>
        </button>
        <button 
          className={`tab ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          Đã đăng / Nháp
          <span className="badge">{fbPosts.length}</span>
        </button>
      </div>

      {activeTab === 'available' && (
        <div className="tab-content">
          <div className="content-layout">
            {/* Left: Articles List */}
            <div className="articles-section">
              <div className="filters">
                <div className="filter-group">
                  <label>Nguồn:</label>
                  <select value={selectedSource} onChange={(e) => setSelectedSource(e.target.value)}>
                    {sources.map(s => (
                      <option key={s.key} value={s.key}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <button className="refresh-btn" onClick={fetchAvailableArticles}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <polyline points="1 20 1 14 7 14"></polyline>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                  </svg>
                </button>
              </div>

              <div className="articles-list">
                {loading ? (
                  <div className="loading">Đang tải...</div>
                ) : articles.length === 0 ? (
                  <div className="no-data">Không có bài viết nào</div>
                ) : (
                  articles.map(article => (
                    <div 
                      key={article.id}
                      className={`article-item ${selectedArticle?.id === article.id ? 'selected' : ''}`}
                      onClick={() => handleSelectArticle(article)}
                    >
                      <div className="article-thumb">
                        {article.image_url ? (
                          <img src={article.image_url} alt="" />
                        ) : (
                          <div className="no-image">No Image</div>
                        )}
                      </div>
                      <div className="article-info">
                        <span className="article-source">{sources.find(s => s.key === article.source)?.name}</span>
                        <h4 className="article-title">{article.title}</h4>
                        <span className="article-date">{article.publish_date}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Center: Generator Options */}
            <div className="generator-section">
              <h3>Tùy chọn tạo nội dung</h3>
              
              <div className="option-group">
                <label>Model AI:</label>
                <div className="model-options">
                  {models.map(m => (
                    <label key={m.key} className={`model-option ${selectedModel === m.key ? 'selected' : ''}`}>
                      <input 
                        type="radio" 
                        name="model" 
                        value={m.key}
                        checked={selectedModel === m.key}
                        onChange={(e) => setSelectedModel(e.target.value)}
                      />
                      <span className="model-name">{m.name}</span>
                      <span className="model-desc">{m.desc}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="option-group">
                <label>Phong cách:</label>
                <div className="tone-options">
                  {tones.map(t => (
                    <button 
                      key={t.key}
                      className={`tone-btn ${selectedTone === t.key ? 'active' : ''}`}
                      onClick={() => setSelectedTone(t.key)}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="option-group">
                <label>Độ dài tối đa: {maxLength} từ</label>
                <input 
                  type="range" 
                  min="200" 
                  max="1000" 
                  step="50"
                  value={maxLength}
                  onChange={(e) => setMaxLength(parseInt(e.target.value))}
                />
              </div>

              <div className="option-group checkboxes">
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={addHashtags}
                    onChange={(e) => setAddHashtags(e.target.checked)}
                  />
                  Thêm hashtag
                </label>
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={addEmoji}
                    onChange={(e) => setAddEmoji(e.target.checked)}
                  />
                  Thêm emoji
                </label>
              </div>

              <button 
                className="generate-btn"
                onClick={handleGenerate}
                disabled={!selectedArticle || generating}
              >
                {generating ? (
                  <>
                    <span className="spinner"></span>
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

            {/* Right: Preview */}
            <div className="preview-section">
              <h3>Xem trước nội dung</h3>
              
              {selectedArticle && (
                <div className="selected-article-preview">
                  <img src={selectedArticle.image_url || 'https://via.placeholder.com/300x200'} alt="" />
                  <h4>{selectedArticle.title}</h4>
                  <a href={selectedArticle.article_url} target="_blank" rel="noopener noreferrer">
                    Xem bài gốc
                  </a>
                </div>
              )}

              {generatedContent ? (
                <div className="generated-content">
                  <div className="content-preview">
                    <p>{generatedContent.content}</p>
                    {generatedContent.hashtags && generatedContent.hashtags.length > 0 && (
                      <div className="hashtags">
                        {generatedContent.hashtags.map((tag, i) => (
                          <span key={i} className="hashtag">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <div className="model-used">
                    Model: {generatedContent.model}
                  </div>

                  <div className="action-buttons">
                    <button className="save-draft-btn" onClick={handleSaveDraft}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                        <polyline points="17 21 17 13 7 13 7 21"></polyline>
                        <polyline points="7 3 7 8 15 8"></polyline>
                      </svg>
                      Lưu nháp
                    </button>
                    <button className="post-btn" onClick={handlePost}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 2L11 13"></path>
                        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                      </svg>
                      Đăng lên Facebook
                    </button>
                  </div>
                </div>
              ) : (
                <div className="no-preview">
                  {selectedArticle ? (
                    <p>Click "Tạo nội dung" để xem trước</p>
                  ) : (
                    <p>Chọn một bài viết để bắt đầu</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'posts' && (
        <div className="tab-content">
          <div className="posts-list">
            {fbPosts.length === 0 ? (
              <div className="no-data">Chưa có bài đăng nào</div>
            ) : (
              fbPosts.map(post => (
                <div key={post.id} className={`post-item ${post.status}`}>
                  <div className="post-header">
                    <span className={`status-badge ${post.status}`}>
                      {post.status === 'posted' ? 'Đã đăng' : post.status === 'draft' ? 'Nháp' : 'Đã lên lịch'}
                    </span>
                    <span className="post-date">
                      {post.created_at ? new Date(post.created_at).toLocaleDateString('vi-VN') : ''}
                    </span>
                  </div>
                  
                  <div className="post-content">
                    <p>{post.content}</p>
                    {post.hashtags && (
                      <div className="hashtags">
                        {post.hashtags.split(' ').filter(h => h).map((tag, i) => (
                          <span key={i} className="hashtag">{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {post.article_title && (
                    <div className="post-source">
                      <span>Nguồn: {post.article_title}</span>
                    </div>
                  )}

                  <div className="post-footer">
                    <div className="post-meta">
                      <span>Model: {post.ai_model}</span>
                      {post.posted_at && (
                        <span>Đăng lúc: {new Date(post.posted_at).toLocaleString('vi-VN')}</span>
                      )}
                    </div>
                    <button 
                      className="delete-btn"
                      onClick={() => handleDeletePost(post.id)}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AutoPostPage;
