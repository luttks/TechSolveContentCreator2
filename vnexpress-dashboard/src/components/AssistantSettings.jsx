import { useState, useEffect } from 'react';
import Header from './Header';
import './AssistantSettings.css';

function AssistantSettings({ onBack }) {
  const [assistants, setAssistants] = useState([]);
  const [activeAssistant, setActiveAssistant] = useState(null);
  const [options, setOptions] = useState({ models: [], styles: [], emojis: [], hashtags: {} });
  const [editingAssistant, setEditingAssistant] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    model: 'llama-3.1-8b-instant',
    writing_style: '',
    character_min: 100,
    character_max: 500,
    emojis: [],
    hashtags: [],
    system_prompt: '',
    temperature: 0.7,
    max_tokens: 800
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [assistantsRes, activeRes, optionsRes] = await Promise.all([
        fetch('http://localhost:3001/api/assistant/all'),
        fetch('http://localhost:3001/api/assistant/active'),
        fetch('http://localhost:3001/api/assistant/options')
      ]);

      const assistantsData = await assistantsRes.json();
      const activeData = await activeRes.json();
      const optionsData = await optionsRes.json();

      if (assistantsData.success) setAssistants(assistantsData.assistants);
      if (activeData.success) setActiveAssistant(activeData.assistant);
      if (optionsData.success) setOptions(optionsData);
    } catch (err) {
      console.error('Error fetching data:', err);
    }
  };

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleCreateNew = () => {
    setIsCreating(true);
    setEditingAssistant(null);
    setFormData({
      name: 'Assistant mới',
      model: 'llama-3.1-8b-instant',
      writing_style: 'Viết bài ngắn gọn, súc tích. Sử dụng emoji phù hợp.',
      character_min: 100,
      character_max: 500,
      emojis: [],
      hashtags: [],
      system_prompt: '',
      temperature: 0.7,
      max_tokens: 800
    });
  };

  const handleEdit = (assistant) => {
    setEditingAssistant(assistant);
    setIsCreating(false);
    setFormData({
      name: assistant.name,
      model: assistant.model,
      writing_style: assistant.writing_style || '',
      character_min: assistant.character_min || 100,
      character_max: assistant.character_max || 500,
      emojis: assistant.emojis ? assistant.emojis.split(',').filter(e => e.trim()) : [],
      hashtags: assistant.hashtags ? assistant.hashtags.split(',').filter(e => e.trim()) : [],
      system_prompt: assistant.system_prompt || '',
      temperature: assistant.temperature || 0.7,
      max_tokens: assistant.max_tokens || 800
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...formData,
        emojis: formData.emojis.join(','),
        hashtags: formData.hashtags.join(',')
      };

      let res;
      if (isCreating) {
        res = await fetch('http://localhost:3001/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch(`http://localhost:3001/api/assistant/${editingAssistant.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }

      const data = await res.json();
      if (data.success) {
        showMessage(isCreating ? 'Đã tạo assistant mới!' : 'Đã lưu thay đổi!');
        setIsCreating(false);
        setEditingAssistant(null);
        fetchData();
      } else {
        showMessage(data.error || 'Lỗi khi lưu', 'error');
      }
    } catch (err) {
      showMessage('Lỗi kết nối server', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Xóa assistant này?')) return;
    
    try {
      const res = await fetch(`http://localhost:3001/api/assistant/${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        showMessage('Đã xóa!');
        fetchData();
      } else {
        showMessage(data.error || 'Lỗi khi xóa', 'error');
      }
    } catch (err) {
      showMessage('Lỗi kết nối', 'error');
    }
  };

  const handleActivate = async (id) => {
    try {
      const res = await fetch(`http://localhost:3001/api/assistant/${id}/activate`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        showMessage('Đã kích hoạt!');
        fetchData();
      }
    } catch (err) {
      showMessage('Lỗi kết nối', 'error');
    }
  };

  const toggleEmoji = (emoji) => {
    setFormData(prev => ({
      ...prev,
      emojis: prev.emojis.includes(emoji)
        ? prev.emojis.filter(e => e !== emoji)
        : [...prev.emojis, emoji]
    }));
  };

  const toggleHashtag = (hashtag) => {
    setFormData(prev => ({
      ...prev,
      hashtags: prev.hashtags.includes(hashtag)
        ? prev.hashtags.filter(h => h !== hashtag)
        : [...prev.hashtags, hashtag]
    }));
  };

  return (
    <div className="assistant-page">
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
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </div>
            <h1>Customize Assistant</h1>
          </div>
        </div>
      </Header>

      {/* Message */}
      {message && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="assistant-layout">
        {/* Sidebar - List of assistants */}
        <div className="assistant-list-section">
          <div className="section-header">
            <h2>Danh sách Assistant</h2>
            <button className="create-btn" onClick={handleCreateNew}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Tạo mới
            </button>
          </div>

          <div className="assistant-list">
            {assistants.map(assistant => (
              <div
                key={assistant.id}
                className={`assistant-card ${activeAssistant?.id === assistant.id ? 'active' : ''}`}
              >
                <div className="assistant-card-header">
                  <h3>{assistant.name}</h3>
                  {activeAssistant?.id === assistant.id && (
                    <span className="active-badge">Đang dùng</span>
                  )}
                </div>
                <div className="assistant-card-info">
                  <span className="model-badge">{assistant.model}</span>
                  <span className="char-limit">
                    {assistant.character_min}-{assistant.character_max} ký tự
                  </span>
                </div>
                <div className="assistant-card-actions">
                  <button onClick={() => handleEdit(assistant)}>Sửa</button>
                  <button onClick={() => handleActivate(assistant.id)}>Kích hoạt</button>
                  {assistants.length > 1 && (
                    <button className="delete" onClick={() => handleDelete(assistant.id)}>Xóa</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main - Editor */}
        <div className="assistant-editor-section">
          {(isCreating || editingAssistant) ? (
            <div className="editor-panel">
              <div className="editor-header">
                <h2>{isCreating ? 'Tạo Assistant mới' : `Sửa: ${editingAssistant?.name}`}</h2>
                <button className="close-btn" onClick={() => { setIsCreating(false); setEditingAssistant(null); }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>

              {/* Name */}
              <div className="form-group">
                <label>Tên Assistant</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="VD: Tin tức nóng, Review phim..."
                />
              </div>

              {/* Model */}
              <div className="form-group">
                <label>Model AI</label>
                <select
                  value={formData.model}
                  onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                >
                  {options.models.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              {/* Writing Style */}
              <div className="form-group">
                <label>Phong cách viết</label>
                <textarea
                  value={formData.writing_style}
                  onChange={(e) => setFormData(prev => ({ ...prev, writing_style: e.target.value }))}
                  placeholder="VD: Viết ngắn gọn, súc tích. Sử dụng emoji phù hợp..."
                  rows={3}
                />
                <div className="style-suggestions">
                  {options.styles.map(s => (
                    <button
                      key={s.id}
                      className="style-chip"
                      onClick={() => setFormData(prev => ({ ...prev, writing_style: s.description }))}
                      title={s.description}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Character Limits */}
              <div className="form-row">
                <div className="form-group">
                  <label>Độ dài tối thiểu (ký tự)</label>
                  <input
                    type="number"
                    value={formData.character_min}
                    onChange={(e) => setFormData(prev => ({ ...prev, character_min: parseInt(e.target.value) || 0 }))}
                    min={50}
                    max={2000}
                  />
                </div>
                <div className="form-group">
                  <label>Độ dài tối đa (ký tự)</label>
                  <input
                    type="number"
                    value={formData.character_max}
                    onChange={(e) => setFormData(prev => ({ ...prev, character_max: parseInt(e.target.value) || 0 }))}
                    min={50}
                    max={5000}
                  />
                </div>
              </div>

              {/* Emojis */}
              <div className="form-group">
                <label>Emoji ({formData.emojis.length} đã chọn)</label>
                <div className="emoji-grid">
                  {options.emojis.map((emoji, i) => (
                    <button
                      key={i}
                      className={`emoji-btn ${formData.emojis.includes(emoji) ? 'selected' : ''}`}
                      onClick={() => toggleEmoji(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                {formData.emojis.length > 0 && (
                  <div className="selected-items">
                    Đã chọn: {formData.emojis.join(' ')}
                  </div>
                )}
              </div>

              {/* Hashtags */}
              <div className="form-group">
                <label>Hashtags ({formData.hashtags.length} đã chọn)</label>
                <div className="hashtag-categories">
                  {Object.entries(options.hashtags).map(([category, tags]) => (
                    <div key={category} className="hashtag-category">
                      <span className="category-label">{category}:</span>
                      <div className="hashtag-list">
                        {tags.map((tag, i) => (
                          <button
                            key={i}
                            className={`hashtag-btn ${formData.hashtags.includes(tag) ? 'selected' : ''}`}
                            onClick={() => toggleHashtag(tag)}
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {formData.hashtags.length > 0 && (
                  <div className="selected-items">
                    Đã chọn: {formData.hashtags.join(' ')}
                  </div>
                )}
              </div>

              {/* System Prompt */}
              <div className="form-group">
                <label>Hướng dẫn bổ sung (System Prompt)</label>
                <textarea
                  value={formData.system_prompt}
                  onChange={(e) => setFormData(prev => ({ ...prev, system_prompt: e.target.value }))}
                  placeholder="VD: Luôn bắt đầu bằng emoji fire. Kết thúc bằng câu hỏi kêu gọi bình luận..."
                  rows={4}
                />
              </div>

              {/* Advanced Settings */}
              <div className="form-row">
                <div className="form-group">
                  <label>Temperature (0-1)</label>
                  <input
                    type="number"
                    value={formData.temperature}
                    onChange={(e) => setFormData(prev => ({ ...prev, temperature: parseFloat(e.target.value) || 0 }))}
                    min={0}
                    max={1}
                    step={0.1}
                  />
                  <small>0 = Cố định, 1 = Sáng tạo</small>
                </div>
                <div className="form-group">
                  <label>Max Tokens</label>
                  <input
                    type="number"
                    value={formData.max_tokens}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_tokens: parseInt(e.target.value) || 0 }))}
                    min={100}
                    max={2000}
                  />
                  <small>Độ dài tối đa phản hồi</small>
                </div>
              </div>

              {/* Save Button */}
              <div className="editor-actions">
                <button className="cancel-btn" onClick={() => { setIsCreating(false); setEditingAssistant(null); }}>
                  Hủy
                </button>
                <button className="save-btn" onClick={handleSave} disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu Assistant'}
                </button>
              </div>
            </div>
          ) : (
            <div className="no-editor">
              <div className="no-editor-content">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="1">
                  <circle cx="12" cy="12" r="3"></circle>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                </svg>
                <h3>Chọn Assistant để chỉnh sửa</h3>
                <p>Hoặc tạo Assistant mới để tùy chỉnh phong cách viết content của bạn</p>
                <button className="create-btn large" onClick={handleCreateNew}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                  Tạo Assistant mới
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AssistantSettings;
