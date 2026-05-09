import { useEffect, useRef } from 'react';
import './StatsPanel.css';

function StatsPanel({ statistics, sources }) {
  const chartRef = useRef(null);

  const sourceColors = {
    'the-gioi': '#3498db',
    'kinh-doanh': '#e74c3c',
    'thoi-su': '#2ecc71',
    'giai-tri': '#f39c12'
  };

  const totalArticles = statistics?.total || 0;
  const bySource = statistics?.by_source || {};

  // Prepare data for pie chart
  const chartData = sources
    .filter(s => s.key !== 'all')
    .map(s => ({
      key: s.key,
      name: s.name,
      count: bySource[s.key]?.count || 0,
      color: sourceColors[s.key] || '#95a5a6'
    }))
    .filter(d => d.count > 0);

  // Draw pie chart using Canvas
  useEffect(() => {
    if (!chartRef.current || chartData.length === 0) return;

    const canvas = chartRef.current;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 20;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Calculate total for percentages
    const total = chartData.reduce((sum, d) => sum + d.count, 0);

    // Draw pie slices
    let startAngle = -Math.PI / 2;
    chartData.forEach(data => {
      const sliceAngle = (data.count / total) * 2 * Math.PI;
      
      // Draw slice
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = data.color;
      ctx.fill();

      // Draw percentage label
      const midAngle = startAngle + sliceAngle / 2;
      const labelRadius = radius * 0.65;
      const labelX = centerX + labelRadius * Math.cos(midAngle);
      const labelY = centerY + labelRadius * Math.sin(midAngle);
      
      const percentage = ((data.count / total) * 100).toFixed(1);
      if (percentage > 5) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Segoe UI';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${percentage}%`, labelX, labelY);
      }

      startAngle += sliceAngle;
    });

    // Draw center circle (donut hole)
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.45, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Draw total in center
    ctx.fillStyle = '#333';
    ctx.font = 'bold 18px Segoe UI';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(total.toString(), centerX, centerY - 8);
    ctx.font = '12px Segoe UI';
    ctx.fillStyle = '#666';
    ctx.fillText('bài viết', centerX, centerY + 10);

  }, [chartData, totalArticles]);

  return (
    <div className="stats-panel">
      <h2 className="panel-title">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path>
          <path d="M22 12A10 10 0 0 0 12 2v10z"></path>
        </svg>
        Thống kê Dữ liệu
      </h2>
      
      <div className="stats-grid">
        {/* Summary Cards */}
        <div className="stats-cards">
          <div className="stat-card total">
            <div className="stat-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
            </div>
            <div className="stat-content">
              <span className="stat-value">{totalArticles}</span>
              <span className="stat-label">Tổng bài viết</span>
            </div>
          </div>

          <div className="stat-card recent">
            <div className="stat-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
            </div>
            <div className="stat-content">
              <span className="stat-value">{statistics?.recent_count || 0}</span>
              <span className="stat-label">Bài hôm nay</span>
            </div>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="chart-container">
          <h3>Phân bố theo nguồn</h3>
          {chartData.length > 0 ? (
            <>
              <canvas ref={chartRef} width="280" height="280"></canvas>
              <div className="chart-legend">
                {chartData.map(data => (
                  <div key={data.key} className="legend-item">
                    <span className="legend-color" style={{ backgroundColor: data.color }}></span>
                    <span className="legend-label">{data.name}</span>
                    <span className="legend-value">{data.count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="no-data">Chưa có dữ liệu</div>
          )}
        </div>

        {/* Bar Chart by Source */}
        <div className="bar-chart-container">
          <h3>Số lượng theo nguồn</h3>
          <div className="bar-chart">
            {sources.filter(s => s.key !== 'all').map(source => {
              const count = bySource[source.key]?.count || 0;
              const maxCount = Math.max(...Object.values(bySource).map(s => s.count || 0), 1);
              const percentage = (count / maxCount) * 100;
              
              return (
                <div key={source.key} className="bar-item">
                  <div className="bar-label">{source.name}</div>
                  <div className="bar-track">
                    <div 
                      className="bar-fill" 
                      style={{ 
                        width: `${percentage}%`,
                        backgroundColor: sourceColors[source.key] || '#95a5a6'
                      }}
                    ></div>
                  </div>
                  <div className="bar-value">{count}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default StatsPanel;
