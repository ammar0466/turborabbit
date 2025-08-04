/**
 * PostHistory Model - Tracks posted videos and their status
 */
class PostHistory {
  constructor({
    id,
    videoId,
    tiktokId,
    segmentIndex = 0,
    totalSegments = 1,
    postedAt = null,
    status = 'pending', // pending, posted, failed, skipped
    whatsappStatus = null, // success, failed, cancelled
    errorMessage = null,
    retryCount = 0,
    scheduledFor = null,
    keywords = []
  }) {
    this.id = id;
    this.videoId = videoId; // Reference to Video.id
    this.tiktokId = tiktokId; // For quick duplicate checking
    this.segmentIndex = segmentIndex; // Which segment (0-based)
    this.totalSegments = totalSegments;
    this.postedAt = postedAt;
    this.status = status;
    this.whatsappStatus = whatsappStatus;
    this.errorMessage = errorMessage;
    this.retryCount = retryCount;
    this.scheduledFor = scheduledFor;
    this.keywords = keywords;
    this.createdAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Mark as successfully posted
   */
  markAsPosted() {
    this.status = 'posted';
    this.whatsappStatus = 'success';
    this.postedAt = new Date().toISOString();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Mark as failed with error message
   */
  markAsFailed(errorMessage) {
    this.status = 'failed';
    this.whatsappStatus = 'failed';
    this.errorMessage = errorMessage;
    this.retryCount += 1;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Mark as cancelled by user
   */
  markAsCancelled() {
    this.status = 'skipped';
    this.whatsappStatus = 'cancelled';
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Schedule for later posting
   */
  scheduleFor(dateTime) {
    this.scheduledFor = dateTime;
    this.status = 'pending';
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Check if this is ready to be posted
   */
  isReadyToPost() {
    if (this.status !== 'pending') return false;
    if (!this.scheduledFor) return true;
    return new Date(this.scheduledFor) <= new Date();
  }

  /**
   * Check if this should be retried
   */
  shouldRetry(maxRetries = 3) {
    return this.status === 'failed' && this.retryCount < maxRetries;
  }

  /**
   * Get segment display name
   */
  getSegmentName() {
    if (this.totalSegments === 1) {
      return 'Full Video';
    }
    return `Part ${this.segmentIndex + 1} of ${this.totalSegments}`;
  }

  /**
   * Convert to database format
   */
  toDbFormat() {
    return {
      id: this.id,
      video_id: this.videoId,
      tiktok_id: this.tiktokId,
      segment_index: this.segmentIndex,
      total_segments: this.totalSegments,
      posted_at: this.postedAt,
      status: this.status,
      whatsapp_status: this.whatsappStatus,
      error_message: this.errorMessage,
      retry_count: this.retryCount,
      scheduled_for: this.scheduledFor,
      keywords: JSON.stringify(this.keywords),
      created_at: this.createdAt,
      updated_at: this.updatedAt
    };
  }

  /**
   * Create from database format
   */
  static fromDbFormat(dbRow) {
    return new PostHistory({
      id: dbRow.id,
      videoId: dbRow.video_id,
      tiktokId: dbRow.tiktok_id,
      segmentIndex: dbRow.segment_index,
      totalSegments: dbRow.total_segments,
      postedAt: dbRow.posted_at,
      status: dbRow.status,
      whatsappStatus: dbRow.whatsapp_status,
      errorMessage: dbRow.error_message,
      retryCount: dbRow.retry_count,
      scheduledFor: dbRow.scheduled_for,
      keywords: JSON.parse(dbRow.keywords || '[]')
    });
  }

  /**
   * Get display info for UI
   */
  getDisplayInfo() {
    const statusEmoji = {
      pending: '⏳',
      posted: '✅',
      failed: '❌',
      skipped: '⏭️'
    };

    return {
      segmentName: this.getSegmentName(),
      status: this.status,
      statusEmoji: statusEmoji[this.status] || '❓',
      postedAt: this.postedAt ? new Date(this.postedAt).toLocaleString() : null,
      scheduledFor: this.scheduledFor ? new Date(this.scheduledFor).toLocaleString() : null,
      errorMessage: this.errorMessage,
      retryCount: this.retryCount,
      keywords: this.keywords.join(', ')
    };
  }

  /**
   * Check if this post is a duplicate within the time window
   */
  static isDuplicateWithinWindow(tiktokId, existingPosts, windowDays = 7) {
    const windowMs = windowDays * 24 * 60 * 60 * 1000;
    const cutoffDate = new Date(Date.now() - windowMs);

    return existingPosts.some(post => 
      post.tiktokId === tiktokId && 
      post.status === 'posted' &&
      new Date(post.postedAt) > cutoffDate
    );
  }
}

module.exports = PostHistory;