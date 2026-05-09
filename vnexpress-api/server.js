const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// PostgreSQL connection
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'luthanh102',
  database: 'vnexpress_news'
});

// Source mapping
const SOURCE_NAMES = {
  'the-gioi': 'Thế giới',
  'kinh-doanh': 'Kinh doanh',
  'thoi-su': 'Thời sự',
  'giai-tri': 'Giải trí'
};

// API: Get all articles with filters
app.get('/api/articles', async (req, res) => {
  try {
    const { source, search, limit = 100 } = req.query;
    
    let query = `
      SELECT id, article_id, source, crawl_date, publish_date, title, 
             description, content, image_url, article_url, created_at
      FROM articles 
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;
    
    if (source && source !== 'all') {
      paramCount++;
      query += ` AND source = $${paramCount}`;
      params.push(source);
    }
    
    if (search) {
      paramCount++;
      query += ` AND (title ILIKE $${paramCount} OR description ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }
    
    query += ` ORDER BY publish_date DESC NULLS LAST, created_at DESC`;
    
    if (limit) {
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      params.push(parseInt(limit));
    }
    
    const result = await pool.query(query, params);
    
    res.json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching articles:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching articles',
      error: error.message
    });
  }
});

// API: Get statistics by source
app.get('/api/statistics', async (req, res) => {
  try {
    // Total articles
    const totalResult = await pool.query('SELECT COUNT(*) as total FROM articles');
    
    // Articles by source
    const bySourceResult = await pool.query(`
      SELECT source, COUNT(*) as count 
      FROM articles 
      GROUP BY source 
      ORDER BY count DESC
    `);
    
    // Articles by date (last 7 days)
    const byDateResult = await pool.query(`
      SELECT publish_date::date as date, source, COUNT(*) as count
      FROM articles 
      WHERE publish_date IS NOT NULL
        AND publish_date >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY publish_date::date, source
      ORDER BY date DESC
    `);
    
    // Recent articles count (last 24 hours)
    const recentResult = await pool.query(`
      SELECT COUNT(*) as recent_count
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
    `);
    
    const statistics = {
      total: parseInt(totalResult.rows[0].total),
      by_source: {},
      by_date: [],
      recent_count: parseInt(recentResult.rows[0].recent_count)
    };
    
    // Format by_source
    bySourceResult.rows.forEach(row => {
      statistics.by_source[row.source] = {
        count: parseInt(row.count),
        name: SOURCE_NAMES[row.source] || row.source
      };
    });
    
    // Format by_date
    byDateResult.rows.forEach(row => {
      const existingDate = statistics.by_date.find(d => d.date === row.date.toISOString().split('T')[0]);
      if (existingDate) {
        existingDate.sources[row.source] = parseInt(row.count);
      } else {
        statistics.by_date.push({
          date: row.date.toISOString().split('T')[0],
          sources: { [row.source]: parseInt(row.count) }
        });
      }
    });
    
    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    console.error('Error fetching statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: error.message
    });
  }
});

// API: Trigger crawl for a specific source
app.post('/api/crawl', async (req, res) => {
  const { source } = req.body;
  
  try {
    console.log(`Starting crawl for source: ${source || 'all'}`);
    
    // Use python3 with the script
    const pythonPath = '/Users/luthanh/anaconda3/bin/python3';
    const scriptPath = '/Users/luthanh/TechSolveContentCreator2/crawl_vnexpress_multi.py';
    const args = source ? [scriptPath, source] : [scriptPath, 'all'];
    
    return new Promise((resolve, reject) => {
      const crawlProcess = spawn(pythonPath, args, {
        cwd: '/Users/luthanh/TechSolveContentCreator2',
        stdio: ['ignore', 'pipe', 'pipe']
      });
      
      let output = '';
      let errorOutput = '';
      
      crawlProcess.stdout.on('data', (data) => {
        const text = data.toString();
        output += text;
        // Log progress
        if (text.includes('[') && text.includes('/60]')) {
          console.log(`Crawl progress: ${text.trim()}`);
        }
      });
      
      crawlProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      crawlProcess.on('close', async (code) => {
        console.log(`Crawl process finished with code ${code}`);
        console.log(`Output length: ${output.length} chars`);
        
        // Get updated statistics
        try {
          const statsResult = await pool.query(`
            SELECT source, COUNT(*) as count 
            FROM articles 
            GROUP BY source 
            ORDER BY count DESC
          `);
          
          const totalResult = await pool.query('SELECT COUNT(*) as total FROM articles');
          
          const statistics = {
            total: parseInt(totalResult.rows[0].total),
            by_source: {}
          };
          
          statsResult.rows.forEach(row => {
            statistics.by_source[row.source] = {
              count: parseInt(row.count),
              name: SOURCE_NAMES[row.source] || row.source
            };
          });
          
          // Count new articles from output
          const newMatch = output.match(/Bài viết mới:\s*(\d+)/);
          const skippedMatch = output.match(/Bài viết bỏ qua.*:\s*(\d+)/);
          
          res.json({
            success: true,
            message: `Đã cào thành công! ${newMatch ? `Mới: ${newMatch[1]}` : ''} ${skippedMatch ? `Bỏ qua: ${skippedMatch[1]}` : ''}`,
            newArticles: newMatch ? parseInt(newMatch[1]) : 0,
            skippedArticles: skippedMatch ? parseInt(skippedMatch[1]) : 0,
            statistics
          });
          resolve();
        } catch (err) {
          console.error('Error getting stats after crawl:', err);
          res.json({
            success: true,
            message: 'Crawl hoàn tất',
            statistics: null
          });
          resolve();
        }
      });
      
      crawlProcess.on('error', (err) => {
        console.error('Process error:', err);
        res.status(500).json({
          success: false,
          message: 'Failed to start crawl process',
          error: err.message
        });
        reject(err);
      });
      
      // Timeout after 5 minutes
      setTimeout(() => {
        crawlProcess.kill();
        res.json({
          success: true,
          message: 'Crawl đã bị dừng do timeout',
          statistics: null
        });
        resolve();
      }, 300000);
    });
    
  } catch (error) {
    console.error('Error starting crawl:', error);
    res.status(500).json({
      success: false,
      message: 'Error starting crawl process',
      error: error.message
    });
  }
});

// API: Get single article by ID
app.get('/api/articles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM articles WHERE id = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching article:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching article',
      error: error.message
    });
  }
});

// API: Get crawl status for today
app.get('/api/crawl-status', async (req, res) => {
  try {
    // Get today's crawl date
    const todayResult = await pool.query(`
      SELECT DISTINCT crawl_date 
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
    `);
    
    const hasTodayData = todayResult.rows.length > 0;
    
    // Get article count by source for today
    const bySourceResult = await pool.query(`
      SELECT source, COUNT(*) as count 
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
      GROUP BY source 
      ORDER BY count DESC
    `);
    
    // Get total articles today
    const totalTodayResult = await pool.query(`
      SELECT COUNT(*) as total
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
    `);
    
    // Check if we have data from all sources today
    const expectedSources = ['the-gioi', 'kinh-doanh', 'thoi-su', 'giai-tri'];
    const sourcesWithData = bySourceResult.rows.map(r => r.source);
    const missingSources = expectedSources.filter(s => !sourcesWithData.includes(s));
    
    const isFullyCrawled = missingSources.length === 0 && sourcesWithData.length > 0;
    
    res.json({
      success: true,
      data: {
        isFullyCrawled: isFullyCrawled,
        hasTodayData: hasTodayData,
        totalToday: parseInt(totalTodayResult.rows[0].total),
        by_source: bySourceResult.rows.reduce((acc, row) => {
          acc[row.source] = parseInt(row.count);
          return acc;
        }, {}),
        missing_sources: missingSources,
        message: isFullyCrawled 
          ? `Đã cào đầy đủ bài viết cho ngày hôm nay (${totalTodayResult.rows[0].total} bài)`
          : missingSources.length > 0
            ? `Chưa cào đủ. Thiếu: ${missingSources.join(', ')}`
            : 'Chưa có dữ liệu hôm nay'
      }
    });
  } catch (error) {
    console.error('Error checking crawl status:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking crawl status',
      error: error.message
    });
  }
});

// API: Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    sources: Object.keys(SOURCE_NAMES)
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API endpoint: http://localhost:${PORT}/api/articles`);
  console.log(`Statistics: http://localhost:${PORT}/api/statistics`);
  console.log(`Available sources: ${Object.keys(SOURCE_NAMES).join(', ')}`);
});
