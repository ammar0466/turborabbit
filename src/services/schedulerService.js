const cron = require('node-cron');
const Database = require('../utils/database');
const TikTokService = require('./tiktokService');
const VideoProcessor = require('./videoProcessor');
const WhatsAppService = require('./whatsappService');
const PostHistory = require('../models/PostHistory');

/**
 * Scheduler Service - Handles background tasks and automated workflows
 */
class SchedulerService {
  constructor(options = {}) {
    this.db = options.database || new Database();
    this.tiktokService = options.tiktokService || new TikTokService();
    this.videoProcessor = options.videoProcessor || new VideoProcessor();
    this.whatsappService = options.whatsappService || new WhatsAppService();
    
    this.isRunning = false;
    this.scheduledTasks = new Map();
    this.config = {
      searchInterval: options.searchInterval || '0 */2 * * *', // Every 2 hours
      postInterval: options.postInterval || '*/30 * * * *',    // Every 30 minutes
      cleanupInterval: options.cleanupInterval || '0 2 * * *',  // Daily at 2 AM
      maxVideosPerSearch: options.maxVideosPerSearch || 10,
      maxPostsPerInterval: options.maxPostsPerInterval || 3,
      duplicateWindowDays: options.duplicateWindowDays || 7,
      retryFailedPosts: options.retryFailedPosts || true,
      maxRetries: options.maxRetries || 3
    };
  }

  /**
   * Start the scheduler
   */
  async start() {
    if (this.isRunning) {
      console.log('Scheduler is already running');
      return;
    }

    try {
      console.log('Starting TurboRabbit Scheduler...');
      
      // Initialize database
      await this.db.initialize();
      
      // Schedule tasks
      this.scheduleSearchTask();
      this.schedulePostTask();
      this.scheduleCleanupTask();
      
      this.isRunning = true;
      console.log('✅ Scheduler started successfully');
      
      // Log current configuration
      this.logConfiguration();
      
    } catch (error) {
      console.error('Failed to start scheduler:', error.message);
      throw error;
    }
  }

  /**
   * Stop the scheduler
   */
  stop() {
    if (!this.isRunning) {
      console.log('Scheduler is not running');
      return;
    }

    console.log('Stopping TurboRabbit Scheduler...');
    
    // Stop all scheduled tasks
    this.scheduledTasks.forEach((task, name) => {
      task.stop();
      console.log(`Stopped task: ${name}`);
    });
    
    this.scheduledTasks.clear();
    this.isRunning = false;
    
    console.log('✅ Scheduler stopped');
  }

  /**
   * Schedule video search task
   */
  scheduleSearchTask() {
    const task = cron.schedule(this.config.searchInterval, async () => {
      await this.executeSearchTask();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    this.scheduledTasks.set('search', task);
    task.start();
    
    console.log(`📅 Search task scheduled: ${this.config.searchInterval}`);
  }

  /**
   * Schedule posting task
   */
  schedulePostTask() {
    const task = cron.schedule(this.config.postInterval, async () => {
      await this.executePostTask();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    this.scheduledTasks.set('post', task);
    task.start();
    
    console.log(`📅 Post task scheduled: ${this.config.postInterval}`);
  }

  /**
   * Schedule cleanup task
   */
  scheduleCleanupTask() {
    const task = cron.schedule(this.config.cleanupInterval, async () => {
      await this.executeCleanupTask();
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    this.scheduledTasks.set('cleanup', task);
    task.start();
    
    console.log(`📅 Cleanup task scheduled: ${this.config.cleanupInterval}`);
  }

  /**
   * Execute search task - Find and download new videos
   */
  async executeSearchTask() {
    console.log('🔍 Executing search task...');
    
    try {
      // Get active keywords
      const keywords = await this.db.getActiveKeywords();
      if (keywords.length === 0) {
        console.log('No active keywords found, skipping search');
        return;
      }

      console.log(`Searching for videos with ${keywords.length} keywords`);
      
      // Get recent posts for duplicate checking
      const recentPosts = await this.db.getRecentPosts(this.config.duplicateWindowDays);
      const recentTikTokIds = new Set(recentPosts.map(post => post.tiktok_id));

      let totalNewVideos = 0;

      // Search for each keyword
      for (const keywordRow of keywords) {
        try {
          const keyword = keywordRow.keyword;
          console.log(`Searching for keyword: ${keyword}`);
          
          const videos = await this.tiktokService.searchByKeyword(keyword, {
            count: this.config.maxVideosPerSearch
          });

          // Filter out duplicates
          const newVideos = videos.filter(video => !recentTikTokIds.has(video.tiktokId));
          
          console.log(`Found ${newVideos.length} new videos for keyword: ${keyword}`);

          // Save new videos to database
          for (const video of newVideos) {
            try {
              await this.db.insertVideo(video);
              totalNewVideos++;
              
              // Process video in background
              this.processVideoAsync(video);
              
            } catch (error) {
              if (error.message.includes('UNIQUE constraint failed')) {
                console.log(`Video already exists: ${video.tiktokId}`);
              } else {
                console.error(`Error saving video ${video.tiktokId}:`, error.message);
              }
            }
          }

          // Update keyword search count
          await this.db.run(
            'UPDATE keywords SET search_count = search_count + 1, last_search = ? WHERE keyword = ?',
            [new Date().toISOString(), keyword]
          );

        } catch (error) {
          console.error(`Error searching for keyword "${keywordRow.keyword}":`, error.message);
          continue;
        }
      }

      console.log(`✅ Search task completed: ${totalNewVideos} new videos found`);

    } catch (error) {
      console.error('Search task failed:', error.message);
    }
  }

  /**
   * Execute post task - Post processed videos to WhatsApp
   */
  async executePostTask() {
    console.log('📤 Executing post task...');
    
    try {
      // Get pending posts ready for posting
      const pendingPosts = await this.db.getPendingPosts();
      
      if (pendingPosts.length === 0) {
        console.log('No pending posts found');
        return;
      }

      console.log(`Found ${pendingPosts.length} pending posts`);
      
      // Limit posts per interval
      const postsToProcess = pendingPosts.slice(0, this.config.maxPostsPerInterval);
      let successCount = 0;
      let failureCount = 0;

      for (const postRow of postsToProcess) {
        try {
          const postHistory = PostHistory.fromDbFormat(postRow);
          
          // Get the video details
          const videoRow = await this.db.get('SELECT * FROM videos WHERE id = ?', [postHistory.videoId]);
          if (!videoRow) {
            console.error(`Video not found for post: ${postHistory.id}`);
            continue;
          }

          // Get the segment path
          const segments = JSON.parse(videoRow.segments || '[]');
          if (segments.length === 0) {
            console.error(`No segments found for video: ${videoRow.id}`);
            continue;
          }

          const segmentPath = segments[postHistory.segmentIndex];
          if (!segmentPath) {
            console.error(`Segment not found: index ${postHistory.segmentIndex}`);
            continue;
          }

          console.log(`Posting segment ${postHistory.segmentIndex + 1}/${postHistory.totalSegments} of video: ${videoRow.title}`);

          // Share to WhatsApp Status
          const shareResult = await this.whatsappService.shareToStatus(segmentPath, {
            caption: `${videoRow.title} ${postHistory.keywords.join(' ')}`
          });

          if (shareResult.success) {
            postHistory.markAsPosted();
            successCount++;
            console.log(`✅ Posted successfully: ${videoRow.title} (${postHistory.segmentIndex + 1}/${postHistory.totalSegments})`);
          } else {
            postHistory.markAsFailed(shareResult.error);
            failureCount++;
            console.log(`❌ Post failed: ${shareResult.error}`);
          }

          // Update post history in database
          await this.db.updatePostHistory(postHistory);

        } catch (error) {
          console.error(`Error processing post:`, error.message);
          failureCount++;
        }
      }

      console.log(`✅ Post task completed: ${successCount} successful, ${failureCount} failed`);

    } catch (error) {
      console.error('Post task failed:', error.message);
    }
  }

  /**
   * Execute cleanup task - Clean old files and data
   */
  async executeCleanupTask() {
    console.log('🧹 Executing cleanup task...');
    
    try {
      // Clean up old video files
      const cleanedFiles = await this.videoProcessor.cleanupOldFiles();
      
      // Clean up old database records (optional)
      const cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
      
      const deletedVideos = await this.db.run(
        'DELETE FROM videos WHERE status = "failed" AND created_at < ?',
        [cutoffDate]
      );

      const deletedPosts = await this.db.run(
        'DELETE FROM post_history WHERE status IN ("failed", "skipped") AND created_at < ?',
        [cutoffDate]
      );

      console.log(`✅ Cleanup completed: ${cleanedFiles} files, ${deletedVideos.changes} videos, ${deletedPosts.changes} posts removed`);

    } catch (error) {
      console.error('Cleanup task failed:', error.message);
    }
  }

  /**
   * Process video asynchronously
   */
  async processVideoAsync(video) {
    try {
      console.log(`Processing video: ${video.title}`);
      
      // Process the video (download and split)
      const result = await this.videoProcessor.processVideo(video);
      
      if (result.success) {
        // Create post history entries for each segment
        for (let i = 0; i < result.segmentCount; i++) {
          const postHistory = new PostHistory({
            videoId: video.id,
            tiktokId: video.tiktokId,
            segmentIndex: i,
            totalSegments: result.segmentCount,
            keywords: video.keywords,
            scheduledFor: this.calculateNextPostTime()
          });

          await this.db.insertPostHistory(postHistory);
        }

        console.log(`✅ Video processed: ${video.title} (${result.segmentCount} segments)`);
      } else {
        console.error(`❌ Video processing failed: ${result.error}`);
      }

    } catch (error) {
      console.error(`Error processing video ${video.title}:`, error.message);
    }
  }

  /**
   * Calculate next post time with spacing
   */
  calculateNextPostTime() {
    // Space posts 15-30 minutes apart
    const minDelay = 15 * 60 * 1000; // 15 minutes
    const maxDelay = 30 * 60 * 1000; // 30 minutes
    const delay = Math.random() * (maxDelay - minDelay) + minDelay;
    
    return new Date(Date.now() + delay).toISOString();
  }

  /**
   * Add keyword for monitoring
   */
  async addKeyword(keyword) {
    try {
      await this.db.upsertKeyword(keyword);
      console.log(`✅ Keyword added: ${keyword}`);
      return true;
    } catch (error) {
      console.error(`Error adding keyword "${keyword}":`, error.message);
      return false;
    }
  }

  /**
   * Remove keyword from monitoring
   */
  async removeKeyword(keyword) {
    try {
      await this.db.run('UPDATE keywords SET active = 0 WHERE keyword = ?', [keyword]);
      console.log(`✅ Keyword deactivated: ${keyword}`);
      return true;
    } catch (error) {
      console.error(`Error removing keyword "${keyword}":`, error.message);
      return false;
    }
  }

  /**
   * Get scheduler status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      activeTasks: Array.from(this.scheduledTasks.keys()),
      config: this.config,
      nextRuns: this.getNextRunTimes()
    };
  }

  /**
   * Get next run times for scheduled tasks
   */
  getNextRunTimes() {
    const nextRuns = {};
    
    this.scheduledTasks.forEach((task, name) => {
      try {
        // This would require additional cron parsing logic
        // For now, we'll provide estimated times
        nextRuns[name] = 'Next run time calculation not implemented';
      } catch (error) {
        nextRuns[name] = 'Unable to calculate';
      }
    });

    return nextRuns;
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    
    // Save to database
    Object.entries(newConfig).forEach(async ([key, value]) => {
      await this.db.setSetting(`scheduler.${key}`, JSON.stringify(value));
    });

    console.log('✅ Scheduler configuration updated');
  }

  /**
   * Load configuration from database
   */
  async loadConfig() {
    try {
      const configKeys = Object.keys(this.config);
      
      for (const key of configKeys) {
        const value = await this.db.getSetting(`scheduler.${key}`);
        if (value) {
          this.config[key] = JSON.parse(value);
        }
      }

      console.log('✅ Configuration loaded from database');
    } catch (error) {
      console.error('Error loading configuration:', error.message);
    }
  }

  /**
   * Get scheduler statistics
   */
  async getStats() {
    try {
      const dbStats = await this.db.getStats();
      
      return {
        ...dbStats,
        isRunning: this.isRunning,
        activeTasks: this.scheduledTasks.size,
        config: this.config
      };
    } catch (error) {
      console.error('Error getting scheduler stats:', error.message);
      return null;
    }
  }

  /**
   * Log current configuration
   */
  logConfiguration() {
    console.log('📋 Scheduler Configuration:');
    console.log(`  Search Interval: ${this.config.searchInterval}`);
    console.log(`  Post Interval: ${this.config.postInterval}`);
    console.log(`  Cleanup Interval: ${this.config.cleanupInterval}`);
    console.log(`  Max Videos per Search: ${this.config.maxVideosPerSearch}`);
    console.log(`  Max Posts per Interval: ${this.config.maxPostsPerInterval}`);
    console.log(`  Duplicate Window: ${this.config.duplicateWindowDays} days`);
  }

  /**
   * Manual trigger for tasks (for testing)
   */
  async triggerTask(taskName) {
    console.log(`🔧 Manually triggering task: ${taskName}`);
    
    switch (taskName) {
      case 'search':
        await this.executeSearchTask();
        break;
      case 'post':
        await this.executePostTask();
        break;
      case 'cleanup':
        await this.executeCleanupTask();
        break;
      default:
        console.error(`Unknown task: ${taskName}`);
        return false;
    }
    
    return true;
  }
}

module.exports = SchedulerService;