const ffmpeg = require('fluent-ffmpeg');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

/**
 * Video Processor Service - Handles video downloading, processing, and splitting
 */
class VideoProcessor {
  constructor(options = {}) {
    this.downloadDir = options.downloadDir || path.join(__dirname, '../../downloads');
    this.segmentDir = options.segmentDir || path.join(__dirname, '../../segments');
    this.maxSegmentDuration = options.maxSegmentDuration || 30; // WhatsApp Status limit
    this.maxFileSize = options.maxFileSize || 16 * 1024 * 1024; // 16MB limit for WhatsApp
    this.videoQuality = options.videoQuality || 'medium'; // low, medium, high
    
    // Ensure directories exist
    this.ensureDirectories();
  }

  /**
   * Ensure required directories exist
   */
  ensureDirectories() {
    const dirs = [this.downloadDir, this.segmentDir];
    
    dirs.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Created directory: ${dir}`);
      }
    });
  }

  /**
   * Download video from URL
   */
  async downloadVideo(video, options = {}) {
    const { 
      overwrite = false,
      timeout = 30000,
      maxRetries = 3 
    } = options;

    let retryCount = 0;
    
    while (retryCount < maxRetries) {
      try {
        console.log(`Downloading video: ${video.title} (Attempt ${retryCount + 1})`);
        
        // Generate filename
        const sanitizedTitle = this.sanitizeFilename(video.title);
        const filename = `${video.tiktokId}_${sanitizedTitle}.mp4`;
        const filePath = path.join(this.downloadDir, filename);

        // Check if file already exists
        if (fs.existsSync(filePath) && !overwrite) {
          console.log(`Video already exists: ${filename}`);
          video.localPath = filePath;
          video.updateStatus('downloaded');
          return filePath;
        }

        // Download the video
        const response = await axios({
          method: 'GET',
          url: video.downloadUrl,
          responseType: 'stream',
          timeout: timeout,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://www.tiktok.com/',
          }
        });

        // Create write stream
        const writer = fs.createWriteStream(filePath);
        response.data.pipe(writer);

        // Wait for download to complete
        await new Promise((resolve, reject) => {
          writer.on('finish', resolve);
          writer.on('error', reject);
          response.data.on('error', reject);
        });

        // Verify file was downloaded
        if (!fs.existsSync(filePath)) {
          throw new Error('Downloaded file not found');
        }

        const stats = fs.statSync(filePath);
        if (stats.size === 0) {
          fs.unlinkSync(filePath);
          throw new Error('Downloaded file is empty');
        }

        console.log(`Video downloaded successfully: ${filename} (${this.formatFileSize(stats.size)})`);
        
        // Update video object
        video.localPath = filePath;
        video.downloadedAt = new Date().toISOString();
        video.updateStatus('downloaded');

        return filePath;

      } catch (error) {
        retryCount++;
        console.error(`Download attempt ${retryCount} failed:`, error.message);
        
        if (retryCount >= maxRetries) {
          throw new Error(`Failed to download video after ${maxRetries} attempts: ${error.message}`);
        }
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
      }
    }
  }

  /**
   * Get video information using ffprobe
   */
  async getVideoInfo(filePath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(err);
        } else {
          const videoStream = metadata.streams.find(stream => stream.codec_type === 'video');
          const audioStream = metadata.streams.find(stream => stream.codec_type === 'audio');
          
          resolve({
            duration: parseFloat(metadata.format.duration),
            size: parseInt(metadata.format.size),
            bitrate: parseInt(metadata.format.bit_rate),
            width: videoStream ? videoStream.width : null,
            height: videoStream ? videoStream.height : null,
            fps: videoStream ? eval(videoStream.r_frame_rate) : null,
            hasAudio: !!audioStream,
            format: metadata.format.format_name
          });
        }
      });
    });
  }

  /**
   * Split video into segments for WhatsApp Status
   */
  async splitVideo(video, options = {}) {
    const {
      segmentDuration = this.maxSegmentDuration,
      overwrite = false
    } = options;

    try {
      if (!video.localPath || !fs.existsSync(video.localPath)) {
        throw new Error('Video file not found for splitting');
      }

      console.log(`Splitting video: ${video.title}`);
      
      // Get video information
      const videoInfo = await this.getVideoInfo(video.localPath);
      console.log(`Video info - Duration: ${videoInfo.duration}s, Size: ${this.formatFileSize(videoInfo.size)}`);

      // Check if splitting is needed
      if (videoInfo.duration <= segmentDuration) {
        console.log('Video is within duration limit, no splitting needed');
        video.segments = [video.localPath];
        video.updateStatus('processed');
        return [video.localPath];
      }

      // Calculate number of segments
      const segmentCount = Math.ceil(videoInfo.duration / segmentDuration);
      console.log(`Splitting into ${segmentCount} segments`);

      // Create segment directory for this video
      const videoSegmentDir = path.join(this.segmentDir, video.tiktokId);
      if (!fs.existsSync(videoSegmentDir)) {
        fs.mkdirSync(videoSegmentDir, { recursive: true });
      }

      const segmentPaths = [];

      // Split video into segments
      for (let i = 0; i < segmentCount; i++) {
        const startTime = i * segmentDuration;
        const segmentPath = path.join(videoSegmentDir, `segment_${i + 1}.mp4`);
        
        // Skip if segment already exists and not overwriting
        if (fs.existsSync(segmentPath) && !overwrite) {
          console.log(`Segment ${i + 1} already exists`);
          segmentPaths.push(segmentPath);
          continue;
        }

        await this.createSegment(video.localPath, segmentPath, startTime, segmentDuration);
        segmentPaths.push(segmentPath);
        
        console.log(`Created segment ${i + 1}/${segmentCount}`);
      }

      // Update video object
      video.segments = segmentPaths;
      video.updateStatus('processed');

      console.log(`Video split successfully into ${segmentPaths.length} segments`);
      return segmentPaths;

    } catch (error) {
      console.error(`Error splitting video:`, error.message);
      video.updateStatus('failed');
      throw error;
    }
  }

  /**
   * Create a single video segment
   */
  async createSegment(inputPath, outputPath, startTime, duration) {
    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath)
        .seekInput(startTime)
        .duration(duration)
        .videoCodec('libx264')
        .audioCodec('aac')
        .format('mp4')
        .outputOptions([
          '-movflags', 'faststart', // Optimize for streaming
          '-preset', 'fast',        // Balance between speed and compression
          '-crf', '23'              // Good quality/size balance
        ]);

      // Apply quality settings
      command = this.applyQualitySettings(command);

      command
        .output(outputPath)
        .on('start', (commandLine) => {
          console.log(`FFmpeg command: ${commandLine}`);
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`Segment progress: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          console.log(`Segment created: ${path.basename(outputPath)}`);
          resolve(outputPath);
        })
        .on('error', (err) => {
          console.error(`FFmpeg error: ${err.message}`);
          reject(err);
        })
        .run();
    });
  }

  /**
   * Apply quality settings based on configuration
   */
  applyQualitySettings(command) {
    switch (this.videoQuality) {
      case 'low':
        return command
          .size('480x?')
          .videoBitrate('500k')
          .audioBitrate('64k');
      
      case 'high':
        return command
          .size('1080x?')
          .videoBitrate('2000k')
          .audioBitrate('128k');
      
      case 'medium':
      default:
        return command
          .size('720x?')
          .videoBitrate('1000k')
          .audioBitrate('96k');
    }
  }

  /**
   * Optimize video for WhatsApp Status
   */
  async optimizeForWhatsApp(inputPath, outputPath = null) {
    if (!outputPath) {
      const dir = path.dirname(inputPath);
      const name = path.basename(inputPath, path.extname(inputPath));
      outputPath = path.join(dir, `${name}_optimized.mp4`);
    }

    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoCodec('libx264')
        .audioCodec('aac')
        .format('mp4')
        .size('720x1280') // 9:16 aspect ratio for Stories
        .videoBitrate('1000k')
        .audioBitrate('96k')
        .outputOptions([
          '-movflags', 'faststart',
          '-preset', 'fast',
          '-crf', '23',
          '-pix_fmt', 'yuv420p' // Ensure compatibility
        ])
        .output(outputPath)
        .on('end', () => {
          console.log(`Video optimized for WhatsApp: ${path.basename(outputPath)}`);
          resolve(outputPath);
        })
        .on('error', (err) => {
          console.error(`Optimization error: ${err.message}`);
          reject(err);
        })
        .run();
    });
  }

  /**
   * Check if file size is within WhatsApp limits
   */
  async checkFileSize(filePath) {
    const stats = fs.statSync(filePath);
    const isWithinLimit = stats.size <= this.maxFileSize;
    
    return {
      size: stats.size,
      isWithinLimit,
      formattedSize: this.formatFileSize(stats.size),
      maxSize: this.formatFileSize(this.maxFileSize)
    };
  }

  /**
   * Compress video if it exceeds size limits
   */
  async compressVideo(inputPath, targetSize = this.maxFileSize) {
    const outputPath = inputPath.replace('.mp4', '_compressed.mp4');
    
    // Calculate target bitrate (rough estimation)
    const videoInfo = await this.getVideoInfo(inputPath);
    const targetBitrate = Math.floor((targetSize * 8) / videoInfo.duration * 0.9); // 90% of calculated to be safe
    
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .videoCodec('libx264')
        .audioCodec('aac')
        .videoBitrate(`${targetBitrate}k`)
        .outputOptions([
          '-preset', 'slow', // Better compression
          '-crf', '28',      // Higher compression
          '-movflags', 'faststart'
        ])
        .output(outputPath)
        .on('end', () => {
          console.log(`Video compressed: ${path.basename(outputPath)}`);
          resolve(outputPath);
        })
        .on('error', (err) => {
          console.error(`Compression error: ${err.message}`);
          reject(err);
        })
        .run();
    });
  }

  /**
   * Process complete video workflow
   */
  async processVideo(video, options = {}) {
    try {
      console.log(`Starting video processing workflow for: ${video.title}`);
      
      // Step 1: Download video
      if (!video.localPath) {
        await this.downloadVideo(video, options);
      }

      // Step 2: Get video info and check if processing is needed
      const videoInfo = await this.getVideoInfo(video.localPath);
      
      // Step 3: Split video if needed
      if (videoInfo.duration > this.maxSegmentDuration) {
        await this.splitVideo(video, options);
      } else {
        video.segments = [video.localPath];
        video.updateStatus('processed');
      }

      // Step 4: Check and optimize segments for WhatsApp
      const optimizedSegments = [];
      for (const segmentPath of video.segments) {
        const sizeCheck = await this.checkFileSize(segmentPath);
        
        if (!sizeCheck.isWithinLimit) {
          console.log(`Segment too large (${sizeCheck.formattedSize}), compressing...`);
          const compressedPath = await this.compressVideo(segmentPath);
          optimizedSegments.push(compressedPath);
        } else {
          optimizedSegments.push(segmentPath);
        }
      }

      video.segments = optimizedSegments;
      console.log(`Video processing completed: ${optimizedSegments.length} segments ready`);
      
      return {
        success: true,
        segments: optimizedSegments,
        segmentCount: optimizedSegments.length,
        originalDuration: videoInfo.duration
      };

    } catch (error) {
      console.error(`Video processing failed:`, error.message);
      video.updateStatus('failed');
      
      return {
        success: false,
        error: error.message,
        segments: [],
        segmentCount: 0
      };
    }
  }

  /**
   * Clean up old files
   */
  async cleanupOldFiles(maxAge = 7 * 24 * 60 * 60 * 1000) { // 7 days default
    const directories = [this.downloadDir, this.segmentDir];
    let cleanedCount = 0;

    for (const dir of directories) {
      if (!fs.existsSync(dir)) continue;

      const files = fs.readdirSync(dir, { withFileTypes: true });
      
      for (const file of files) {
        const filePath = path.join(dir, file.name);
        
        if (file.isFile()) {
          const stats = fs.statSync(filePath);
          const age = Date.now() - stats.mtime.getTime();
          
          if (age > maxAge) {
            fs.unlinkSync(filePath);
            cleanedCount++;
            console.log(`Cleaned up old file: ${file.name}`);
          }
        } else if (file.isDirectory()) {
          // Recursively clean subdirectories
          const subFiles = fs.readdirSync(filePath);
          if (subFiles.length === 0) {
            fs.rmdirSync(filePath);
            console.log(`Removed empty directory: ${file.name}`);
          }
        }
      }
    }

    console.log(`Cleanup completed: ${cleanedCount} files removed`);
    return cleanedCount;
  }

  /**
   * Utility: Sanitize filename
   */
  sanitizeFilename(filename) {
    return filename
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '_')     // Replace spaces with underscores
      .substring(0, 50);        // Limit length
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
   * Get processing statistics
   */
  getStats() {
    const downloadStats = this.getDirectoryStats(this.downloadDir);
    const segmentStats = this.getDirectoryStats(this.segmentDir);

    return {
      downloads: downloadStats,
      segments: segmentStats,
      totalFiles: downloadStats.fileCount + segmentStats.fileCount,
      totalSize: downloadStats.totalSize + segmentStats.totalSize,
      formattedTotalSize: this.formatFileSize(downloadStats.totalSize + segmentStats.totalSize)
    };
  }

  /**
   * Get directory statistics
   */
  getDirectoryStats(dirPath) {
    if (!fs.existsSync(dirPath)) {
      return { fileCount: 0, totalSize: 0, formattedSize: '0 Bytes' };
    }

    let fileCount = 0;
    let totalSize = 0;

    const files = fs.readdirSync(dirPath, { withFileTypes: true });
    
    for (const file of files) {
      if (file.isFile()) {
        const filePath = path.join(dirPath, file.name);
        const stats = fs.statSync(filePath);
        fileCount++;
        totalSize += stats.size;
      }
    }

    return {
      fileCount,
      totalSize,
      formattedSize: this.formatFileSize(totalSize)
    };
  }
}

module.exports = VideoProcessor;