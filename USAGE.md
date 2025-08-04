# TurboRabbit Usage Guide

## Quick Start

### 1. Installation
```bash
# Make the install script executable
chmod +x install.sh

# Run the installation
./install.sh
```

### 2. Basic Usage
```bash
# Start with CLI interface
node cli.js

# Or start directly
npm start
```

### 3. CLI Commands
```
start          - Start the scheduler
stop           - Stop the scheduler
status         - Show current status
keywords       - List active keywords
add <keyword>  - Add a keyword to monitor
remove <word>  - Remove a keyword
search <word>  - Search for videos manually
cleanup        - Run cleanup tasks
config         - Show configuration
help           - Show help menu
exit           - Exit the application
```

## Configuration

### Keywords Management
```bash
# Add keywords for monitoring
TurboRabbit> add viral
TurboRabbit> add funny
TurboRabbit> add dance

# Remove keywords
TurboRabbit> remove viral

# List active keywords
TurboRabbit> keywords
```

### Scheduler Configuration
Edit `config.json` to modify:
- Search intervals (how often to search TikTok)
- Post intervals (how often to post to WhatsApp)
- Video limits and quality settings

## Workflow

### 1. Automatic Mode
1. Add keywords you want to monitor
2. Start the scheduler: `start`
3. App will automatically:
   - Search TikTok for videos with your keywords
   - Download and process videos
   - Split videos >30s for WhatsApp Status
   - Queue videos for posting
   - Present videos for WhatsApp sharing (user confirmation required)

### 2. Manual Mode
```bash
# Search for specific content
TurboRabbit> search funny cats

# Check what's ready to post
TurboRabbit> status
```

## WhatsApp Integration

### How It Works
- App processes videos and prepares them for WhatsApp Status
- Uses Android's native share intent (no API violations)
- User must confirm each post manually
- Videos >30s are automatically split into segments

### Posting Process
1. App prepares video segments
2. Opens WhatsApp share dialog
3. User selects "Status" as destination
4. User confirms the post
5. App tracks the posting status

## File Management

### Directory Structure
```
turborabbit-app/
├── downloads/     # Original downloaded videos
├── segments/      # Split video segments
├── data/          # Database and logs
└── temp/          # Temporary files
```

### Storage Management
- Automatic cleanup of old files (configurable)
- Storage limit enforcement
- Manual cleanup: `cleanup` command

## Troubleshooting

### Common Issues

#### "FFmpeg not found"
```bash
# Ubuntu/Debian
sudo apt-get install ffmpeg

# macOS
brew install ffmpeg

# Windows
# Download from https://ffmpeg.org/
```

#### "TikTok search failed"
- Check internet connection
- TikTok may be rate limiting
- Try different keywords
- Wait and retry

#### "WhatsApp sharing not working"
- Ensure WhatsApp is installed
- Check file permissions
- Verify video format compatibility

#### "Database errors"
```bash
# Reset database (will lose history)
rm data/turborabbit.db
# Restart the app
```

### Performance Tips

#### Optimize for Your Device
```json
// In config.json
{
  "videoProcessor": {
    "videoQuality": "low",     // For slower devices
    "maxFileSize": 8388608     // 8MB for slower connections
  },
  "scheduler": {
    "maxVideosPerSearch": 5,   // Reduce for slower processing
    "maxPostsPerInterval": 1   // Post less frequently
  }
}
```

#### Reduce Storage Usage
```json
{
  "fileManager": {
    "maxFileAge": 86400000,    // 1 day instead of 7
    "maxStorageSize": 1073741824  // 1GB instead of 5GB
  }
}
```

## Advanced Usage

### Custom Scheduling
Edit cron expressions in `config.json`:
```json
{
  "scheduler": {
    "searchInterval": "0 */4 * * *",  // Every 4 hours
    "postInterval": "0 * * * *",      // Every hour
    "cleanupInterval": "0 3 * * 0"    // Weekly on Sunday 3 AM
  }
}
```

### Keyword Strategies
```bash
# Trending hashtags
TurboRabbit> add fyp
TurboRabbit> add viral
TurboRabbit> add trending

# Niche content
TurboRabbit> add cooking
TurboRabbit> add fitness
TurboRabbit> add pets

# Seasonal content
TurboRabbit> add christmas
TurboRabbit> add summer
TurboRabbit> add halloween
```

### Duplicate Prevention
The app automatically prevents duplicates by:
- Tracking TikTok video IDs
- Content similarity detection
- Author frequency limits
- Time-based windows

## API and Integration

### Programmatic Usage
```javascript
const TurboRabbitApp = require('./src/index');

const app = new TurboRabbitApp({
  autoStart: false,
  defaultKeywords: ['custom', 'keywords']
});

await app.initialize();
await app.addKeyword('newkeyword');
const videos = await app.searchVideos('funny');
```

### Webhook Integration (Future)
```javascript
// Example webhook endpoint
app.post('/webhook/tiktok', async (req, res) => {
  const { keyword, videoUrl } = req.body;
  const result = await turboRabbit.processVideoUrl(videoUrl);
  res.json(result);
});
```

## Best Practices

### Content Guidelines
- Respect copyright and fair use
- Avoid spam posting
- Use relevant keywords
- Monitor content quality

### Technical Guidelines
- Regular cleanup to manage storage
- Monitor system resources
- Keep backups of important data
- Update dependencies regularly

### Legal and Ethical
- Respect TikTok's terms of service
- Don't violate WhatsApp's policies
- Credit original creators when possible
- Use for personal/educational purposes

## Monitoring and Logs

### Status Monitoring
```bash
# Check overall status
TurboRabbit> status

# View configuration
TurboRabbit> config
```

### Log Files
- Application logs: `data/app.log`
- Error logs: `data/error.log`
- Database: `data/turborabbit.db`

## Backup and Recovery

### Backup Important Data
```bash
# Backup database
cp data/turborabbit.db data/turborabbit.db.backup

# Backup configuration
cp config.json config.json.backup
```

### Recovery
```bash
# Restore database
cp data/turborabbit.db.backup data/turborabbit.db

# Reset to defaults
rm data/turborabbit.db
# App will recreate with defaults
```

## Support and Updates

### Getting Help
1. Check this usage guide
2. Review error messages in logs
3. Check GitHub issues
4. Create new issue with details

### Updates
```bash
# Pull latest changes
git pull origin main

# Update dependencies
npm update

# Restart the app
```

## Security Considerations

### Data Privacy
- All data stored locally
- No cloud services used
- User controls all sharing

### Network Security
- Uses HTTPS for TikTok requests
- No sensitive data transmitted
- Rate limiting prevents abuse

### File Security
- Temporary files cleaned automatically
- User permissions respected
- No system-level access required