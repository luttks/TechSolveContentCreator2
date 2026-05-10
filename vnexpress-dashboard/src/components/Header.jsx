import './Header.css';

function Header({ children, showAutoPost = false, showTelegram = false, showAssistant = false, onAutoPost, onTelegram, onAssistant, isAutoPostActive = false, isTelegramActive = false, isAssistantActive = false }) {
  return (
    <header className="app-header">
      <div className="header-container">
        {/* Logo Section */}
        <div className="header-logo">
          <a href="/" className="logo-link">
            <img 
              src="https://s1.vnecdn.net/vnexpress/restruct/i/v9809/v2_2019/pc/graphics/logo_tagline.svg" 
              alt="VnExpress Admin" 
              className="logo-img"
            />
          </a>
        </div>

        {/* Center - Custom content */}
        <div className="header-center">
          {children}
        </div>

        {/* Right section */}
        <div className="header-right">
          {/* Weather */}
          <div className="weather-info">
            <svg className="weather-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
            </svg>
            {/* <span>Hà Nội</span>
            <span className="temp">24°C</span> */}
          </div>

          {/* Date */}
          <div className="header-date">
            Chủ nhật, 10/5/2026
          </div>

          {/* Telegram Button */}
          {showTelegram && (
            <button 
              className={`header-btn telegram-btn ${isTelegramActive ? 'active' : ''}`}
              onClick={onTelegram}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
              </svg>
              Telegram
            </button>
          )}

          {/* Auto Post Button */}
          {showAutoPost && (
            <button 
              className={`header-btn auto-post-btn ${isAutoPostActive ? 'active' : ''}`}
              onClick={onAutoPost}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13"></path>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
              Auto Post
            </button>
          )}

          {/* Refresh Button */}
          <button className="header-btn refresh-btn" onClick={() => window.location.reload()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
          </button>

          {/* Assistant Button */}
          {showAssistant && (
            <button 
              className={`header-btn assistant-btn ${isAssistantActive ? 'active' : ''}`}
              onClick={onAssistant}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
              Customize
            </button>
          )}
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="header-nav">
        <div className="nav-container">
          <a href="/" className="nav-link active">Mới nhất</a>
          <div className="nav-dropdown">
            <span className="nav-link">Tin theo khu vực</span>
            <div className="dropdown-content">
              <a href="/">Hà Nội</a>
              <a href="/">TP Hồ Chí Minh</a>
            </div>
          </div>
          <a href="/" className="nav-link evne-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <text x="0" y="14" fontSize="14" fontWeight="bold" fill="currentColor">E</text>
            </svg>
            International
          </a>
          
          {/* Search */}
          <div className="header-search">
            <input type="text" placeholder="Tìm kiếm..." />
            <button className="search-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
