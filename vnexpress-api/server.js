const express = require('express');
const cors = require('cors');
const { spawn } = require('child_process');
const path = require('path');
require('dotenv').config();
const { pool } = require('./services/db');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Source mapping
const SOURCE_NAMES = {
  'the-gioi': 'Thế giới',
  'kinh-doanh': 'Kinh doanh',
  'thoi-su': 'Thời sự',
  'giai-tri': 'Giải trí'
};

// ============ ARTICLE ENDPOINTS ============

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

// ============ STATISTICS ENDPOINTS ============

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
    
    // Facebook posts statistics
    const fbPostsResult = await pool.query(`
      SELECT 
        COUNT(*) as total_posts,
        COUNT(CASE WHEN status = 'posted' THEN 1 END) as posted_count,
        COUNT(CASE WHEN status = 'draft' THEN 1 END) as draft_count,
        COUNT(CASE WHEN status = 'scheduled' THEN 1 END) as scheduled_count
      FROM facebook_posts
    `);
    
    const statistics = {
      total: parseInt(totalResult.rows[0].total),
      by_source: {},
      by_date: [],
      recent_count: parseInt(recentResult.rows[0].recent_count),
      facebook: {
        total: parseInt(fbPostsResult.rows[0].total_posts),
        posted: parseInt(fbPostsResult.rows[0].posted_count),
        draft: parseInt(fbPostsResult.rows[0].draft_count),
        scheduled: parseInt(fbPostsResult.rows[0].scheduled_count)
      }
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

// API: Get crawl status for today
app.get('/api/crawl-status', async (req, res) => {
  try {
    const todayResult = await pool.query(`
      SELECT DISTINCT crawl_date 
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
    `);
    
    const hasTodayData = todayResult.rows.length > 0;
    
    const bySourceResult = await pool.query(`
      SELECT source, COUNT(*) as count 
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
      GROUP BY source 
      ORDER BY count DESC
    `);
    
    const totalTodayResult = await pool.query(`
      SELECT COUNT(*) as total
      FROM articles 
      WHERE crawl_date = CURRENT_DATE
    `);
    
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

// ============ CRAWL ENDPOINT ============

// API: Trigger crawl for a specific source
app.post('/api/crawl', async (req, res) => {
  const { source } = req.body;
  
  try {
    console.log(`Starting crawl for source: ${source || 'all'}`);
    
    const pythonPath = '/Users/luthanh/anaconda3/bin/python3';
    const scriptPath = '/Users/luthanh/TechSolveContentCreator2/crawl_vnexpress_multi.py';
    const args = source ? [scriptPath, source] : [scriptPath, 'all'];
    
    return new Promise((resolve, reject) => {
      const crawlProcess = spawn(pythonPath, args, {
        cwd: '/Users/luthanh/TechSolveContentCreator2',
        stdio: ['ignore', 'pipe', 'pipe']
      });
      
      let output = '';
      
      crawlProcess.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      crawlProcess.stderr.on('data', (data) => {
        console.error('Crawl stderr:', data.toString());
      });
      
      crawlProcess.on('close', async (code) => {
        console.log(`Crawl process finished with code ${code}`);
        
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

// ============ FACEBOOK POST ENDPOINTS ============

// API: Get all Facebook posts
app.get('/api/facebook/posts', async (req, res) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;
    
    let query = `
      SELECT fp.*, a.title as article_title, a.article_url, a.image_url as article_image
      FROM facebook_posts fp
      LEFT JOIN articles a ON fp.article_id = a.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;
    
    if (status && status !== 'all') {
      paramCount++;
      query += ` AND fp.status = $${paramCount}`;
      params.push(status);
    }
    
    query += ` ORDER BY fp.created_at DESC`;
    
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    params.push(parseInt(limit));
    
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(parseInt(offset));
    
    const result = await pool.query(query, params);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM facebook_posts WHERE 1=1';
    const countParams = [];
    
    if (status && status !== 'all') {
      countQuery += ' AND status = $1';
      countParams.push(status);
    }
    
    const countResult = await pool.query(countQuery, countParams);
    
    res.json({
      success: true,
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Error fetching Facebook posts:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching Facebook posts',
      error: error.message
    });
  }
});

// API: Get articles for auto-post (not yet posted)
app.get('/api/facebook/available-articles', async (req, res) => {
  try {
    const { source, search, limit = 20 } = req.query;
    
    let query = `
      SELECT a.* 
      FROM articles a
      WHERE a.id NOT IN (
        SELECT COALESCE(article_id, 0) FROM facebook_posts WHERE article_id IS NOT NULL
      )
    `;
    const params = [];
    let paramCount = 0;
    
    if (source && source !== 'all') {
      paramCount++;
      query += ` AND a.source = $${paramCount}`;
      params.push(source);
    }
    
    if (search) {
      paramCount++;
      query += ` AND a.title ILIKE $${paramCount}`;
      params.push(`%${search}%`);
    }
    
    query += ` ORDER BY a.publish_date DESC NULLS LAST LIMIT $${paramCount + 1}`;
    params.push(parseInt(limit));
    
    const result = await pool.query(query, params);
    
    res.json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching available articles:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching available articles',
      error: error.message
    });
  }
});

// API: Generate content with Gemini AI
app.post('/api/facebook/generate', async (req, res) => {
  try {
    const { articleId, options = {} } = req.body;
    
    // Get article from database
    const articleResult = await pool.query(
      'SELECT * FROM articles WHERE id = $1',
      [articleId]
    );
    
    if (articleResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Article not found'
      });
    }
    
    const article = articleResult.rows[0];
    
    // Generate content using Gemini
    const { spawn } = require('child_process');
    
    const pythonPath = '/Users/luthanh/anaconda3/bin/python3';
    const scriptPath = '/Users/luthanh/TechSolveContentCreator2/vnexpress-api/services/generate_content.py';
    
    const optionsStr = JSON.stringify({
      title: article.title,
      content: article.content || article.description,
      article_url: article.article_url,
      image_url: article.image_url,
      ...options
    });
    
    const result = await new Promise((resolve, reject) => {
      const process = spawn(pythonPath, [scriptPath], {
        cwd: '/Users/luthanh/TechSolveContentCreator2/vnexpress-api/services'
      });
      
      let output = '';
      let errorOutput = '';
      
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      process.on('close', (code) => {
        if (code === 0) {
          try {
            const parsed = JSON.parse(output);
            resolve(parsed);
          } catch (e) {
            resolve({ success: true, content: output });
          }
        } else {
          reject(new Error(errorOutput || 'Generation failed'));
        }
      });
      
      process.on('error', reject);
      
      // Send data to stdin
      process.stdin.write(optionsStr);
      process.stdin.end();
      
      // Timeout
      setTimeout(() => {
        process.kill();
        reject(new Error('Generation timeout'));
      }, 60000);
    });
    
    res.json({
      success: true,
      data: {
        content: result.content || result.post_content,
        imageCaption: result.image_caption,
        hashtags: result.hashtags,
        model: result.model || options.model
      }
    });
  } catch (error) {
    console.error('Error generating content:', error);
    const errorMessage = error.message.includes('quota') 
      ? 'API đã hết quota. Vui lòng đợi hoặc nâng cấp gói Google AI.'
      : error.message.includes('timeout')
      ? 'Yêu cầu bị timeout. Vui lòng thử lại.'
      : 'Lỗi khi tạo nội dung: ' + error.message;
    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message
    });
  }
});

// API: Save Facebook post as draft
app.post('/api/facebook/draft', async (req, res) => {
  try {
    const { articleId, content, imageUrl, aiModel, hashtags } = req.body;
    
    const result = await pool.query(`
      INSERT INTO facebook_posts (article_id, content, image_url, ai_model, hashtags, status)
      VALUES ($1, $2, $3, $4, $5, 'draft')
      RETURNING *
    `, [articleId, content, imageUrl, aiModel || 'gemini-2.5-flash', hashtags]);
    
    res.json({
      success: true,
      data: result.rows[0],
      message: 'Đã lưu bản nháp thành công'
    });
  } catch (error) {
    console.error('Error saving draft:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving draft',
      error: error.message
    });
  }
});

// API: Post to Facebook
app.post('/api/facebook/post', async (req, res) => {
  try {
    const { postId, content, imageUrl, articleId } = req.body;
    
    // Facebook credentials
    const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
    const pageId = process.env.FACEBOOK_PAGE_ID || 'me';
    
    // Post to Facebook
    const axios = require('axios');
    
    let fbResponse;
    
    if (imageUrl) {
      // Upload photo first
      const photoResponse = await axios.post(
        `https://graph.facebook.com/v18.0/${pageId}/photos`,
        {
          url: imageUrl,
          caption: content,
          published: true
        },
        { params: { access_token: accessToken } }
      );
      
      fbResponse = {
        success: true,
        postId: photoResponse.data.id,
        postUrl: `https://www.facebook.com/${photoResponse.data.id}`
      };
    } else {
      // Text-only post
      const postResponse = await axios.post(
        `https://graph.facebook.com/v18.0/${pageId}/feed`,
        {
          message: content,
          published: true
        },
        { params: { access_token: accessToken } }
      );
      
      fbResponse = {
        success: true,
        postId: postResponse.data.id,
        postUrl: `https://www.facebook.com/${postResponse.data.id}`
      };
    }
    
    // Update database
    if (postId) {
      await pool.query(`
        UPDATE facebook_posts 
        SET status = 'posted', 
            post_id = $1, 
            posted_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [fbResponse.postId, postId]);
    } else {
      // Create new record if no postId
      await pool.query(`
        INSERT INTO facebook_posts (article_id, post_id, content, image_url, status, posted_at)
        VALUES ($1, $2, $3, $4, 'posted', CURRENT_TIMESTAMP)
      `, [articleId, fbResponse.postId, content, imageUrl]);
    }
    
    res.json({
      success: true,
      data: fbResponse,
      message: 'Đăng bài thành công!'
    });
  } catch (error) {
    console.error('Error posting to Facebook:', error);
    res.status(500).json({
      success: false,
      message: 'Error posting to Facebook',
      error: error.response?.data?.error?.message || error.message
    });
  }
});

// API: Delete Facebook post
app.delete('/api/facebook/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get post info first
    const postResult = await pool.query(
      'SELECT * FROM facebook_posts WHERE id = $1',
      [id]
    );
    
    if (postResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }
    
    // Delete from Facebook if posted
    if (postResult.rows[0].post_id && postResult.rows[0].status === 'posted') {
      const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
      
      const axios = require('axios');
      await axios.delete(
        `https://graph.facebook.com/v18.0/${postResult.rows[0].post_id}`,
        { params: { access_token: accessToken } }
      );
    }
    
    // Delete from database
    await pool.query('DELETE FROM facebook_posts WHERE id = $1', [id]);
    
    res.json({
      success: true,
      message: 'Đã xóa bài đăng thành công'
    });
  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting post',
      error: error.message
    });
  }
});

// API: Update Facebook post
app.put('/api/facebook/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { content, hashtags } = req.body;
    
    const result = await pool.query(`
      UPDATE facebook_posts 
      SET content = COALESCE($1, content),
          hashtags = COALESCE($2, hashtags),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `, [content, hashtags, id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0],
      message: 'Đã cập nhật thành công'
    });
  } catch (error) {
    console.error('Error updating post:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating post',
      error: error.message
    });
  }
});

// API: Get Facebook page info
app.get('/api/facebook/page-info', async (req, res) => {
  try {
    const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
    
    const axios = require('axios');
    const response = await axios.get(
      'https://graph.facebook.com/v18.0/me',
      {
        params: {
          access_token: accessToken,
          fields: 'id,name,fan_count,followers_count,picture'
        }
      }
    );
    
    res.json({
      success: true,
      data: {
        id: response.data.id,
        name: response.data.name,
        fanCount: response.data.fan_count,
        followersCount: response.data.followers_count,
        picture: response.data.picture?.data?.url
      }
    });
  } catch (error) {
    console.error('Error fetching page info:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching page info',
      error: error.response?.data?.error?.message || error.message
    });
  }
});

// Import services
const telegramService = require('./services/telegramService');
const assistantService = require('./services/assistantService');

// ============ TELEGRAM ENDPOINTS ============

// API: Get Telegram bot info
app.get('/api/telegram/bot-info', async (req, res) => {
  try {
    const botInfo = await telegramService.getBotInfo();
    const chatInfo = await telegramService.getChatInfo();

    res.json({
      success: true,
      bot: botInfo.bot || null,
      chat: chatInfo.chat || null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get scheduled (pending) articles
app.get('/api/telegram/available-articles', async (req, res) => {
  try {
    const result = await telegramService.getScheduledPosts();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get sent posts
app.get('/api/telegram/posts', async (req, res) => {
  try {
    const result = await telegramService.getSentPosts();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get pending (draft) posts
app.get('/api/telegram/drafts', async (req, res) => {
  try {
    const result = await telegramService.getPendingPosts();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Generate content for article
app.post('/api/telegram/generate', async (req, res) => {
  try {
    const { article, model, format } = req.body;

    if (!article || !article.id) {
      return res.status(400).json({
        success: false,
        error: 'Article is required'
      });
    }

    const result = await telegramService.generateTelegramContent(article, { model, format });
    res.json({
      success: true,
      content: result
    });
  } catch (error) {
    console.error('Generate content error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get available models
app.get('/api/telegram/models', (req, res) => {
  res.json({
    success: true,
    models: telegramService.getAvailableModels()
  });
});

// API: Get content formats
app.get('/api/telegram/formats', (req, res) => {
  res.json({
    success: true,
    formats: telegramService.getContentFormats()
  });
});

// API: Send article to Telegram
app.post('/api/telegram/post', async (req, res) => {
  try {
    const { articleId, article, content } = req.body;

    if (articleId) {
      const result = await telegramService.sendPostNow(articleId);
      res.json(result);
    } else if (article) {
      const result = await telegramService.sendArticleToTelegram(article, content);
      res.json(result);
    } else {
      res.status(400).json({
        success: false,
        error: 'articleId or article is required'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Save draft
app.post('/api/telegram/draft', async (req, res) => {
  try {
    const { articleId, content, hashtags } = req.body;

    if (!articleId || !content) {
      return res.status(400).json({
        success: false,
        error: 'articleId and content are required'
      });
    }

    const result = await telegramService.saveDraft(articleId, content, hashtags);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Delete post
app.delete('/api/telegram/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await telegramService.deletePost(id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Schedule control
app.get('/api/telegram/schedule-status', (req, res) => {
  const status = telegramService.getScheduleStatus();
  res.json({
    success: true,
    ...status
  });
});

app.post('/api/telegram/schedule/start', (req, res) => {
  const { interval } = req.body;
  const result = telegramService.startScheduledPosting(interval || 30);
  res.json(result);
});

app.post('/api/telegram/schedule/stop', (req, res) => {
  const result = telegramService.stopScheduledPosting();
  res.json(result);
});

app.post('/api/telegram/schedule/post-now', async (req, res) => {
  try {
    const { articleId } = req.body;

    if (articleId) {
      const result = await telegramService.sendPostNow(articleId);
      res.json(result);
    } else {
      const result = await telegramService.processScheduledPost();
      res.json(result);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ============ HEALTH CHECK ============

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    sources: Object.keys(SOURCE_NAMES)
  });
});

// ============ ASSISTANT ENDPOINTS ============

// API: Get all assistants
app.get('/api/assistant/all', async (req, res) => {
  try {
    const result = await assistantService.getAllSettings();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get active assistant
app.get('/api/assistant/active', async (req, res) => {
  try {
    const result = await assistantService.getActiveSettings();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Get options (models, styles, emojis, hashtags) - must be before :id route
app.get('/api/assistant/options', (req, res) => {
  res.json(assistantService.getOptions());
});

// API: Get assistant by ID
app.get('/api/assistant/:id', async (req, res) => {
  try {
    const result = await assistantService.getSettingsById(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Create assistant
app.post('/api/assistant', async (req, res) => {
  try {
    const result = await assistantService.createAssistant(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Update assistant
app.put('/api/assistant/:id', async (req, res) => {
  try {
    const result = await assistantService.updateAssistant(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Delete assistant
app.delete('/api/assistant/:id', async (req, res) => {
  try {
    const result = await assistantService.deleteAssistant(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Set active assistant
app.post('/api/assistant/:id/activate', async (req, res) => {
  try {
    const result = await assistantService.setActiveAssistant(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API: Generate with assistant settings
app.post('/api/assistant/generate', async (req, res) => {
  try {
    const { article, assistantId } = req.body;

    if (!article || !article.id) {
      return res.status(400).json({
        success: false,
        error: 'Article is required'
      });
    }

    const result = await assistantService.generateWithSettings(article, assistantId);
    res.json({
      success: true,
      content: result
    });
  } catch (error) {
    console.error('Generate content error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API endpoint: http://localhost:${PORT}/api/articles`);
  console.log(`Statistics: http://localhost:${PORT}/api/statistics`);
  console.log(`Facebook posts: http://localhost:${PORT}/api/facebook/posts`);
  console.log(`Available sources: ${Object.keys(SOURCE_NAMES).join(', ')}`);
});
