const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

/**
 * Database utility class for TurboRabbit app
 * Handles SQLite database operations for videos and post history
 */
class Database {
  constructor(dbPath = null) {
    // Default to app data directory
    this.dbPath = dbPath || path.join(__dirname, '../../data/turborabbit.db');
    this.db = null;
    
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  /**
   * Initialize database connection and create tables
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
          return;
        }
        console.log('Connected to SQLite database');
        this.createTables()
          .then(resolve)
          .catch(reject);
      });
    });
  }

  /**
   * Create necessary tables
   */
  async createTables() {
    const createVideosTable = `
      CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tiktok_id TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        author TEXT,
        duration INTEGER NOT NULL,
        url TEXT NOT NULL,
        download_url TEXT,
        thumbnail_url TEXT,
        keywords TEXT, -- JSON array
        downloaded_at TEXT,
        local_path TEXT,
        segments TEXT, -- JSON array
        status TEXT DEFAULT 'pending',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `;

    const createPostHistoryTable = `
      CREATE TABLE IF NOT EXISTS post_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        video_id INTEGER,
        tiktok_id TEXT NOT NULL,
        segment_index INTEGER DEFAULT 0,
        total_segments INTEGER DEFAULT 1,
        posted_at TEXT,
        status TEXT DEFAULT 'pending',
        whatsapp_status TEXT,
        error_message TEXT,
        retry_count INTEGER DEFAULT 0,
        scheduled_for TEXT,
        keywords TEXT, -- JSON array
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (video_id) REFERENCES videos (id)
      )
    `;

    const createKeywordsTable = `
      CREATE TABLE IF NOT EXISTS keywords (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        keyword TEXT UNIQUE NOT NULL,
        active BOOLEAN DEFAULT 1,
        last_search TEXT,
        search_count INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      )
    `;

    const createSettingsTable = `
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `;

    // Create indexes for better performance
    const createIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_videos_tiktok_id ON videos(tiktok_id)',
      'CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(status)',
      'CREATE INDEX IF NOT EXISTS idx_post_history_tiktok_id ON post_history(tiktok_id)',
      'CREATE INDEX IF NOT EXISTS idx_post_history_status ON post_history(status)',
      'CREATE INDEX IF NOT EXISTS idx_post_history_scheduled ON post_history(scheduled_for)',
      'CREATE INDEX IF NOT EXISTS idx_keywords_active ON keywords(active)'
    ];

    try {
      await this.run(createVideosTable);
      await this.run(createPostHistoryTable);
      await this.run(createKeywordsTable);
      await this.run(createSettingsTable);

      // Create indexes
      for (const indexQuery of createIndexes) {
        await this.run(indexQuery);
      }

      console.log('Database tables created successfully');
    } catch (error) {
      console.error('Error creating tables:', error);
      throw error;
    }
  }

  /**
   * Run a SQL query
   */
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id: this.lastID, changes: this.changes });
        }
      });
    });
  }

  /**
   * Get a single row
   */
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get all rows
   */
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * Insert a video record
   */
  async insertVideo(video) {
    const sql = `
      INSERT INTO videos (
        tiktok_id, title, description, author, duration, url, download_url,
        thumbnail_url, keywords, downloaded_at, local_path, segments, status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const dbData = video.toDbFormat();
    const params = [
      dbData.tiktok_id, dbData.title, dbData.description, dbData.author,
      dbData.duration, dbData.url, dbData.download_url, dbData.thumbnail_url,
      dbData.keywords, dbData.downloaded_at, dbData.local_path, dbData.segments,
      dbData.status, dbData.created_at, dbData.updated_at
    ];

    const result = await this.run(sql, params);
    return result.id;
  }

  /**
   * Update a video record
   */
  async updateVideo(video) {
    const sql = `
      UPDATE videos SET
        title = ?, description = ?, author = ?, duration = ?, url = ?,
        download_url = ?, thumbnail_url = ?, keywords = ?, downloaded_at = ?,
        local_path = ?, segments = ?, status = ?, updated_at = ?
      WHERE id = ?
    `;
    
    const dbData = video.toDbFormat();
    const params = [
      dbData.title, dbData.description, dbData.author, dbData.duration,
      dbData.url, dbData.download_url, dbData.thumbnail_url, dbData.keywords,
      dbData.downloaded_at, dbData.local_path, dbData.segments, dbData.status,
      dbData.updated_at, video.id
    ];

    return await this.run(sql, params);
  }

  /**
   * Get video by TikTok ID
   */
  async getVideoByTikTokId(tiktokId) {
    const sql = 'SELECT * FROM videos WHERE tiktok_id = ?';
    return await this.get(sql, [tiktokId]);
  }

  /**
   * Get videos by status
   */
  async getVideosByStatus(status) {
    const sql = 'SELECT * FROM videos WHERE status = ? ORDER BY created_at DESC';
    return await this.all(sql, [status]);
  }

  /**
   * Insert post history record
   */
  async insertPostHistory(postHistory) {
    const sql = `
      INSERT INTO post_history (
        video_id, tiktok_id, segment_index, total_segments, posted_at, status,
        whatsapp_status, error_message, retry_count, scheduled_for, keywords,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const dbData = postHistory.toDbFormat();
    const params = [
      dbData.video_id, dbData.tiktok_id, dbData.segment_index, dbData.total_segments,
      dbData.posted_at, dbData.status, dbData.whatsapp_status, dbData.error_message,
      dbData.retry_count, dbData.scheduled_for, dbData.keywords, dbData.created_at,
      dbData.updated_at
    ];

    const result = await this.run(sql, params);
    return result.id;
  }

  /**
   * Update post history record
   */
  async updatePostHistory(postHistory) {
    const sql = `
      UPDATE post_history SET
        posted_at = ?, status = ?, whatsapp_status = ?, error_message = ?,
        retry_count = ?, scheduled_for = ?, updated_at = ?
      WHERE id = ?
    `;
    
    const dbData = postHistory.toDbFormat();
    const params = [
      dbData.posted_at, dbData.status, dbData.whatsapp_status, dbData.error_message,
      dbData.retry_count, dbData.scheduled_for, dbData.updated_at, postHistory.id
    ];

    return await this.run(sql, params);
  }

  /**
   * Get post history for duplicate checking
   */
  async getRecentPosts(windowDays = 7) {
    const cutoffDate = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();
    const sql = `
      SELECT * FROM post_history 
      WHERE status = 'posted' AND posted_at > ?
      ORDER BY posted_at DESC
    `;
    return await this.all(sql, [cutoffDate]);
  }

  /**
   * Get pending posts ready for scheduling
   */
  async getPendingPosts() {
    const now = new Date().toISOString();
    const sql = `
      SELECT * FROM post_history 
      WHERE status = 'pending' 
      AND (scheduled_for IS NULL OR scheduled_for <= ?)
      ORDER BY created_at ASC
    `;
    return await this.all(sql, [now]);
  }

  /**
   * Add or update keyword
   */
  async upsertKeyword(keyword) {
    const sql = `
      INSERT INTO keywords (keyword, created_at) 
      VALUES (?, ?)
      ON CONFLICT(keyword) DO UPDATE SET
        active = 1,
        search_count = search_count + 1
    `;
    return await this.run(sql, [keyword, new Date().toISOString()]);
  }

  /**
   * Get active keywords
   */
  async getActiveKeywords() {
    const sql = 'SELECT * FROM keywords WHERE active = 1 ORDER BY keyword';
    return await this.all(sql);
  }

  /**
   * Set setting value
   */
  async setSetting(key, value) {
    const sql = `
      INSERT INTO settings (key, value, updated_at) 
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value = ?,
        updated_at = ?
    `;
    const now = new Date().toISOString();
    return await this.run(sql, [key, value, now, value, now]);
  }

  /**
   * Get setting value
   */
  async getSetting(key, defaultValue = null) {
    const sql = 'SELECT value FROM settings WHERE key = ?';
    const row = await this.get(sql, [key]);
    return row ? row.value : defaultValue;
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close((err) => {
        if (err) {
          console.error('Error closing database:', err);
        } else {
          console.log('Database connection closed');
        }
      });
    }
  }

  /**
   * Get database statistics
   */
  async getStats() {
    const stats = {};
    
    stats.totalVideos = (await this.get('SELECT COUNT(*) as count FROM videos')).count;
    stats.downloadedVideos = (await this.get('SELECT COUNT(*) as count FROM videos WHERE status = "downloaded"')).count;
    stats.processedVideos = (await this.get('SELECT COUNT(*) as count FROM videos WHERE status = "processed"')).count;
    stats.totalPosts = (await this.get('SELECT COUNT(*) as count FROM post_history')).count;
    stats.successfulPosts = (await this.get('SELECT COUNT(*) as count FROM post_history WHERE status = "posted"')).count;
    stats.pendingPosts = (await this.get('SELECT COUNT(*) as count FROM post_history WHERE status = "pending"')).count;
    stats.failedPosts = (await this.get('SELECT COUNT(*) as count FROM post_history WHERE status = "failed"')).count;
    stats.activeKeywords = (await this.get('SELECT COUNT(*) as count FROM keywords WHERE active = 1')).count;

    return stats;
  }
}

module.exports = Database;