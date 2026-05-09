import './ArticleCard.css';

function ArticleCard({ article, onClick, showSource = false }) {
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const truncateText = (text, maxLength) => {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const sourceColors = {
    'the-gioi': { bg: '#3498db', text: 'Thế giới' },
    'kinh-doanh': { bg: '#e74c3c', text: 'Kinh doanh' },
    'thoi-su': { bg: '#2ecc71', text: 'Thời sự' },
    'giai-tri': { bg: '#f39c12', text: 'Giải trí' }
  };

  const source = sourceColors[article.source] || { bg: '#95a5a6', text: article.source };

  return (
    <div className="article-card" onClick={onClick}>
      {article.image_url && (
        <div className="card-image">
          <img src={article.image_url} alt={article.title} loading="lazy" />
          {showSource && (
            <span className="source-badge" style={{ backgroundColor: source.bg }}>
              {source.text}
            </span>
          )}
        </div>
      )}
      <div className="card-content">
        <h3 className="card-title">{truncateText(article.title, 80)}</h3>
        <p className="card-description">
          {truncateText(article.description, 150)}
        </p>
        <div className="card-footer">
          <span className="card-date">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            {formatDate(article.publish_date)}
          </span>
          <span className="read-more">Đọc thêm →</span>
        </div>
      </div>
    </div>
  );
}

export default ArticleCard;
