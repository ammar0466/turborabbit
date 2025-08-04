/**
 * Video Model - Represents a TikTok video with metadata
 */
class Video {
  constructor({
    id,
    tiktokId,
    title,
    description,
    author,
    duration,
    url,
    downloadUrl,
    thumbnailUrl,
    keywords = [],
    downloadedAt = null,
    localPath = null,
    segments = [],
    status = 'pending' // pending, downloaded, processed, posted, failed
  }) {
    this.id = id;
    this.tiktokId = tiktokId; // Unique TikTok video ID for duplicate checking
    this.title = title;
    this.description = description;
    this.author = author;
    this.duration = duration; // Duration in seconds
    this.url = url; // Original TikTok URL
    this.downloadUrl = downloadUrl; // Direct download URL
    this.thumbnailUrl = thumbnailUrl;
    this.keywords = keywords; // Keywords that matched this video
    this.downloadedAt = downloadedAt;
    this.localPath = localPath; // Local file path after download
    this.segments = segments; // Array of segment paths if video was split
    this.status = status;
    this.createdAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Check if video needs to be split (>30 seconds)
   */
  needsSplitting() {
    return this.duration > 30;
  }

  /**
   * Calculate number of segments needed
   */
  getSegmentCount() {
    if (!this.needsSplitting()) return 1;
    return Math.ceil(this.duration / 30);
  }

  /**
   * Update video status
   */
  updateStatus(newStatus) {
    this.status = newStatus;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Add segment path
   */
  addSegment(segmentPath) {
    this.segments.push(segmentPath);
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Convert to database format
   */
  toDbFormat() {
    return {
      id: this.id,
      tiktok_id: this.tiktokId,
      title: this.title,
      description: this.description,
      author: this.author,
      duration: this.duration,
      url: this.url,
      download_url: this.downloadUrl,
      thumbnail_url: this.thumbnailUrl,
      keywords: JSON.stringify(this.keywords),
      downloaded_at: this.downloadedAt,
      local_path: this.localPath,
      segments: JSON.stringify(this.segments),
      status: this.status,
      created_at: this.createdAt,
      updated_at: this.updatedAt
    };
  }

  /**
   * Create from database format
   */
  static fromDbFormat(dbRow) {
    return new Video({
      id: dbRow.id,
      tiktokId: dbRow.tiktok_id,
      title: dbRow.title,
      description: dbRow.description,
      author: dbRow.author,
      duration: dbRow.duration,
      url: dbRow.url,
      downloadUrl: dbRow.download_url,
      thumbnailUrl: dbRow.thumbnail_url,
      keywords: JSON.parse(dbRow.keywords || '[]'),
      downloadedAt: dbRow.downloaded_at,
      localPath: dbRow.local_path,
      segments: JSON.parse(dbRow.segments || '[]'),
      status: dbRow.status
    });
  }

  /**
   * Validate video data
   */
  isValid() {
    return !!(
      this.tiktokId &&
      this.title &&
      this.duration &&
      this.url
    );
  }

  /**
   * Get display info for UI
   */
  getDisplayInfo() {
    return {
      title: this.title,
      author: this.author,
      duration: `${Math.floor(this.duration / 60)}:${(this.duration % 60).toString().padStart(2, '0')}`,
      status: this.status,
      segmentCount: this.getSegmentCount(),
      keywords: this.keywords.join(', ')
    };
  }
}

module.exports = Video;