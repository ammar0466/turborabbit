const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * Duplicate Checker Utility - Prevents reposting of same content
 */
class DuplicateChecker {
  constructor(database, options = {}) {
    this.db = database;
    this.windowDays = options.windowDays || 7;
    this.hashCache = new Map();
    this.similarityThreshold = options.similarityThreshold || 0.8;
  }

  /**
   * Check if video is duplicate by TikTok ID
   */
  async isDuplicateById(tiktokId) {
    try {
      const cutoffDate = new Date(Date.now() - this.windowDays * 24 * 60 * 60 * 1000).toISOString();
      
      const existing = await this.db.get(
        'SELECT id FROM post_history WHERE tiktok_id = ? AND status = "posted" AND posted_at > ?',
        [tiktokId, cutoffDate]
      );

      return !!existing;
    } catch (error) {
      console.error('Error checking duplicate by ID:', error.message);
      return false;
    }
  }

  /**
   * Check if video is duplicate by content hash
   */
  async isDuplicateByHash(videoPath) {
    try {
      if (!fs.existsSync(videoPath)) {
        return false;
      }

      const hash = await this.calculateVideoHash(videoPath);
      
      // Check if we've seen this hash recently
      const cutoffDate = new Date(Date.now() - this.windowDays * 24 * 60 * 60 * 1000).toISOString();
      
      const existing = await this.db.get(
        'SELECT id FROM videos WHERE content_hash = ? AND created_at > ?',
        [hash, cutoffDate]
      );

      return !!existing;
    } catch (error) {
      console.error('Error checking duplicate by hash:', error.message);
      return false;
    }
  }

  /**
   * Calculate video content hash
   */
  async calculateVideoHash(videoPath) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(videoPath);

      stream.on('data', (data) => {
        hash.update(data);
      });

      stream.on('end', () => {
        const fileHash = hash.digest('hex');
        this.hashCache.set(videoPath, fileHash);
        resolve(fileHash);
      });

      stream.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * Check for similar videos by title/description
   */
  async findSimilarVideos(video, options = {}) {
    const { limit = 10 } = options;
    
    try {
      const cutoffDate = new Date(Date.now() - this.windowDays * 24 * 60 * 60 * 1000).toISOString();
      
      // Get recent videos for comparison
      const recentVideos = await this.db.all(
        'SELECT * FROM videos WHERE created_at > ? ORDER BY created_at DESC LIMIT ?',
        [cutoffDate, limit * 2] // Get more to filter
      );

      const similarVideos = [];

      for (const recentVideo of recentVideos) {
        if (recentVideo.tiktok_id === video.tiktokId) {
          continue; // Skip same video
        }

        const similarity = this.calculateTextSimilarity(
          video.title + ' ' + (video.description || ''),
          recentVideo.title + ' ' + (recentVideo.description || '')
        );

        if (similarity >= this.similarityThreshold) {
          similarVideos.push({
            video: recentVideo,
            similarity: similarity,
            reason: 'text_similarity'
          });
        }

        // Check author similarity
        if (video.author === recentVideo.author) {
          similarVideos.push({
            video: recentVideo,
            similarity: 1.0,
            reason: 'same_author'
          });
        }
      }

      return similarVideos.slice(0, limit);

    } catch (error) {
      console.error('Error finding similar videos:', error.message);
      return [];
    }
  }

  /**
   * Calculate text similarity using simple algorithm
   */
  calculateTextSimilarity(text1, text2) {
    if (!text1 || !text2) return 0;

    // Normalize texts
    const normalize = (text) => text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2);

    const words1 = new Set(normalize(text1));
    const words2 = new Set(normalize(text2));

    if (words1.size === 0 || words2.size === 0) return 0;

    // Calculate Jaccard similarity
    const intersection = new Set([...words1].filter(word => words2.has(word)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  /**
   * Check if video should be skipped based on various criteria
   */
  async shouldSkipVideo(video, options = {}) {
    const {
      checkId = true,
      checkHash = false,
      checkSimilarity = true,
      checkAuthor = true,
      maxSimilarity = this.similarityThreshold
    } = options;

    const reasons = [];

    try {
      // Check by TikTok ID
      if (checkId && await this.isDuplicateById(video.tiktokId)) {
        reasons.push('duplicate_id');
      }

      // Check by content hash (if video is downloaded)
      if (checkHash && video.localPath && await this.isDuplicateByHash(video.localPath)) {
        reasons.push('duplicate_hash');
      }

      // Check for similar content
      if (checkSimilarity) {
        const similarVideos = await this.findSimilarVideos(video, { limit: 5 });
        const highSimilarity = similarVideos.filter(s => s.similarity >= maxSimilarity);
        
        if (highSimilarity.length > 0) {
          reasons.push('similar_content');
        }
      }

      // Check author frequency (avoid spamming same author)
      if (checkAuthor) {
        const authorCount = await this.getRecentAuthorCount(video.author);
        if (authorCount >= 3) { // Max 3 videos per author in window
          reasons.push('author_frequency');
        }
      }

      return {
        shouldSkip: reasons.length > 0,
        reasons: reasons,
        confidence: reasons.length / 4 // Simple confidence score
      };

    } catch (error) {
      console.error('Error checking if video should be skipped:', error.message);
      return {
        shouldSkip: false,
        reasons: ['check_error'],
        confidence: 0
      };
    }
  }

  /**
   * Get count of recent videos from same author
   */
  async getRecentAuthorCount(author) {
    try {
      const cutoffDate = new Date(Date.now() - this.windowDays * 24 * 60 * 60 * 1000).toISOString();
      
      const result = await this.db.get(
        'SELECT COUNT(*) as count FROM videos WHERE author = ? AND created_at > ?',
        [author, cutoffDate]
      );

      return result ? result.count : 0;
    } catch (error) {
      console.error('Error getting author count:', error.message);
      return 0;
    }
  }

  /**
   * Mark video as processed to avoid future duplicates
   */
  async markAsProcessed(video, hash = null) {
    try {
      if (!hash && video.localPath) {
        hash = await this.calculateVideoHash(video.localPath);
      }

      if (hash) {
        await this.db.run(
          'UPDATE videos SET content_hash = ? WHERE id = ?',
          [hash, video.id]
        );
      }

      console.log(`Video marked as processed: ${video.tiktokId}`);
    } catch (error) {
      console.error('Error marking video as processed:', error.message);
    }
  }

  /**
   * Get duplicate statistics
   */
  async getStats() {
    try {
      const cutoffDate = new Date(Date.now() - this.windowDays * 24 * 60 * 60 * 1000).toISOString();
      
      const totalVideos = await this.db.get('SELECT COUNT(*) as count FROM videos WHERE created_at > ?', [cutoffDate]);
      const uniqueAuthors = await this.db.get('SELECT COUNT(DISTINCT author) as count FROM videos WHERE created_at > ?', [cutoffDate]);
      const duplicateIds = await this.db.get('SELECT COUNT(*) as count FROM videos WHERE tiktok_id IN (SELECT tiktok_id FROM videos GROUP BY tiktok_id HAVING COUNT(*) > 1) AND created_at > ?', [cutoffDate]);

      return {
        windowDays: this.windowDays,
        totalVideos: totalVideos.count,
        uniqueAuthors: uniqueAuthors.count,
        duplicateIds: duplicateIds.count,
        cacheSize: this.hashCache.size,
        similarityThreshold: this.similarityThreshold
      };
    } catch (error) {
      console.error('Error getting duplicate checker stats:', error.message);
      return null;
    }
  }

  /**
   * Clean up old cache entries
   */
  cleanupCache() {
    const maxCacheSize = 1000;
    
    if (this.hashCache.size > maxCacheSize) {
      const entries = Array.from(this.hashCache.entries());
      const toKeep = entries.slice(-maxCacheSize / 2); // Keep newest half
      
      this.hashCache.clear();
      toKeep.forEach(([key, value]) => {
        this.hashCache.set(key, value);
      });
      
      console.log(`Cache cleaned up: ${this.hashCache.size} entries remaining`);
    }
  }

  /**
   * Batch check multiple videos for duplicates
   */
  async batchCheckDuplicates(videos, options = {}) {
    const results = [];
    
    for (const video of videos) {
      const result = await this.shouldSkipVideo(video, options);
      results.push({
        video: video,
        ...result
      });
    }

    const duplicateCount = results.filter(r => r.shouldSkip).length;
    const uniqueCount = results.filter(r => !r.shouldSkip).length;

    console.log(`Batch duplicate check: ${duplicateCount} duplicates, ${uniqueCount} unique out of ${videos.length} videos`);

    return {
      results: results,
      summary: {
        total: videos.length,
        duplicates: duplicateCount,
        unique: uniqueCount,
        duplicateRate: (duplicateCount / videos.length) * 100
      }
    };
  }
}

module.exports = DuplicateChecker;