/**
 * Telegram Service - Gửi tin tức qua Telegram Bot
 * Hỗ trợ nhiều format và model AI
 */

const { pool } = require('../services/db');
require('dotenv').config();

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

// Groq API
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Available models
const AVAILABLE_MODELS = [
  { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Nhanh)' },
  { id: 'llama-3.1-70b-versatile', name: 'Llama 3.1 70B (Mạnh)' },
  { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B' },
  { id: 'gemma-7b-it', name: 'Gemma 7B' }
];

// Content formats
const CONTENT_FORMATS = [
  { id: 'news', name: 'Tin tức', description: 'Bài đăng tin tức thông thường' },
  { id: 'viral', name: 'Câu view', description: 'Thu hút lượt xem, clickbait nhẹ' },
  { id: 'thread', name: 'Thread', description: 'Bài viết dạng thread với nhiều đoạn' },
  { id: 'short', name: 'Ngắn gọn', description: 'Tối đa 200 ký tự' },
  { id: 'detailed', name: 'Chi tiết', description: 'Bài viết dài, chi tiết hơn' },
  { id: 'quote', name: 'Trích dẫn', description: 'Trích dẫn nổi bật từ bài viết' }
];

// Store for scheduled posts
let scheduledTask = null;
let scheduledInterval = 30;
let isScheduledRunning = false;

/**
 * Get available models
 */
function getAvailableModels() {
  return AVAILABLE_MODELS;
}

/**
 * Get content formats
 */
function getContentFormats() {
  return CONTENT_FORMATS;
}

/**
 * Send message to Telegram
 */
async function sendMessage(text, imageUrl = null) {
  try {
    // Try to send with photo first if URL is provided
    if (imageUrl) {
      try {
        const photoResponse = await fetch(`${TELEGRAM_API_URL}/sendPhoto`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: TELEGRAM_CHAT_ID,
            photo: imageUrl,
            caption: text,
            parse_mode: 'HTML'
          })
        });

        const photoResult = await photoResponse.json();

        if (photoResult.ok) {
          return {
            success: true,
            message_id: photoResult.result.message_id,
            chat_id: photoResult.result.chat.id
          };
        }
        // If photo fails, log and continue to send text
        console.log('Photo send failed, sending text only:', photoResult.description);
      } catch (photoErr) {
        console.log('Photo send error, sending text only:', photoErr.message);
      }
    }

    // Send text message
    const response = await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: text,
        parse_mode: 'HTML',
        disable_web_page_preview: false
      })
    });

    const result = await response.json();

    if (!result.ok) {
      throw new Error(result.description || 'Failed to send message');
    }

    return {
      success: true,
      message_id: result.result.message_id,
      chat_id: result.result.chat.id
    };
  } catch (error) {
    console.error('Telegram send error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate content using Groq API
 */
async function generateTelegramContent(article, options = {}) {
  const {
    model = 'llama-3.1-8b-instant',
    format = 'news'
  } = options;

  try {
    const { spawn } = require('child_process');

    // Build prompt based on format
    const formatPrompt = getFormatPrompt(format);

    const prompt = `Bạn là chuyên gia viết content cho Telegram Channel.

Viết bài đăng Telegram dựa trên tin tức sau:

TIÊU ĐỀ: ${article.title || ''}

NỘI DUNG: ${article.content || article.description || ''}

LINK: ${article.article_url || ''}

${formatPrompt}

TRẢ LỜI BẰNG JSON với format:
{
    "post_content": "... nội dung bài đăng (KHÔNG chứa link trong phần này)...",
    "hashtags": ["#tag1", "#tag2", "#tag3"]
}

CHỉ trả lời JSON, không giải thích gì thêm.`;

    const pythonScript = `
import sys
import json
import urllib.request
import os

# Load environment variables
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

GROQ_API_KEY = os.environ.get('GROQ_API_KEY', '')
GROQ_API_URL = os.environ.get('GROQ_API_URL', 'https://api.groq.com/openai/v1/chat/completions')

# Get input
input_data = json.loads(sys.argv[1])

prompt = input_data['prompt']
model = input_data.get('model', 'llama-3.1-8b-instant')

data = json.dumps({
    "model": model,
    "messages": [
        {"role": "user", "content": prompt}
    ],
    "temperature": 0.7,
    "max_tokens": 1000
}).encode('utf-8')

req = urllib.request.Request(
    GROQ_API_URL,
    data=data,
    headers={
        'Content-Type': 'application/json',
        'Authorization': f'Bearer {GROQ_API_KEY}',
        'User-Agent': 'Mozilla/5.0'
    },
    method='POST'
)

try:
    with urllib.request.urlopen(req, timeout=60) as response:
        result = json.loads(response.read().decode('utf-8'))
    
    content = result['choices'][0]['message']['content']
    
    # Parse JSON response
    if '{' in content and '}' in content:
        start = content.find('{')
        end = content.rfind('}') + 1
        json_str = content[start:end]
        parsed = json.loads(json_str)
    else:
        parsed = {"post_content": content, "hashtags": []}
    
    # Add link at the end
    article_url = input_data.get('article_url', '')
    if article_url:
        parsed['post_content'] += f"\\n\\n🔗 Xem thêm: {article_url}"
    
    print(json.dumps(parsed, ensure_ascii=False))
    
except Exception as e:
    print(json.dumps({"error": str(e)}, ensure_ascii=False))
`;

    return new Promise((resolve, reject) => {
      const pythonProcess = spawn('/Users/luthanh/anaconda3/bin/python3', ['-c', pythonScript, JSON.stringify({
        prompt,
        model,
        article_url: article.article_url
      })]);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      pythonProcess.on('close', (code) => {
        if (stdout) {
          try {
            const result = JSON.parse(stdout.trim());
            if (result.error) {
              reject(new Error(result.error));
            } else {
              resolve(result);
            }
          } catch (e) {
            reject(new Error('Failed to parse response'));
          }
        } else {
          reject(new Error(stderr || 'Script failed'));
        }
      });

      setTimeout(() => {
        pythonProcess.kill();
        reject(new Error('Timeout generating content'));
      }, 90000);
    });

  } catch (error) {
    console.error('Generate content error:', error);
    throw error;
  }
}

/**
 * Get format prompt based on format type
 */
function getFormatPrompt(format) {
  const prompts = {
    news: `YÊU CẦU:
- Viết ngắn gọn, súc tích (150-250 từ)
- Dùng emoji phù hợp để thu hút
- Thêm 3-5 hashtag liên quan
- Viết bằng tiếng Việt tự nhiên`,

    viral: `YÊU CẦU:
- Viết gây tò mò, thu hút người đọc
- Sử dụng cụm từ gây chú ý
- Dùng emoji nhiều hơn
- Thêm 5-7 hashtag hot
- Viết bằng tiếng Việt`,

    thread: `YÊU CẦU:
- Viết dạng thread với nhiều đoạn ngắn
- Mỗi đoạn 1 ý, dùng số thứ tự
- Dùng emoji cho mỗi đoạn
- Thêm 3-5 hashtag
- Viết bằng tiếng Việt`,

    short: `YÊU CẦU:
- Rất ngắn gọn, tối đa 200 ký tự
- Dùng 1-2 emoji
- Thêm 2-3 hashtag
- Viết bằng tiếng Việt`,

    detailed: `YÊU CẦU:
- Viết chi tiết, đầy đủ thông tin (300-400 từ)
- Cấu trúc rõ ràng, có đoạn mở đầu và kết luận
- Dùng emoji phù hợp
- Thêm 5-8 hashtag
- Viết bằng tiếng Việt chuyên nghiệp`,

    quote: `YÊU CẦU:
- Trích dẫn những điểm nổi bật từ bài viết
- Dùng format: "Trích dẫn" - Giải thích ngắn
- Thêm 3-5 hashtag
- Viết bằng tiếng Việt`
  };

  return prompts[format] || prompts.news;
}

/**
 * Send article to Telegram
 */
async function sendArticleToTelegram(article, generatedContent = null) {
  try {
    let content = generatedContent;

    if (!content || !content.post_content) {
      content = await generateTelegramContent(article);
    }

    let message = `${content.post_content}\n\n`;
    if (content.hashtags && content.hashtags.length > 0) {
      message += content.hashtags.join(' ');
    }

    const result = await sendMessage(message, article.image_url);

    if (result.success) {
      await pool.query(`
        INSERT INTO telegram_posts
        (article_id, content, image_url, hashtags, status, message_id, sent_at)
        VALUES ($1, $2, $3, $4, 'sent', $5, NOW())
      `, [
        article.id,
        content.post_content,
        article.image_url,
        content.hashtags ? content.hashtags.join(' ') : '',
        result.message_id
      ]);
    }

    return result;
  } catch (error) {
    console.error('Send article to Telegram error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get bot info
 */
async function getBotInfo() {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/getMe`);
    const result = await response.json();

    if (result.ok) {
      return {
        success: true,
        bot: {
          id: result.result.id,
          username: result.result.username,
          first_name: result.result.first_name
        }
      };
    } else {
      throw new Error(result.description);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get chat info
 */
async function getChatInfo() {
  try {
    const response = await fetch(`${TELEGRAM_API_URL}/getChat?chat_id=${TELEGRAM_CHAT_ID}`);
    const result = await response.json();

    if (result.ok) {
      return {
        success: true,
        chat: {
          id: result.result.id,
          title: result.result.title,
          type: result.result.type,
          username: result.result.username,
          member_count: result.result.member_count
        }
      };
    } else {
      throw new Error(result.description);
    }
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get available articles for Telegram
 */
async function getScheduledPosts() {
  try {
    const result = await pool.query(`
      SELECT a.id, a.article_id, a.source, a.crawl_date, a.publish_date,
             a.title, a.description, a.content, a.image_url, a.article_url, a.created_at
      FROM articles a
      LEFT JOIN telegram_posts tp ON a.id = tp.article_id
      WHERE tp.id IS NULL
      ORDER BY a.publish_date DESC NULLS LAST, a.created_at DESC
      LIMIT 50
    `);

    return {
      success: true,
      posts: result.rows
    };
  } catch (error) {
    console.error('Get scheduled posts error:', error);
    return {
      success: false,
      error: error.message,
      posts: []
    };
  }
}

/**
 * Get sent posts
 */
async function getSentPosts() {
  try {
    const result = await pool.query(`
      SELECT tp.*, a.title, a.image_url, a.article_url
      FROM telegram_posts tp
      JOIN articles a ON tp.article_id = a.id
      ORDER BY tp.sent_at DESC
      LIMIT 100
    `);

    return {
      success: true,
      posts: result.rows
    };
  } catch (error) {
    console.error('Get sent posts error:', error);
    return {
      success: false,
      error: error.message,
      posts: []
    };
  }
}

/**
 * Get pending posts
 */
async function getPendingPosts() {
  try {
    const result = await pool.query(`
      SELECT tp.*, a.title, a.image_url, a.article_url
      FROM telegram_posts tp
      JOIN articles a ON tp.article_id = a.id
      WHERE tp.status = 'pending'
      ORDER BY tp.created_at DESC
    `);

    return {
      success: true,
      posts: result.rows
    };
  } catch (error) {
    console.error('Get pending posts error:', error);
    return {
      success: false,
      error: error.message,
      posts: []
    };
  }
}

/**
 * Save as draft
 */
async function saveDraft(articleId, content, hashtags) {
  try {
    await pool.query(`
      INSERT INTO telegram_posts (article_id, content, hashtags, status)
      VALUES ($1, $2, $3, 'pending')
      ON CONFLICT DO NOTHING
    `, [articleId, content, hashtags ? hashtags.join(' ') : '']);

    return { success: true };
  } catch (error) {
    console.error('Save draft error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Delete post
 */
async function deletePost(postId) {
  try {
    await pool.query('DELETE FROM telegram_posts WHERE id = $1', [postId]);
    return { success: true };
  } catch (error) {
    console.error('Delete post error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Start scheduled posting
 */
function startScheduledPosting(intervalMinutes = 30) {
  if (scheduledTask) {
    clearInterval(scheduledTask);
  }

  scheduledInterval = intervalMinutes;
  isScheduledRunning = true;

  const intervalMs = intervalMinutes * 60 * 1000;

  scheduledTask = setInterval(async () => {
    await processScheduledPost();
  }, intervalMs);

  console.log(`Telegram scheduled posting started: every ${intervalMinutes} minutes`);

  return {
    success: true,
    interval: intervalMinutes,
    nextRun: new Date(Date.now() + intervalMs).toISOString()
  };
}

/**
 * Stop scheduled posting
 */
function stopScheduledPosting() {
  if (scheduledTask) {
    clearInterval(scheduledTask);
    scheduledTask = null;
  }
  isScheduledRunning = false;
  console.log('Telegram scheduled posting stopped');
  return { success: true };
}

/**
 * Get schedule status
 */
function getScheduleStatus() {
  return {
    isRunning: isScheduledRunning,
    interval: scheduledInterval,
    nextRun: scheduledTask ? new Date(Date.now() + scheduledInterval * 60 * 1000).toISOString() : null
  };
}

/**
 * Process scheduled post
 */
async function processScheduledPost() {
  try {
    const articlesResult = await pool.query(`
      SELECT a.* FROM articles a
      LEFT JOIN telegram_posts tp ON a.id = tp.article_id
      WHERE tp.id IS NULL
      ORDER BY a.publish_date DESC NULLS LAST
      LIMIT 1
    `);

    if (articlesResult.rows.length === 0) {
      console.log('No articles to post to Telegram');
      return { success: false, message: 'No articles available' };
    }

    const article = articlesResult.rows[0];
    const result = await sendArticleToTelegram(article);

    return result;
  } catch (error) {
    console.error('Process scheduled post error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send post now
 */
async function sendPostNow(articleId) {
  try {
    const articlesResult = await pool.query('SELECT * FROM articles WHERE id = $1', [articleId]);
    const articles = articlesResult.rows;

    if (articles.length === 0) {
      return { success: false, error: 'Article not found' };
    }

    const result = await sendArticleToTelegram(articles[0]);
    return result;
  } catch (error) {
    console.error('Send post now error:', error);
    return { success: false, error: error.message };
  }
}

module.exports = {
  sendMessage,
  sendArticleToTelegram,
  generateTelegramContent,
  getAvailableModels,
  getContentFormats,
  getBotInfo,
  getChatInfo,
  getScheduledPosts,
  getSentPosts,
  getPendingPosts,
  saveDraft,
  deletePost,
  startScheduledPosting,
  stopScheduledPosting,
  getScheduleStatus,
  processScheduledPost,
  sendPostNow
};
