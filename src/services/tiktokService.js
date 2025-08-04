const axios = require('axios');
const cheerio = require('cheerio');
const TikTokScraper = require('tiktok-scraper');
const Video = require('../models/Video');

/**
 * TikTok Service - Handles searching and extracting TikTok videos
 * Uses multiple methods to ensure reliability
 */
class TikTokService {
  constructor() {
    this.userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    ];
    
    this.rateLimitDelay = 2000; // 2 seconds between requests
    this.lastRequestTime = 0;
    this.maxRetries = 3;
  }

  /**
   * Get random user agent
   */
  getRandomUserAgent() {
    return this.userAgents[Math.floor(Math.random() * this.userAgents.length)];
  }

  /**
   * Rate limiting helper
   */
  async waitForRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const waitTime = this.rateLimitDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Search TikTok videos by keyword using tiktok-scraper
   */
  async searchByKeyword(keyword, options = {}) {
    const {
      count = 20,
      minDuration = 5, // minimum 5 seconds
      maxDuration = 180, // maximum 3 minutes
      excludeAuthors = []
    } = options;

    try {
      await this.waitForRateLimit();
      
      console.log(`Searching TikTok for keyword: ${keyword}`);
      
      // Use tiktok-scraper to search for videos
      const searchResults = await TikTokScraper.hashtag(keyword, {
        number: count,
        sessionList: []
      });

      const videos = [];
      
      for (const item of searchResults.collector) {
        try {
          // Skip if author is in exclude list
          if (excludeAuthors.includes(item.authorMeta.name)) {
            continue;
          }

          // Skip if duration is outside our range
          if (item.videoMeta.duration < minDuration || item.videoMeta.duration > maxDuration) {
            continue;
          }

          const video = new Video({
            tiktokId: item.id,
            title: item.text || `Video by ${item.authorMeta.name}`,
            description: item.text,
            author: item.authorMeta.name,
            duration: item.videoMeta.duration,
            url: `https://www.tiktok.com/@${item.authorMeta.name}/video/${item.id}`,
            downloadUrl: item.videoUrl,
            thumbnailUrl: item.covers.default,
            keywords: [keyword]
          });

          if (video.isValid()) {
            videos.push(video);
          }
        } catch (error) {
          console.warn(`Error processing video item:`, error.message);
          continue;
        }
      }

      console.log(`Found ${videos.length} valid videos for keyword: ${keyword}`);
      return videos;

    } catch (error) {
      console.error(`Error searching TikTok for keyword "${keyword}":`, error.message);
      
      // Fallback to alternative search method
      return await this.searchByKeywordFallback(keyword, options);
    }
  }

  /**
   * Fallback search method using web scraping
   */
  async searchByKeywordFallback(keyword, options = {}) {
    const { count = 20 } = options;
    
    try {
      await this.waitForRateLimit();
      
      console.log(`Using fallback search for keyword: ${keyword}`);
      
      // This is a simplified fallback - in production, you'd implement
      // more sophisticated web scraping or use alternative APIs
      const searchUrl = `https://www.tiktok.com/tag/${encodeURIComponent(keyword)}`;
      
      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': this.getRandomUserAgent(),
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate',
          'Connection': 'keep-alive',
        },
        timeout: 10000
      });

      // Parse the HTML to extract video information
      const $ = cheerio.load(response.data);
      const videos = [];

      // This is a simplified parser - actual implementation would be more complex
      // and would need to handle TikTok's dynamic content loading
      
      console.log(`Fallback search completed for keyword: ${keyword}`);
      return videos;

    } catch (error) {
      console.error(`Fallback search failed for keyword "${keyword}":`, error.message);
      return [];
    }
  }

  /**
   * Get video details from TikTok URL
   */
  async getVideoDetails(url) {
    try {
      await this.waitForRateLimit();
      
      console.log(`Getting video details for URL: ${url}`);
      
      const videoData = await TikTokScraper.getVideoMeta(url);
      
      const video = new Video({
        tiktokId: videoData.collector[0].id,
        title: videoData.collector[0].text || 'TikTok Video',
        description: videoData.collector[0].text,
        author: videoData.collector[0].authorMeta.name,
        duration: videoData.collector[0].videoMeta.duration,
        url: url,
        downloadUrl: videoData.collector[0].videoUrl,
        thumbnailUrl: videoData.collector[0].covers.default,
        keywords: []
      });

      return video;

    } catch (error) {
      console.error(`Error getting video details for URL "${url}":`, error.message);
      throw error;
    }
  }

  /**
   * Extract TikTok video ID from URL
   */
  extractVideoId(url) {
    const patterns = [
      /tiktok\.com\/@[\w.-]+\/video\/(\d+)/,
      /tiktok\.com\/v\/(\d+)/,
      /vm\.tiktok\.com\/(\w+)/
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return match[1];
      }
    }

    return null;
  }

  /**
   * Validate TikTok URL
   */
  isValidTikTokUrl(url) {
    const tiktokDomains = [
      'tiktok.com',
      'www.tiktok.com',
      'vm.tiktok.com',
      'm.tiktok.com'
    ];

    try {
      const urlObj = new URL(url);
      return tiktokDomains.some(domain => urlObj.hostname.includes(domain));
    } catch {
      return false;
    }
  }

  /**
   * Search multiple keywords and combine results
   */
  async searchMultipleKeywords(keywords, options = {}) {
    const { maxPerKeyword = 10 } = options;
    const allVideos = [];
    const seenIds = new Set();

    for (const keyword of keywords) {
      try {
        const videos = await this.searchByKeyword(keyword, {
          ...options,
          count: maxPerKeyword
        });

        // Filter out duplicates
        const uniqueVideos = videos.filter(video => {
          if (seenIds.has(video.tiktokId)) {
            return false;
          }
          seenIds.add(video.tiktokId);
          return true;
        });

        allVideos.push(...uniqueVideos);
        
        // Add delay between keyword searches
        if (keywords.indexOf(keyword) < keywords.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

      } catch (error) {
        console.error(`Error searching for keyword "${keyword}":`, error.message);
        continue;
      }
    }

    console.log(`Found ${allVideos.length} unique videos across ${keywords.length} keywords`);
    return allVideos;
  }

  /**
   * Get trending hashtags (for keyword suggestions)
   */
  async getTrendingHashtags(limit = 20) {
    try {
      await this.waitForRateLimit();
      
      console.log('Fetching trending hashtags...');
      
      // This would typically use TikTok's trending API or scrape trending page
      // For now, return some popular hashtags as examples
      const popularHashtags = [
        'fyp', 'foryou', 'viral', 'trending', 'funny', 'comedy', 'dance',
        'music', 'food', 'travel', 'fashion', 'beauty', 'fitness', 'pets',
        'diy', 'art', 'nature', 'motivation', 'life', 'love'
      ];

      return popularHashtags.slice(0, limit);

    } catch (error) {
      console.error('Error fetching trending hashtags:', error.message);
      return [];
    }
  }

  /**
   * Check if video is still available
   */
  async isVideoAvailable(url) {
    try {
      await this.waitForRateLimit();
      
      const response = await axios.head(url, {
        headers: {
          'User-Agent': this.getRandomUserAgent()
        },
        timeout: 5000
      });

      return response.status === 200;

    } catch (error) {
      console.warn(`Video availability check failed for ${url}:`, error.message);
      return false;
    }
  }

  /**
   * Get video download URL with retry logic
   */
  async getDownloadUrl(video, retryCount = 0) {
    try {
      if (video.downloadUrl) {
        // Verify the download URL is still valid
        const isValid = await this.isVideoAvailable(video.downloadUrl);
        if (isValid) {
          return video.downloadUrl;
        }
      }

      // If no download URL or invalid, try to get fresh one
      const freshVideo = await this.getVideoDetails(video.url);
      return freshVideo.downloadUrl;

    } catch (error) {
      if (retryCount < this.maxRetries) {
        console.log(`Retrying download URL fetch (${retryCount + 1}/${this.maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
        return await this.getDownloadUrl(video, retryCount + 1);
      }
      
      throw new Error(`Failed to get download URL after ${this.maxRetries} retries: ${error.message}`);
    }
  }
}

module.exports = TikTokService;