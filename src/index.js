const Database = require('./utils/database');
const TikTokService = require('./services/tiktokService');
const VideoProcessor = require('./services/videoProcessor');
const WhatsAppService = require('./services/whatsappService');
const SchedulerService = require('./services/schedulerService');
const DuplicateChecker = require('./utils/duplicateChecker');
const FileManager = require('./utils/fileManager');

/**
 * TurboRabbit Main Application
 * Coordinates all services and provides the main application interface
 */
class TurboRabbitApp {
  constructor(options = {}) {
    console.log('🐰 Initializing TurboRabbit App...');
    
    // Initialize core utilities
    this.fileManager = new FileManager(options.fileManager);
    this.database = new Database(options.database?.dbPath);
    
    // Initialize services
    this.tiktokService = new TikTokService();
    this.videoProcessor = new VideoProcessor({
      downloadDir: this.fileManager.downloadDir,
      segmentDir: this.fileManager.segmentDir,
      ...options.videoProcessor
    });
    this.whatsappService = new WhatsAppService();
    
    // Initialize utilities
    this.duplicateChecker = new DuplicateChecker(this.database, options.duplicateChecker);
    
    // Initialize scheduler
    this.scheduler = new SchedulerService({
      database: this.database,
      tiktokService: this.tiktokService,
      videoProcessor: this.videoProcessor,
      whatsappService: this.whatsappService,
      ...options.scheduler
    });

    this.isInitialized = false;
    this.config = {
      autoStart: options.autoStart || false,
      defaultKeywords: options.defaultKeywords || ['viral', 'trending', 'funny'],
      ...options.config
    };
  }

  /**
   * Initialize the application
   */
  async initialize() {
    try {
      console.log('🔧 Initializing TurboRabbit components...');
      
      // Initialize database
      await this.database.initialize();
      console.log('✅ Database initialized');

      // Load scheduler configuration
      await this.scheduler.loadConfig();
      console.log('✅ Scheduler configuration loaded');

      // Add default keywords if none exist
      await this.addDefaultKeywords();

      this.isInitialized = true;
      console.log('✅ TurboRabbit App initialized successfully');

      // Auto-start scheduler if configured
      if (this.config.autoStart) {
        await this.start();
      }

      return true;

    } catch (error) {
      console.error('❌ Failed to initialize TurboRabbit App:', error.message);
      throw error;
    }
  }

  /**
   * Start the application
   */
  async start() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      console.log('🚀 Starting TurboRabbit App...');
      
      // Start the scheduler
      await this.scheduler.start();
      
      console.log('✅ TurboRabbit App started successfully');
      console.log('📱 Ready to process TikTok videos for WhatsApp Status!');
      
      // Display current status
      await this.displayStatus();

    } catch (error) {
      console.error('❌ Failed to start TurboRabbit App:', error.message);
      throw error;
    }
  }

  /**
   * Stop the application
   */
  async stop() {
    try {
      console.log('🛑 Stopping TurboRabbit App...');
      
      // Stop the scheduler
      this.scheduler.stop();
      
      // Close database connection
      this.database.close();
      
      console.log('✅ TurboRabbit App stopped');

    } catch (error) {
      console.error('❌ Error stopping TurboRabbit App:', error.message);
    }
  }

  /**
   * Add default keywords if none exist
   */
  async addDefaultKeywords() {
    try {
      const existingKeywords = await this.database.getActiveKeywords();
      
      if (existingKeywords.length === 0) {
        console.log('Adding default keywords...');
        
        for (const keyword of this.config.defaultKeywords) {
          await this.scheduler.addKeyword(keyword);
        }
        
        console.log(`✅ Added ${this.config.defaultKeywords.length} default keywords`);
      }
    } catch (error) {
      console.error('Error adding default keywords:', error.message);
    }
  }

  /**
   * Add keyword for monitoring
   */
  async addKeyword(keyword) {
    try {
      const success = await this.scheduler.addKeyword(keyword);
      if (success) {
        console.log(`✅ Keyword added: ${keyword}`);
        return true;
      } else {
        console.log(`❌ Failed to add keyword: ${keyword}`);
        return false;
      }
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
      const success = await this.scheduler.removeKeyword(keyword);
      if (success) {
        console.log(`✅ Keyword removed: ${keyword}`);
        return true;
      } else {
        console.log(`❌ Failed to remove keyword: ${keyword}`);
        return false;
      }
    } catch (error) {
      console.error(`Error removing keyword "${keyword}":`, error.message);
      return false;
    }
  }

  /**
   * Get list of active keywords
   */
  async getKeywords() {
    try {
      const keywords = await this.database.getActiveKeywords();
      return keywords.map(k => k.keyword);
    } catch (error) {
      console.error('Error getting keywords:', error.message);
      return [];
    }
  }

  /**
   * Manually search for videos with specific keyword
   */
  async searchVideos(keyword, options = {}) {
    try {
      console.log(`🔍 Searching for videos with keyword: ${keyword}`);
      
      const videos = await this.tiktokService.searchByKeyword(keyword, options);
      
      // Check for duplicates
      const duplicateCheck = await this.duplicateChecker.batchCheckDuplicates(videos);
      const uniqueVideos = duplicateCheck.results.filter(r => !r.shouldSkip).map(r => r.video);
      
      console.log(`Found ${videos.length} videos, ${uniqueVideos.length} unique`);
      
      return {
        total: videos.length,
        unique: uniqueVideos.length,
        duplicates: videos.length - uniqueVideos.length,
        videos: uniqueVideos
      };

    } catch (error) {
      console.error(`Error searching for videos with keyword "${keyword}":`, error.message);
      return { total: 0, unique: 0, duplicates: 0, videos: [] };
    }
  }

  /**
   * Process a specific video
   */
  async processVideo(video) {
    try {
      console.log(`🎬 Processing video: ${video.title}`);
      
      // Check for duplicates first
      const shouldSkip = await this.duplicateChecker.shouldSkipVideo(video);
      if (shouldSkip.shouldSkip) {
        console.log(`⏭️ Skipping video due to: ${shouldSkip.reasons.join(', ')}`);
        return { success: false, reason: 'duplicate', details: shouldSkip };
      }

      // Process the video
      const result = await this.videoProcessor.processVideo(video);
      
      if (result.success) {
        // Save to database
        const videoId = await this.database.insertVideo(video);
        video.id = videoId;

        // Create post history entries
        for (let i = 0; i < result.segmentCount; i++) {
          const PostHistory = require('./models/PostHistory');
          const postHistory = new PostHistory({
            videoId: video.id,
            tiktokId: video.tiktokId,
            segmentIndex: i,
            totalSegments: result.segmentCount,
            keywords: video.keywords
          });

          await this.database.insertPostHistory(postHistory);
        }

        console.log(`✅ Video processed successfully: ${result.segmentCount} segments created`);
      }

      return result;

    } catch (error) {
      console.error(`Error processing video:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Share video segments to WhatsApp Status
   */
  async shareToWhatsApp(video, options = {}) {
    try {
      console.log(`📤 Sharing video to WhatsApp: ${video.title}`);
      
      if (!video.segments || video.segments.length === 0) {
        throw new Error('Video has no segments to share');
      }

      const result = await this.whatsappService.shareMultipleSegments(video.segments, {
        baseCaption: video.title,
        ...options
      });

      // Update post history based on results
      for (const segmentResult of result.results) {
        // Find corresponding post history entry and update it
        // This would require more complex logic to match segments to post history
      }

      console.log(`✅ Sharing completed: ${result.successCount}/${result.totalSegments} segments shared`);
      return result;

    } catch (error) {
      console.error(`Error sharing video to WhatsApp:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get application status
   */
  async getStatus() {
    try {
      const schedulerStatus = this.scheduler.getStatus();
      const dbStats = await this.database.getStats();
      const fileStats = await this.fileManager.getStats();
      const duplicateStats = await this.duplicateChecker.getStats();

      return {
        isInitialized: this.isInitialized,
        scheduler: schedulerStatus,
        database: dbStats,
        files: fileStats,
        duplicates: duplicateStats,
        services: {
          tiktok: 'active',
          videoProcessor: 'active',
          whatsapp: 'active'
        }
      };

    } catch (error) {
      console.error('Error getting status:', error.message);
      return { error: error.message };
    }
  }

  /**
   * Display current status
   */
  async displayStatus() {
    try {
      const status = await this.getStatus();
      
      console.log('\n📊 TurboRabbit Status:');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      
      if (status.scheduler) {
        console.log(`🔄 Scheduler: ${status.scheduler.isRunning ? '✅ Running' : '❌ Stopped'}`);
        console.log(`📋 Active Tasks: ${status.scheduler.activeTasks.join(', ')}`);
      }
      
      if (status.database) {
        console.log(`📊 Database Stats:`);
        console.log(`   Videos: ${status.database.totalVideos} total, ${status.database.processedVideos} processed`);
        console.log(`   Posts: ${status.database.successfulPosts} successful, ${status.database.pendingPosts} pending`);
        console.log(`   Keywords: ${status.database.activeKeywords} active`);
      }
      
      if (status.files && status.files.storage) {
        console.log(`💾 Storage: ${status.files.storage.formattedTotalUsage} used (${status.files.storage.usagePercentage}%)`);
      }
      
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    } catch (error) {
      console.error('Error displaying status:', error.message);
    }
  }

  /**
   * Run cleanup tasks
   */
  async cleanup() {
    try {
      console.log('🧹 Running cleanup tasks...');
      
      // Clean up old files
      const downloadCleanup = await this.fileManager.cleanupOldFiles(this.fileManager.downloadDir);
      const segmentCleanup = await this.fileManager.cleanupOldFiles(this.fileManager.segmentDir);
      const tempCleanup = await this.fileManager.cleanupOldFiles(this.fileManager.tempDir);
      
      // Clean up duplicate checker cache
      this.duplicateChecker.cleanupCache();
      
      const totalDeleted = downloadCleanup.deletedCount + segmentCleanup.deletedCount + tempCleanup.deletedCount;
      const totalFreed = downloadCleanup.freedSpace + segmentCleanup.freedSpace + tempCleanup.freedSpace;
      
      console.log(`✅ Cleanup completed: ${totalDeleted} files deleted, ${this.fileManager.formatFileSize(totalFreed)} freed`);
      
      return {
        filesDeleted: totalDeleted,
        spaceFreed: totalFreed,
        formattedSpaceFreed: this.fileManager.formatFileSize(totalFreed)
      };

    } catch (error) {
      console.error('Error during cleanup:', error.message);
      return { filesDeleted: 0, spaceFreed: 0 };
    }
  }

  /**
   * Update application configuration
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    
    // Update scheduler config if provided
    if (newConfig.scheduler) {
      this.scheduler.updateConfig(newConfig.scheduler);
    }
    
    console.log('✅ Configuration updated');
  }

  /**
   * Get application configuration
   */
  getConfig() {
    return {
      app: this.config,
      scheduler: this.scheduler.config,
      whatsapp: this.whatsappService.getConfig(),
      fileManager: {
        maxStorageSize: this.fileManager.maxStorageSize,
        maxFileAge: this.fileManager.maxFileAge
      }
    };
  }
}

// Export the main class
module.exports = TurboRabbitApp;

// If this file is run directly, start the application
if (require.main === module) {
  const app = new TurboRabbitApp({
    autoStart: true,
    defaultKeywords: ['viral', 'trending', 'funny', 'dance', 'comedy']
  });

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n🛑 Received SIGINT, shutting down gracefully...');
    await app.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
    await app.stop();
    process.exit(0);
  });

  // Start the application
  app.initialize().catch(error => {
    console.error('❌ Failed to start TurboRabbit App:', error.message);
    process.exit(1);
  });
}