const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

class GeminiService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    this.genAI = new GoogleGenerativeAI(this.apiKey);
    
    this.models = {
      'gemini-2.5-flash': {
        name: 'gemini-2.5-flash',
        description: 'Nhanh, hiệu quả, giá rẻ - Khuyến nghị cho bài đăng'
      },
      'gemini-2.0-flash': {
        name: 'gemini-2.0-flash',
        description: 'Mô hình ổn định, chi phí thấp'
      },
      'gemini-1.5-flash': {
        name: 'gemini-1.5-flash',
        description: 'Cân bằng giữa tốc độ và chất lượng'
      }
    };
  }

  async generateContent(article, options = {}) {
    const {
      model = 'gemini-2.5-flash',
      tone = 'professional',
      maxLength = 500,
      addHashtags = true,
      addEmoji = false,
      language = 'vietnamese'
    } = options;

    try {
      const genModel = this.genAI.getGenerativeModel({ model });
      
      const prompt = this.buildPrompt(article, {
        tone,
        maxLength,
        addHashtags,
        addEmoji,
        language
      });

      const result = await genModel.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      return {
        success: true,
        content: text,
        model: model,
        usage: result.usageMetadata
      };
    } catch (error) {
      console.error('Gemini API Error:', error);
      return {
        success: false,
        error: error.message,
        model: model
      };
    }
  }

  buildPrompt(article, options) {
    const { tone, maxLength, addHashtags, addEmoji, language } = options;

    let toneInstruction = '';
    switch (tone) {
      case 'casual':
        toneInstruction = 'Giọng văn thân mật, gần gũi, có thể dùng ngôn ngữ đời thường.';
        break;
      case 'news':
        toneInstruction = 'Giọng văn trang trọng, khách quan, như bản tin chính thống.';
        break;
      case 'sensational':
        toneInstruction = 'Giọng văn hấp dẫn, kích thích sự tò mò, có thể dùng câu hỏi gây tò mò.';
        break;
      default:
        toneInstruction = 'Giọng văn chuyên nghiệp nhưng dễ đọc, phù hợp mạng xã hội.';
    }

    const emojiInstruction = addEmoji ? 'Thêm emoji phù hợp với nội dung.' : 'Không thêm emoji.';
    const hashtagInstruction = addHashtags 
      ? 'Thêm 3-5 hashtag liên quan ở cuối bài, mỗi hashtag cách nhau bằng dấu cách, bắt đầu bằng #.'
      : 'Không thêm hashtag.';

    return `Bạn là một chuyên gia viết content cho mạng xã hội Facebook.

Hãy viết một bài đăng Facebook dựa trên thông tin bài báo sau:

TIÊU ĐỀ: ${article.title || ''}

NỘI DUNG GỐC: ${article.content || article.description || ''}

LINK BÀI VIẾT: ${article.article_url || ''}

YÊU CẦU:
- ${toneInstruction}
- Độ dài bài viết: tối đa ${maxLength} từ
- ${emojiInstruction}
- ${hashtagInstruction}
- Nếu có hình ảnh đi kèm, hãy gợi ý caption cho ảnh
- Viết bằng tiếng ${language}
- Kết thúc bằng câu kêu gọi hành động nhẹ nhàng (VD: "Xem thêm", " Chia sẻ nếu thấy hay", "Để lại bình luận")

ĐỊNH DẠNG TRẢ VỀ (JSON):
{
  "post_content": "... nội dung bài đăng ...",
  "image_caption": "... caption cho ảnh nếu có ...",
  "hashtags": ["#tag1", "#tag2", "#tag3"]
}`;
  }

  async paraphraseContent(content, options = {}) {
    const {
      model = 'gemini-2.5-flash',
      style = 'social',
      language = 'vietnamese'
    } = options;

    try {
      const genModel = this.genAI.getGenerativeModel({ model });
      
      let styleInstruction = '';
      switch (style) {
        case 'formal':
          styleInstruction = 'Viết lại theo phong cách trang trọng, chuyên nghiệp.';
          break;
        case 'casual':
          styleInstruction = 'Viết lại theo phong cách thân mật, gần gũi, đời thường.';
          break;
        case 'viral':
          styleInstruction = 'Viết lại để tối ưu viral, có thể dùng các kỹ thuật tạo tương tác.';
          break;
        default:
          styleInstruction = 'Viết lại phù hợp với mạng xã hội, ngắn gọn, hấp dẫn.';
      }

      const prompt = `Hãy viết lại nội dung sau theo phong cách ${style} bằng tiếng ${language}:

${content}

${styleInstruction}
Độ dài: 100-300 từ.
Thêm hashtag phù hợp.
Giữ nguyên ý chính của nội dung gốc.`;

      const result = await genModel.generateContent(prompt);
      const response = await result.response;

      return {
        success: true,
        content: response.text(),
        model: model
      };
    } catch (error) {
      console.error('Paraphrase Error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async generateMultipleVersions(article, count = 3) {
    const versions = [];
    const tones = ['professional', 'casual', 'news'];
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];

    for (let i = 0; i < Math.min(count, tones.length); i++) {
      const result = await this.generateContent(article, {
        model: models[i % models.length],
        tone: tones[i],
        addHashtags: true,
        addEmoji: i % 2 === 0
      });
      
      if (result.success) {
        versions.push({
          content: result.content,
          tone: tones[i],
          model: result.model
        });
      }
    }

    return versions;
  }

  getAvailableModels() {
    return Object.values(this.models);
  }
}

module.exports = new GeminiService();
