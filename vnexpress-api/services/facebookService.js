const axios = require('axios');
require('dotenv').config();

class FacebookService {
  constructor() {
    this.accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
    this.pageId = process.env.FACEBOOK_PAGE_ID || 'me';
    this.baseUrl = 'https://graph.facebook.com/v18.0';
  }

  async postToPage(content, imageUrl = null) {
    try {
      let postData;

      if (imageUrl) {
        // Upload photo first, then create post with photo
        const photoResponse = await this.uploadPhoto(imageUrl, content);
        
        if (photoResponse.success) {
          postData = {
            message: content,
            attached_media: [`${photoResponse.media_id}`],
            published: true
          };
        } else {
          throw new Error(photoResponse.error);
        }
      } else {
        // Text-only post
        postData = {
          message: content,
          published: true
        };
      }

      const response = await axios.post(
        `${this.baseUrl}/${this.pageId}/feed`,
        postData,
        {
          params: { access_token: this.accessToken },
          headers: { 'Content-Type': 'application/json' }
        }
      );

      return {
        success: true,
        postId: response.data.id,
        postUrl: `https://www.facebook.com/${response.data.id}`
      };
    } catch (error) {
      console.error('Facebook API Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message,
        errorCode: error.response?.data?.error?.code
      };
    }
  }

  async uploadPhoto(imageUrl, caption = '') {
    try {
      const response = await axios.post(
        `${this.baseUrl}/${this.pageId}/photos`,
        {
          url: imageUrl,
          caption: caption,
          published: false
        },
        {
          params: { access_token: this.accessToken },
          headers: { 'Content-Type': 'application/json' }
        }
      );

      return {
        success: true,
        media_id: response.data.id,
        media_url: response.data.url
      };
    } catch (error) {
      console.error('Photo Upload Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  async postWithMultiplePhotos(imageUrls, content) {
    try {
      if (!imageUrls || imageUrls.length === 0) {
        return await this.postToPage(content);
      }

      if (imageUrls.length === 1) {
        return await this.postToPage(content, imageUrls[0]);
      }

      // For multiple photos, we need to use the Messages API
      // First upload all photos
      const uploadedPhotos = [];
      for (const url of imageUrls) {
        const result = await this.uploadPhoto(url);
        if (result.success) {
          uploadedPhotos.push({ media_fbid: result.media_id });
        }
      }

      if (uploadedPhotos.length === 0) {
        return await this.postToPage(content);
      }

      // Create carousel post
      const response = await axios.post(
        `${this.baseUrl}/${this.pageId}/feed`,
        {
          message: content,
          attached_media: uploadedPhotos.map(p => JSON.stringify(p)),
          published: true
        },
        {
          params: { access_token: this.accessToken },
          headers: { 'Content-Type': 'application/json' }
        }
      );

      return {
        success: true,
        postId: response.data.id,
        postUrl: `https://www.facebook.com/${response.data.id}`
      };
    } catch (error) {
      console.error('Multi-Photo Post Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  async getPageInfo() {
    try {
      const response = await axios.get(
        `${this.baseUrl}/${this.pageId}`,
        {
          params: {
            access_token: this.accessToken,
            fields: 'id,name,fan_count,followers_count,picture'
          }
        }
      );

      return {
        success: true,
        data: {
          id: response.data.id,
          name: response.data.name,
          fanCount: response.data.fan_count,
          followersCount: response.data.followers_count,
          picture: response.data.picture?.data?.url
        }
      };
    } catch (error) {
      console.error('Get Page Info Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  async getPostedPosts(limit = 25) {
    try {
      const response = await axios.get(
        `${this.baseUrl}/${this.pageId}/posts`,
        {
          params: {
            access_token: this.accessToken,
            fields: 'id,message,created_time,full_picture,permalink_url,type,status_type',
            limit: limit
          }
        }
      );

      return {
        success: true,
        posts: response.data.data
      };
    } catch (error) {
      console.error('Get Posts Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  async deletePost(postId) {
    try {
      await axios.delete(
        `${this.baseUrl}/${postId}`,
        {
          params: { access_token: this.accessToken }
        }
      );

      return { success: true };
    } catch (error) {
      console.error('Delete Post Error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message
      };
    }
  }

  async testConnection() {
    try {
      const pageInfo = await this.getPageInfo();
      if (pageInfo.success) {
        return {
          success: true,
          message: `Kết nối thành công! Page: ${pageInfo.data.name}`,
          pageInfo: pageInfo.data
        };
      } else {
        return {
          success: false,
          message: 'Không thể kết nối với Facebook API',
          error: pageInfo.error
        };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Lỗi kết nối Facebook',
        error: error.message
      };
    }
  }
}

module.exports = new FacebookService();
