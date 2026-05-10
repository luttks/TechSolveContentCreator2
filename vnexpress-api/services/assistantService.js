/**
 * Assistant Service - Quản lý cài đặt chatbot tùy chỉnh
 */

const { pool } = require('../services/db');
require('dotenv').config();

// Groq API
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Available models
const AVAILABLE_MODELS = [
  { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Nhanh)', description: 'Tốc độ nhanh, phù hợp cho hầu hết tác vụ' },
  { id: 'llama-3.1-70b-versatile', name: 'Llama 3.1 70B (Mạnh)', description: 'Chất lượng cao, phù hợp cho nội dung phức tạp' },
  { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B', description: 'Cân bằng giữa tốc độ và chất lượng' },
  { id: 'gemma-7b-it', name: 'Gemma 7B', description: 'Model nhẹ, nhanh' }
];

// Writing styles
const WRITING_STYLES = [
  { id: 'concise', name: 'Ngắn gọn', description: 'Viết ngắn gọn, súc tích, đi thẳng vào vấn đề' },
  { id: 'formal', name: 'Trang trọng', description: 'Viết formal, chuyên nghiệp, phù hợp với tin tức nghiêm túc' },
  { id: 'casual', name: 'Bình dân', description: 'Viết gần gũi, thân thiện, dễ hiểu' },
  { id: 'viral', name: 'Câu view', description: 'Thu hút, gây tò mò, nhiều emoji' },
  { id: 'detailed', name: 'Chi tiết', description: 'Bài viết dài, đầy đủ thông tin' },
  { id: 'custom', name: 'Tùy chỉnh', description: 'Tự định nghĩa phong cách riêng' }
];

// Common emojis
const COMMON_EMOJIS = [
  '📰', '📢', '⚡', '🔥', '💥', '🎯', '✅', '❌', '🔴', '🟢',
  '👇', '👉', '👈', '🔗', '📌', '💡', '🎉', '😱', '🤔', '👍',
  '❤️', '💬', '📊', '🏆', '🎬', '🍿', '⚽', '🏀', '📱', '💻'
];

// Common hashtags by category
const HASHTAG_CATEGORIES = {
  news: ['#TinTức', '#ThờiSự', '#TinNóng', '#MớiNhất', '#CậpNhật'],
  world: ['#ThếGiới', '#QuốcTế', '#NgoạiGiao', '#ĐờiSống'],
  business: ['#KinhDoanh', '#ThịTrường', '#TàiChính', '#ĐầuTư', '#Crypto'],
  entertainment: ['#GiảiTrí', '#Sao', '#Phim', '#Nhạc', '#Sách'],
  tech: ['#CôngNghệ', '#AI', '#Startup', '#Smartphone', '#App'],
  sports: ['#ThểThao', '#BóngĐá', '#ChampionsLeague', '#PremierLeague']
};

/**
 * Get all assistant settings
 */
async function getAllSettings() {
  try {
    const result = await pool.query(`
      SELECT * FROM assistant_settings 
      ORDER BY is_active DESC, updated_at DESC
    `);

    return {
      success: true,
      assistants: result.rows
    };
  } catch (error) {
    console.error('Get all settings error:', error);
    return {
      success: false,
      error: error.message,
      assistants: []
    };
  }
}

/**
 * Get active assistant settings
 */
async function getActiveSettings() {
  try {
    const result = await pool.query(`
      SELECT * FROM assistant_settings 
      WHERE is_active = true 
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      // Get default if no active
      const defaultResult = await pool.query(`
        SELECT * FROM assistant_settings 
        ORDER BY id ASC 
        LIMIT 1
      `);
      
      if (defaultResult.rows.length === 0) {
        return {
          success: false,
          error: 'No assistant settings found',
          assistant: null
        };
      }
      
      return {
        success: true,
        assistant: defaultResult.rows[0]
      };
    }

    return {
      success: true,
      assistant: result.rows[0]
    };
  } catch (error) {
    console.error('Get active settings error:', error);
    return {
      success: false,
      error: error.message,
      assistant: null
    };
  }
}

/**
 * Get assistant by ID
 */
async function getSettingsById(id) {
  try {
    const result = await pool.query(
      'SELECT * FROM assistant_settings WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        error: 'Assistant not found'
      };
    }

    return {
      success: true,
      assistant: result.rows[0]
    };
  } catch (error) {
    console.error('Get settings by ID error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Create new assistant
 */
async function createAssistant(data) {
  try {
    const result = await pool.query(`
      INSERT INTO assistant_settings 
      (name, model, writing_style, character_min, character_max, emojis, hashtags, system_prompt, temperature, max_tokens, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `, [
      data.name || 'Assistant mới',
      data.model || 'llama-3.1-8b-instant',
      data.writing_style || '',
      data.character_min || 100,
      data.character_max || 500,
      data.emojis || '',
      data.hashtags || '',
      data.system_prompt || '',
      data.temperature || 0.7,
      data.max_tokens || 800,
      data.is_active || false
    ]);

    return {
      success: true,
      assistant: result.rows[0]
    };
  } catch (error) {
    console.error('Create assistant error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Update assistant
 */
async function updateAssistant(id, data) {
  try {
    const fields = [];
    const values = [];
    let paramCount = 0;

    const allowedFields = [
      'name', 'model', 'writing_style', 'character_min', 'character_max',
      'emojis', 'hashtags', 'system_prompt', 'temperature', 'max_tokens', 'is_active'
    ];

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        paramCount++;
        fields.push(`${field} = $${paramCount}`);
        values.push(data[field]);
      }
    }

    if (fields.length === 0) {
      return {
        success: false,
        error: 'No fields to update'
      };
    }

    paramCount++;
    fields.push(`updated_at = NOW()`);
    values.push(id);

    const query = `
      UPDATE assistant_settings 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return {
        success: false,
        error: 'Assistant not found'
      };
    }

    return {
      success: true,
      assistant: result.rows[0]
    };
  } catch (error) {
    console.error('Update assistant error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Delete assistant
 */
async function deleteAssistant(id) {
  try {
    // Check if it's the last assistant
    const countResult = await pool.query('SELECT COUNT(*) FROM assistant_settings');
    if (parseInt(countResult.rows[0].count) <= 1) {
      return {
        success: false,
        error: 'Cannot delete the last assistant'
      };
    }

    const result = await pool.query(
      'DELETE FROM assistant_settings WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        error: 'Assistant not found'
      };
    }

    return {
      success: true,
      message: 'Assistant deleted successfully'
    };
  } catch (error) {
    console.error('Delete assistant error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Set active assistant
 */
async function setActiveAssistant(id) {
  try {
    // Deactivate all
    await pool.query('UPDATE assistant_settings SET is_active = false');
    
    // Activate selected
    const result = await pool.query(`
      UPDATE assistant_settings 
      SET is_active = true, updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [id]);

    if (result.rows.length === 0) {
      return {
        success: false,
        error: 'Assistant not found'
      };
    }

    return {
      success: true,
      assistant: result.rows[0]
    };
  } catch (error) {
    console.error('Set active assistant error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Generate content with custom assistant settings
 */
async function generateWithSettings(article, assistantId = null) {
  try {
    let settings;
    
    if (assistantId) {
      const result = await getSettingsById(assistantId);
      if (result.success) {
        settings = result.assistant;
      } else {
        // Fallback to active
        const activeResult = await getActiveSettings();
        settings = activeResult.assistant;
      }
    } else {
      const activeResult = await getActiveSettings();
      settings = activeResult.assistant;
    }

    if (!settings) {
      throw new Error('No assistant settings found');
    }

    const { spawn } = require('child_process');

    // Build prompt based on settings
    const prompt = buildPrompt(article, settings);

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

input_data = json.loads(sys.argv[1])

prompt = input_data['prompt']
model = input_data.get('model', 'llama-3.1-8b-instant')
temperature = input_data.get('temperature', 0.7)
max_tokens = input_data.get('max_tokens', 800)

data = json.dumps({
    "model": model,
    "messages": [
        {"role": "user", "content": prompt}
    ],
    "temperature": temperature,
    "max_tokens": max_tokens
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
        model: settings.model,
        temperature: settings.temperature,
        max_tokens: settings.max_tokens,
        article_url: article.article_url || article.article_url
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
              resolve({
                ...result,
                assistant_used: settings.name
              });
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
    console.error('Generate with settings error:', error);
    throw error;
  }
}

/**
 * Build prompt based on assistant settings
 */
function buildPrompt(article, settings) {
  let styleInstructions = '';
  
  // Writing style
  if (settings.writing_style) {
    styleInstructions += settings.writing_style + '\n';
  }
  
  // Character limits
  if (settings.character_min && settings.character_max) {
    styleInstructions += `- Độ dài bài viết: ${settings.character_min}-${settings.character_max} ký tự\n`;
  } else if (settings.character_max) {
    styleInstructions += `- Tối đa ${settings.character_max} ký tự\n`;
  }
  
  // Emojis
  if (settings.emojis) {
    const emojiList = settings.emojis.split(',').map(e => e.trim()).filter(e => e);
    if (emojiList.length > 0) {
      styleInstructions += `- Sử dụng các emoji: ${emojiList.join(' ')}\n`;
    }
  }
  
  // System prompt
  if (settings.system_prompt) {
    styleInstructions += `\n${settings.system_prompt}`;
  }

  // Base prompt
  const prompt = `Bạn là chuyên gia viết content cho mạng xã hội.

Viết bài đăng dựa trên tin tức sau:

TIÊU ĐỀ: ${article.title || ''}

NỘI DUNG: ${article.content || article.description || ''}

LINK: ${article.article_url || ''}

YÊU CẦU BỔ SUNG:
${styleInstructions}

TRẢ LỜI BẰNG JSON với format:
{
    "post_content": "... nội dung bài đăng (KHÔNG chứa link trong phần này)...",
    "hashtags": ["#tag1", "#tag2", "#tag3"]
}

CHỉ trả lời JSON, không giải thích gì thêm.`;

  return prompt;
}

/**
 * Get available options (models, styles, emojis, hashtags)
 */
function getOptions() {
  return {
    success: true,
    models: AVAILABLE_MODELS,
    styles: WRITING_STYLES,
    emojis: COMMON_EMOJIS,
    hashtags: HASHTAG_CATEGORIES
  };
}

module.exports = {
  getAllSettings,
  getActiveSettings,
  getSettingsById,
  createAssistant,
  updateAssistant,
  deleteAssistant,
  setActiveAssistant,
  generateWithSettings,
  getOptions,
  AVAILABLE_MODELS,
  WRITING_STYLES,
  COMMON_EMOJIS,
  HASHTAG_CATEGORIES
};
