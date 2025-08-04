const fs = require('fs');
const path = require('path');

/**
 * WhatsApp Service - Handles WhatsApp Status sharing integration
 * Uses native Android intents for safe sharing without API violations
 */
class WhatsAppService {
  constructor() {
    this.shareIntentPackage = 'com.whatsapp';
    this.statusIntentAction = 'android.intent.action.SEND';
    this.maxStatusDuration = 30; // seconds
    this.maxFileSize = 16 * 1024 * 1024; // 16MB
    this.supportedFormats = ['.mp4', '.mov', '.avi'];
  }

  /**
   * Check if WhatsApp is installed on the device
   */
  async isWhatsAppInstalled() {
    try {
      // This would be implemented with React Native's native modules
      // For now, we'll simulate the check
      console.log('Checking if WhatsApp is installed...');
      
      // In a real React Native app, this would use:
      // const { NativeModules } = require('react-native');
      // return await NativeModules.WhatsAppChecker.isInstalled();
      
      return true; // Assume installed for demo
    } catch (error) {
      console.error('Error checking WhatsApp installation:', error);
      return false;
    }
  }

  /**
   * Prepare video for WhatsApp Status sharing
   */
  async prepareVideoForStatus(videoPath, options = {}) {
    const {
      addWatermark = false,
      watermarkText = 'TurboRabbit',
      addCaption = true,
      caption = ''
    } = options;

    try {
      // Validate file exists
      if (!fs.existsSync(videoPath)) {
        throw new Error(`Video file not found: ${videoPath}`);
      }

      // Check file size
      const stats = fs.statSync(videoPath);
      if (stats.size > this.maxFileSize) {
        throw new Error(`Video file too large: ${this.formatFileSize(stats.size)} > ${this.formatFileSize(this.maxFileSize)}`);
      }

      // Check file format
      const ext = path.extname(videoPath).toLowerCase();
      if (!this.supportedFormats.includes(ext)) {
        throw new Error(`Unsupported video format: ${ext}`);
      }

      console.log(`Video prepared for WhatsApp Status: ${path.basename(videoPath)}`);
      
      return {
        success: true,
        videoPath,
        fileSize: stats.size,
        formattedSize: this.formatFileSize(stats.size),
        caption: caption || this.generateDefaultCaption()
      };

    } catch (error) {
      console.error('Error preparing video for status:', error.message);
      return {
        success: false,
        error: error.message,
        videoPath: null
      };
    }
  }

  /**
   * Share video to WhatsApp Status using Android Intent
   */
  async shareToStatus(videoPath, options = {}) {
    const {
      caption = '',
      openWhatsApp = true,
      waitForResult = false
    } = options;

    try {
      // Prepare video
      const preparation = await this.prepareVideoForStatus(videoPath, options);
      if (!preparation.success) {
        throw new Error(preparation.error);
      }

      console.log(`Sharing to WhatsApp Status: ${path.basename(videoPath)}`);

      // In a real React Native app, this would use native modules
      const shareResult = await this.invokeNativeShare(videoPath, caption, options);
      
      return {
        success: true,
        shared: true,
        videoPath,
        caption: caption || preparation.caption,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('Error sharing to WhatsApp Status:', error.message);
      return {
        success: false,
        shared: false,
        error: error.message,
        videoPath,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Invoke native Android share intent (mock implementation)
   */
  async invokeNativeShare(videoPath, caption, options) {
    // This is a mock implementation
    // In a real React Native app, this would be implemented as:
    
    /*
    const { NativeModules } = require('react-native');
    const { WhatsAppShare } = NativeModules;
    
    return await WhatsAppShare.shareToStatus({
      videoPath: videoPath,
      caption: caption,
      packageName: this.shareIntentPackage,
      action: this.statusIntentAction
    });
    */

    console.log('Mock: Invoking native share intent');
    console.log(`Video: ${videoPath}`);
    console.log(`Caption: ${caption}`);
    
    // Simulate user interaction delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Simulate success (in real app, this would depend on user action)
    return { success: true, userCancelled: false };
  }

  /**
   * Share multiple video segments in sequence
   */
  async shareMultipleSegments(segments, options = {}) {
    const {
      delayBetweenShares = 3000, // 3 seconds between shares
      stopOnError = false,
      baseCaption = '',
      addPartNumbers = true
    } = options;

    const results = [];
    let successCount = 0;
    let failureCount = 0;

    console.log(`Sharing ${segments.length} video segments to WhatsApp Status`);

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const partNumber = i + 1;
      const totalParts = segments.length;

      try {
        // Generate caption for this segment
        let caption = baseCaption;
        if (addPartNumbers && totalParts > 1) {
          caption += ` (Part ${partNumber}/${totalParts})`;
        }

        console.log(`Sharing segment ${partNumber}/${totalParts}: ${path.basename(segment)}`);

        // Share this segment
        const result = await this.shareToStatus(segment, {
          ...options,
          caption
        });

        results.push({
          segmentIndex: i,
          segmentPath: segment,
          partNumber,
          totalParts,
          ...result
        });

        if (result.success) {
          successCount++;
          console.log(`✅ Segment ${partNumber} shared successfully`);
        } else {
          failureCount++;
          console.log(`❌ Segment ${partNumber} failed: ${result.error}`);
          
          if (stopOnError) {
            console.log('Stopping due to error (stopOnError = true)');
            break;
          }
        }

        // Wait between shares (except for the last one)
        if (i < segments.length - 1) {
          console.log(`Waiting ${delayBetweenShares}ms before next share...`);
          await new Promise(resolve => setTimeout(resolve, delayBetweenShares));
        }

      } catch (error) {
        console.error(`Error sharing segment ${partNumber}:`, error.message);
        
        results.push({
          segmentIndex: i,
          segmentPath: segment,
          partNumber,
          totalParts,
          success: false,
          error: error.message,
          timestamp: new Date().toISOString()
        });

        failureCount++;

        if (stopOnError) {
          break;
        }
      }
    }

    const summary = {
      totalSegments: segments.length,
      successCount,
      failureCount,
      successRate: (successCount / segments.length) * 100,
      results,
      completedAt: new Date().toISOString()
    };

    console.log(`Sharing completed: ${successCount}/${segments.length} segments successful`);
    return summary;
  }

  /**
   * Generate default caption for videos
   */
  generateDefaultCaption() {
    const captions = [
      '🔥 Trending on TikTok',
      '✨ Viral Content',
      '🎬 Must Watch',
      '💫 Amazing Video',
      '🌟 Check this out!',
      '🎯 Trending Now',
      '🚀 Viral Alert',
      '💥 Epic Content'
    ];

    return captions[Math.floor(Math.random() * captions.length)];
  }

  /**
   * Validate video for WhatsApp Status requirements
   */
  validateVideoForStatus(videoPath) {
    const errors = [];
    const warnings = [];

    try {
      // Check if file exists
      if (!fs.existsSync(videoPath)) {
        errors.push('Video file does not exist');
        return { isValid: false, errors, warnings };
      }

      // Check file size
      const stats = fs.statSync(videoPath);
      if (stats.size > this.maxFileSize) {
        errors.push(`File size too large: ${this.formatFileSize(stats.size)} > ${this.formatFileSize(this.maxFileSize)}`);
      }

      if (stats.size < 1024) { // Less than 1KB
        warnings.push('File size is very small, may not be a valid video');
      }

      // Check file extension
      const ext = path.extname(videoPath).toLowerCase();
      if (!this.supportedFormats.includes(ext)) {
        errors.push(`Unsupported format: ${ext}. Supported: ${this.supportedFormats.join(', ')}`);
      }

      // Additional checks could include:
      // - Video duration (would need ffprobe)
      // - Video resolution
      // - Codec compatibility

      const isValid = errors.length === 0;

      return {
        isValid,
        errors,
        warnings,
        fileSize: stats.size,
        formattedSize: this.formatFileSize(stats.size),
        format: ext
      };

    } catch (error) {
      return {
        isValid: false,
        errors: [`Validation error: ${error.message}`],
        warnings: []
      };
    }
  }

  /**
   * Get WhatsApp sharing statistics
   */
  getShareStats(results) {
    if (!Array.isArray(results)) {
      return null;
    }

    const total = results.length;
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    const cancelled = results.filter(r => r.userCancelled).length;

    return {
      total,
      successful,
      failed,
      cancelled,
      successRate: total > 0 ? (successful / total) * 100 : 0,
      failureRate: total > 0 ? (failed / total) * 100 : 0,
      cancellationRate: total > 0 ? (cancelled / total) * 100 : 0
    };
  }

  /**
   * Create sharing intent data for React Native
   */
  createShareIntentData(videoPath, caption = '') {
    return {
      title: 'Share to WhatsApp Status',
      message: caption,
      url: `file://${videoPath}`,
      type: 'video/mp4',
      social: 'whatsapp',
      whatsAppNumber: '', // Empty for status
      filename: path.basename(videoPath)
    };
  }

  /**
   * Handle sharing result from native module
   */
  handleShareResult(result) {
    if (result.success) {
      console.log('✅ Video shared successfully to WhatsApp Status');
      return {
        success: true,
        shared: true,
        userCancelled: false,
        timestamp: new Date().toISOString()
      };
    } else if (result.cancelled) {
      console.log('⏭️ User cancelled sharing');
      return {
        success: false,
        shared: false,
        userCancelled: true,
        timestamp: new Date().toISOString()
      };
    } else {
      console.log('❌ Sharing failed:', result.error);
      return {
        success: false,
        shared: false,
        userCancelled: false,
        error: result.error,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Utility: Format file size
   */
  formatFileSize(bytes) {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get service configuration
   */
  getConfig() {
    return {
      maxStatusDuration: this.maxStatusDuration,
      maxFileSize: this.maxFileSize,
      formattedMaxFileSize: this.formatFileSize(this.maxFileSize),
      supportedFormats: this.supportedFormats,
      shareIntentPackage: this.shareIntentPackage
    };
  }
}

module.exports = WhatsAppService;