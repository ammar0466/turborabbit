# TurboRabbit App

An automated app that searches TikTok for videos based on keywords, downloads them, processes them for WhatsApp Status compatibility, and facilitates easy sharing.

## Features

- **Keyword-based TikTok Search**: Search for videos using custom keywords
- **Smart Download Management**: Avoid duplicates with intelligent tracking
- **Video Processing**: Automatically split videos >30s for WhatsApp Status
- **WhatsApp Integration**: Easy sharing via native WhatsApp intents
- **History Tracking**: Keep logs of all posted videos
- **Scheduling**: Background processing and scheduling capabilities

## Architecture

### Mobile App Approach (Recommended)
- **Platform**: Android (primary), iOS (future)
- **Framework**: React Native with native modules
- **Video Processing**: FFmpeg integration
- **Storage**: SQLite for local data management
- **Sharing**: Native WhatsApp share intents

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd turborabbit-app

# Install dependencies
npm install

# For Android development
npm run android

# For development with hot reload
npm run dev
```

## Project Structure

```
turborabbit-app/
├── src/
│   ├── services/          # Core business logic
│   │   ├── tiktokService.js
│   │   ├── videoProcessor.js
│   │   ├── whatsappService.js
│   │   └── schedulerService.js
│   ├── utils/             # Utility functions
│   │   ├── database.js
│   │   ├── fileManager.js
│   │   └── duplicateChecker.js
│   ├── models/            # Data models
│   │   ├── Video.js
│   │   └── PostHistory.js
│   ├── components/        # UI components
│   └── index.js          # Main entry point
├── android/              # Android-specific code
├── assets/               # Static assets
└── package.json
```

## Key Components

### 1. TikTok Service
- Search videos by keywords
- Extract video metadata
- Handle rate limiting and API restrictions

### 2. Video Processor
- Download videos from TikTok
- Split videos into 30-second segments
- Optimize for WhatsApp Status format

### 3. Duplicate Checker
- Track video IDs with 1-week window
- Prevent reposting of same content

### 4. WhatsApp Integration
- Native share intent integration
- Status-specific formatting

### 5. Scheduler
- Background task management
- Automated posting workflows

## Usage

1. **Set Keywords**: Input search terms for TikTok content
2. **Configure Settings**: Set posting frequency and preferences
3. **Start Monitoring**: App searches and processes videos automatically
4. **Review & Post**: Confirm posts to WhatsApp Status

## Technical Considerations

### Android Implementation
- Uses React Native for cross-platform compatibility
- FFmpeg for video processing
- SQLite for local data storage
- Background services for scheduling

### WhatsApp Integration
- Utilizes Android's share intent system
- No direct API access (safer approach)
- User confirmation required for each post

### Video Processing
- Automatic splitting for >30s videos
- Quality optimization for mobile sharing
- Efficient storage management

## Future Enhancements

- **Multi-platform Support**: Facebook, Instagram Stories
- **Advanced Scheduling**: Time-based posting strategies
- **Content Filtering**: AI-based content quality assessment
- **Analytics**: Performance tracking and insights

## Security & Compliance

- No WhatsApp API violations
- User-controlled posting process
- Local data storage (privacy-focused)
- Respects platform rate limits

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and feature requests, please create an issue in the repository.