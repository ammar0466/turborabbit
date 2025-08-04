const fs = require('fs');
const path = require('path');

/**
 * File Manager Utility - Handles file operations and storage management
 */
class FileManager {
  constructor(options = {}) {
    this.baseDir = options.baseDir || path.join(__dirname, '../../');
    this.downloadDir = options.downloadDir || path.join(this.baseDir, 'downloads');
    this.segmentDir = options.segmentDir || path.join(this.baseDir, 'segments');
    this.tempDir = options.tempDir || path.join(this.baseDir, 'temp');
    this.dataDir = options.dataDir || path.join(this.baseDir, 'data');
    
    this.maxStorageSize = options.maxStorageSize || 5 * 1024 * 1024 * 1024; // 5GB default
    this.maxFileAge = options.maxFileAge || 7 * 24 * 60 * 60 * 1000; // 7 days default
    
    this.ensureDirectories();
  }

  /**
   * Ensure all required directories exist
   */
  ensureDirectories() {
    const dirs = [
      this.downloadDir,
      this.segmentDir,
      this.tempDir,
      this.dataDir
    ];

    dirs.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Created directory: ${dir}`);
      }
    });
  }

  /**
   * Get safe filename by sanitizing input
   */
  getSafeFilename(filename, maxLength = 100) {
    return filename
      .replace(/[<>:"/\\|?*]/g, '') // Remove invalid characters
      .replace(/\s+/g, '_')         // Replace spaces with underscores
      .replace(/_{2,}/g, '_')       // Replace multiple underscores with single
      .substring(0, maxLength)      // Limit length
      .replace(/^\.+/, '')          // Remove leading dots
      .replace(/\.+$/, '');         // Remove trailing dots
  }

  /**
   * Generate unique filename to avoid conflicts
   */
  generateUniqueFilename(directory, baseName, extension) {
    let counter = 0;
    let filename = `${baseName}${extension}`;
    let fullPath = path.join(directory, filename);

    while (fs.existsSync(fullPath)) {
      counter++;
      filename = `${baseName}_${counter}${extension}`;
      fullPath = path.join(directory, filename);
    }

    return { filename, fullPath };
  }

  /**
   * Move file to target directory with optional renaming
   */
  async moveFile(sourcePath, targetDir, newName = null) {
    try {
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Source file does not exist: ${sourcePath}`);
      }

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const originalName = path.basename(sourcePath);
      const targetName = newName || originalName;
      const targetPath = path.join(targetDir, targetName);

      // Check if target already exists
      if (fs.existsSync(targetPath)) {
        const ext = path.extname(targetName);
        const baseName = path.basename(targetName, ext);
        const unique = this.generateUniqueFilename(targetDir, baseName, ext);
        const finalPath = unique.fullPath;
        
        fs.renameSync(sourcePath, finalPath);
        console.log(`File moved with unique name: ${originalName} -> ${unique.filename}`);
        return finalPath;
      } else {
        fs.renameSync(sourcePath, targetPath);
        console.log(`File moved: ${originalName} -> ${targetName}`);
        return targetPath;
      }

    } catch (error) {
      console.error(`Error moving file: ${error.message}`);
      throw error;
    }
  }

  /**
   * Copy file to target directory
   */
  async copyFile(sourcePath, targetDir, newName = null) {
    try {
      if (!fs.existsSync(sourcePath)) {
        throw new Error(`Source file does not exist: ${sourcePath}`);
      }

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const originalName = path.basename(sourcePath);
      const targetName = newName || originalName;
      const targetPath = path.join(targetDir, targetName);

      fs.copyFileSync(sourcePath, targetPath);
      console.log(`File copied: ${originalName} -> ${targetName}`);
      return targetPath;

    } catch (error) {
      console.error(`Error copying file: ${error.message}`);
      throw error;
    }
  }

  /**
   * Delete file safely
   */
  async deleteFile(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`File deleted: ${path.basename(filePath)}`);
        return true;
      } else {
        console.log(`File not found for deletion: ${filePath}`);
        return false;
      }
    } catch (error) {
      console.error(`Error deleting file: ${error.message}`);
      return false;
    }
  }

  /**
   * Delete directory and all contents
   */
  async deleteDirectory(dirPath) {
    try {
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true });
        console.log(`Directory deleted: ${dirPath}`);
        return true;
      } else {
        console.log(`Directory not found for deletion: ${dirPath}`);
        return false;
      }
    } catch (error) {
      console.error(`Error deleting directory: ${error.message}`);
      return false;
    }
  }

  /**
   * Get file information
   */
  getFileInfo(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        return null;
      }

      const stats = fs.statSync(filePath);
      const ext = path.extname(filePath).toLowerCase();

      return {
        path: filePath,
        name: path.basename(filePath),
        size: stats.size,
        formattedSize: this.formatFileSize(stats.size),
        extension: ext,
        created: stats.birthtime,
        modified: stats.mtime,
        accessed: stats.atime,
        isFile: stats.isFile(),
        isDirectory: stats.isDirectory(),
        age: Date.now() - stats.mtime.getTime()
      };
    } catch (error) {
      console.error(`Error getting file info: ${error.message}`);
      return null;
    }
  }

  /**
   * Get directory size and file count
   */
  getDirectoryInfo(dirPath) {
    try {
      if (!fs.existsSync(dirPath)) {
        return null;
      }

      let totalSize = 0;
      let fileCount = 0;
      let dirCount = 0;

      const scanDirectory = (currentPath) => {
        const items = fs.readdirSync(currentPath, { withFileTypes: true });
        
        for (const item of items) {
          const itemPath = path.join(currentPath, item.name);
          
          if (item.isFile()) {
            const stats = fs.statSync(itemPath);
            totalSize += stats.size;
            fileCount++;
          } else if (item.isDirectory()) {
            dirCount++;
            scanDirectory(itemPath); // Recursive scan
          }
        }
      };

      scanDirectory(dirPath);

      return {
        path: dirPath,
        totalSize,
        formattedSize: this.formatFileSize(totalSize),
        fileCount,
        dirCount,
        totalItems: fileCount + dirCount
      };

    } catch (error) {
      console.error(`Error getting directory info: ${error.message}`);
      return null;
    }
  }

  /**
   * Clean up old files based on age
   */
  async cleanupOldFiles(directory, maxAge = this.maxFileAge) {
    try {
      if (!fs.existsSync(directory)) {
        return { deletedCount: 0, freedSpace: 0 };
      }

      let deletedCount = 0;
      let freedSpace = 0;
      const cutoffTime = Date.now() - maxAge;

      const cleanupRecursive = (currentPath) => {
        const items = fs.readdirSync(currentPath, { withFileTypes: true });
        
        for (const item of items) {
          const itemPath = path.join(currentPath, item.name);
          
          if (item.isFile()) {
            const stats = fs.statSync(itemPath);
            
            if (stats.mtime.getTime() < cutoffTime) {
              freedSpace += stats.size;
              fs.unlinkSync(itemPath);
              deletedCount++;
              console.log(`Deleted old file: ${item.name}`);
            }
          } else if (item.isDirectory()) {
            cleanupRecursive(itemPath);
            
            // Remove empty directories
            try {
              const remainingItems = fs.readdirSync(itemPath);
              if (remainingItems.length === 0) {
                fs.rmdirSync(itemPath);
                console.log(`Removed empty directory: ${item.name}`);
              }
            } catch (error) {
              // Directory not empty or other error, ignore
            }
          }
        }
      };

      cleanupRecursive(directory);

      return {
        deletedCount,
        freedSpace,
        formattedFreedSpace: this.formatFileSize(freedSpace)
      };

    } catch (error) {
      console.error(`Error cleaning up old files: ${error.message}`);
      return { deletedCount: 0, freedSpace: 0 };
    }
  }

  /**
   * Check storage usage and enforce limits
   */
  async checkStorageUsage() {
    const directories = [
      { name: 'downloads', path: this.downloadDir },
      { name: 'segments', path: this.segmentDir },
      { name: 'temp', path: this.tempDir },
      { name: 'data', path: this.dataDir }
    ];

    let totalUsage = 0;
    const usage = {};

    for (const dir of directories) {
      const info = this.getDirectoryInfo(dir.path);
      if (info) {
        usage[dir.name] = info;
        totalUsage += info.totalSize;
      } else {
        usage[dir.name] = { totalSize: 0, fileCount: 0 };
      }
    }

    const isOverLimit = totalUsage > this.maxStorageSize;
    const usagePercentage = (totalUsage / this.maxStorageSize) * 100;

    return {
      totalUsage,
      formattedTotalUsage: this.formatFileSize(totalUsage),
      maxStorageSize: this.maxStorageSize,
      formattedMaxSize: this.formatFileSize(this.maxStorageSize),
      usagePercentage: Math.round(usagePercentage * 100) / 100,
      isOverLimit,
      directories: usage
    };
  }

  /**
   * Free up space by removing oldest files
   */
  async freeUpSpace(targetFreeSpace) {
    console.log(`Attempting to free up ${this.formatFileSize(targetFreeSpace)} of space`);
    
    let totalFreed = 0;
    const directories = [this.tempDir, this.segmentDir, this.downloadDir];

    for (const directory of directories) {
      if (totalFreed >= targetFreeSpace) break;

      const needed = targetFreeSpace - totalFreed;
      const freed = await this.freeSpaceInDirectory(directory, needed);
      totalFreed += freed;
    }

    console.log(`Total space freed: ${this.formatFileSize(totalFreed)}`);
    return totalFreed;
  }

  /**
   * Free space in specific directory by removing oldest files
   */
  async freeSpaceInDirectory(directory, targetSpace) {
    try {
      if (!fs.existsSync(directory)) {
        return 0;
      }

      // Get all files with their ages
      const files = [];
      const scanFiles = (currentPath) => {
        const items = fs.readdirSync(currentPath, { withFileTypes: true });
        
        for (const item of items) {
          const itemPath = path.join(currentPath, item.name);
          
          if (item.isFile()) {
            const stats = fs.statSync(itemPath);
            files.push({
              path: itemPath,
              size: stats.size,
              mtime: stats.mtime.getTime()
            });
          } else if (item.isDirectory()) {
            scanFiles(itemPath);
          }
        }
      };

      scanFiles(directory);

      // Sort by modification time (oldest first)
      files.sort((a, b) => a.mtime - b.mtime);

      let freedSpace = 0;
      let deletedCount = 0;

      for (const file of files) {
        if (freedSpace >= targetSpace) break;

        try {
          fs.unlinkSync(file.path);
          freedSpace += file.size;
          deletedCount++;
          console.log(`Deleted for space: ${path.basename(file.path)}`);
        } catch (error) {
          console.error(`Error deleting file for space: ${error.message}`);
        }
      }

      console.log(`Freed ${this.formatFileSize(freedSpace)} by deleting ${deletedCount} files from ${directory}`);
      return freedSpace;

    } catch (error) {
      console.error(`Error freeing space in directory: ${error.message}`);
      return 0;
    }
  }

  /**
   * Create temporary file
   */
  createTempFile(prefix = 'temp', extension = '.tmp') {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const filename = `${prefix}_${timestamp}_${random}${extension}`;
    const filePath = path.join(this.tempDir, filename);

    return {
      path: filePath,
      filename: filename,
      cleanup: () => this.deleteFile(filePath)
    };
  }

  /**
   * Get available disk space (mock implementation)
   */
  async getAvailableSpace() {
    // In a real implementation, this would use system calls to get actual disk space
    // For now, we'll return a mock value
    return {
      total: 100 * 1024 * 1024 * 1024, // 100GB
      free: 50 * 1024 * 1024 * 1024,   // 50GB
      used: 50 * 1024 * 1024 * 1024,   // 50GB
      formattedTotal: this.formatFileSize(100 * 1024 * 1024 * 1024),
      formattedFree: this.formatFileSize(50 * 1024 * 1024 * 1024),
      formattedUsed: this.formatFileSize(50 * 1024 * 1024 * 1024)
    };
  }

  /**
   * Format file size in human readable format
   */
  formatFileSize(bytes) {
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get file manager statistics
   */
  async getStats() {
    const storageUsage = await this.checkStorageUsage();
    const availableSpace = await this.getAvailableSpace();

    return {
      storage: storageUsage,
      disk: availableSpace,
      directories: {
        base: this.baseDir,
        download: this.downloadDir,
        segment: this.segmentDir,
        temp: this.tempDir,
        data: this.dataDir
      },
      limits: {
        maxStorageSize: this.maxStorageSize,
        formattedMaxSize: this.formatFileSize(this.maxStorageSize),
        maxFileAge: this.maxFileAge,
        maxFileAgeDays: Math.round(this.maxFileAge / (24 * 60 * 60 * 1000))
      }
    };
  }
}

module.exports = FileManager;