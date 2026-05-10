#!/usr/bin/env python3
"""
Script generate content using Groq API (OpenAI-compatible)
Miễn phí, nhanh, không giới hạn quota
"""

import sys
import json
import urllib.request
import urllib.error
import os

# Load environment variables from .env file
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # If dotenv not installed, rely on system environment variables

# Groq API Key
GROQ_API_KEY = os.environ.get('GROQ_API_KEY', '')
if not GROQ_API_KEY:
    raise ValueError('GROQ_API_KEY environment variable is not set')
GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'

# Available models (free tier của Groq)
MODELS = {
    'llama-3.1-8b-instant': {
        'name': 'llama-3.1-8b-instant',
        'description': 'Nhanh nhất, miễn phí - Khuyến nghị'
    },
    'llama-3.3-70b-versatile': {
        'name': 'llama-3.3-70b-versatile',
        'description': 'Mạnh hơn, chất lượng cao hơn'
    },
    'mixtral-8x7b-32768': {
        'name': 'mixtral-8x7b-32768',
        'description': 'Cân bằng giữa tốc độ và chất lượng'
    }
}

def generate_content(article, options):
    """Generate Facebook post content using Groq API"""
    
    model_name = options.get('model', 'llama-3.1-8b-instant')
    tone = options.get('tone', 'professional')
    max_length = options.get('maxLength', 500)
    add_hashtags = options.get('addHashtags', True)
    add_emoji = options.get('addEmoji', False)
    language = options.get('language', 'vietnamese')
    
    # Tone instructions
    tone_instructions = {
        'casual': 'Giọng văn thân mật, gần gũi, đời thường. Có thể dùng slang.',
        'news': 'Giọng văn trang trọng, khách quan, như bản tin chính thống.',
        'sensational': 'Giọng văn hấp dẫn, kích thích sự tò mò, gây ấn tượng.',
        'professional': 'Giọng văn chuyên nghiệp nhưng dễ đọc, phù hợp mạng xã hội.'
    }
    
    tone_instruction = tone_instructions.get(tone, tone_instructions['professional'])
    
    prompt = f"""Bạn là chuyên gia viết content cho Facebook.

Viết bài đăng Facebook dựa trên tin tức sau:

TIÊU ĐỀ: {article.get('title', '')}

NỘI DUNG: {article.get('content', article.get('description', ''))}

LINK: {article.get('article_url', '')}

YÊU CẦU:
- {tone_instruction}
- Tối đa {max_length} từ
- {'Thêm emoji phù hợp' if add_emoji else 'Không thêm emoji'}
- {'Thêm 3-5 hashtag ở cuối bài' if add_hashtags else 'Không hashtag'}
- Kết thúc bằng câu kêu gọi hành động nhẹ nhàng
- Viết bằng tiếng {language}

TRẢ LỜI BẰNG JSON:
{{
    "post_content": "... nội dung bài đăng ...",
    "image_caption": "... caption cho ảnh (nếu có) ...",
    "hashtags": ["#tag1", "#tag2", "#tag3"]
}}"""

    try:
        # Create request
        data = json.dumps({
            "model": model_name,
            "messages": [
                {
                    "role": "system",
                    "content": "Bạn là chuyên gia viết content Facebook. Luôn trả lời bằng JSON hợp lệ."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "temperature": 0.7,
            "max_tokens": 1000,
            "response_format": {"type": "json_object"}
        }).encode('utf-8')
        
        req = urllib.request.Request(
            GROQ_API_URL,
            data=data,
            headers={
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {GROQ_API_KEY}',
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
            },
            method='POST'
        )
        
        # Send request
        with urllib.request.urlopen(req, timeout=30) as response:
            result_data = json.loads(response.read().decode('utf-8'))
        
        # Parse response
        content = result_data['choices'][0]['message']['content']
        
        # Try to extract JSON
        if '{' in content and '}' in content:
            start = content.find('{')
            end = content.rfind('}') + 1
            json_str = content[start:end]
            result = json.loads(json_str)
        else:
            result = {
                "post_content": content,
                "image_caption": "",
                "hashtags": []
            }
        
        result['success'] = True
        result['model'] = model_name
        result['usage'] = result_data.get('usage', {})
        
        return result
        
    except urllib.error.HTTPError as e:
        error_body = e.read().decode('utf-8') if e.fp else str(e)
        return {
            "success": False,
            "error": f"HTTP {e.code}: {error_body}",
            "model": model_name
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "model": model_name
        }

if __name__ == '__main__':
    try:
        # Read input from stdin
        input_data = sys.stdin.read()
        
        if not input_data:
            print(json.dumps({"success": False, "error": "No input data"}))
            sys.exit(1)
        
        data = json.loads(input_data)
        
        article = {
            'title': data.get('title', ''),
            'content': data.get('content', ''),
            'description': data.get('description', ''),
            'article_url': data.get('article_url', ''),
            'image_url': data.get('image_url', '')
        }
        
        options = {
            'model': data.get('model', 'llama-3.1-8b-instant'),
            'tone': data.get('tone', 'professional'),
            'maxLength': data.get('maxLength', 500),
            'addHashtags': data.get('addHashtags', True),
            'addEmoji': data.get('addEmoji', False),
            'language': data.get('language', 'vietnamese')
        }
        
        result = generate_content(article, options)
        print(json.dumps(result, ensure_ascii=False))
        
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))
        sys.exit(1)
