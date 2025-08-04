const TurboRabbitApp = require('./src/index');
const readline = require('readline');

/**
 * TurboRabbit CLI Interface
 * Provides a command-line interface for interacting with the app
 */
class TurboRabbitCLI {
  constructor() {
    this.app = null;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
  }

  /**
   * Start the CLI
   */
  async start() {
    console.log('🐰 Welcome to TurboRabbit CLI!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    // Initialize the app
    this.app = new TurboRabbitApp({
      autoStart: false // Don't auto-start, let user control
    });

    await this.app.initialize();
    
    this.showHelp();
    this.startCommandLoop();
  }

  /**
   * Show help menu
   */
  showHelp() {
    console.log('\n📋 Available Commands:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  start          - Start the scheduler');
    console.log('  stop           - Stop the scheduler');
    console.log('  status         - Show current status');
    console.log('  keywords       - List active keywords');
    console.log('  add <keyword>  - Add a keyword to monitor');
    console.log('  remove <word>  - Remove a keyword');
    console.log('  search <word>  - Search for videos manually');
    console.log('  cleanup        - Run cleanup tasks');
    console.log('  config         - Show configuration');
    console.log('  help           - Show this help menu');
    console.log('  exit           - Exit the application');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  /**
   * Start the command loop
   */
  startCommandLoop() {
    this.rl.question('TurboRabbit> ', async (input) => {
      await this.handleCommand(input.trim());
      this.startCommandLoop();
    });
  }

  /**
   * Handle user commands
   */
  async handleCommand(input) {
    const [command, ...args] = input.split(' ');
    
    try {
      switch (command.toLowerCase()) {
        case 'start':
          await this.handleStart();
          break;
        
        case 'stop':
          await this.handleStop();
          break;
        
        case 'status':
          await this.handleStatus();
          break;
        
        case 'keywords':
          await this.handleKeywords();
          break;
        
        case 'add':
          await this.handleAddKeyword(args.join(' '));
          break;
        
        case 'remove':
          await this.handleRemoveKeyword(args.join(' '));
          break;
        
        case 'search':
          await this.handleSearch(args.join(' '));
          break;
        
        case 'cleanup':
          await this.handleCleanup();
          break;
        
        case 'config':
          await this.handleConfig();
          break;
        
        case 'help':
          this.showHelp();
          break;
        
        case 'exit':
        case 'quit':
          await this.handleExit();
          break;
        
        default:
          if (input) {
            console.log(`❌ Unknown command: ${command}`);
            console.log('Type "help" to see available commands.');
          }
          break;
      }
    } catch (error) {
      console.error(`❌ Error executing command: ${error.message}`);
    }
  }

  /**
   * Handle start command
   */
  async handleStart() {
    console.log('🚀 Starting TurboRabbit...');
    await this.app.start();
  }

  /**
   * Handle stop command
   */
  async handleStop() {
    console.log('🛑 Stopping TurboRabbit...');
    this.app.scheduler.stop();
    console.log('✅ Scheduler stopped');
  }

  /**
   * Handle status command
   */
  async handleStatus() {
    await this.app.displayStatus();
  }

  /**
   * Handle keywords command
   */
  async handleKeywords() {
    const keywords = await this.app.getKeywords();
    
    if (keywords.length === 0) {
      console.log('📝 No active keywords found');
    } else {
      console.log(`📝 Active Keywords (${keywords.length}):`);
      keywords.forEach((keyword, index) => {
        console.log(`   ${index + 1}. ${keyword}`);
      });
    }
  }

  /**
   * Handle add keyword command
   */
  async handleAddKeyword(keyword) {
    if (!keyword) {
      console.log('❌ Please provide a keyword to add');
      console.log('Usage: add <keyword>');
      return;
    }

    const success = await this.app.addKeyword(keyword);
    if (success) {
      console.log(`✅ Added keyword: ${keyword}`);
    } else {
      console.log(`❌ Failed to add keyword: ${keyword}`);
    }
  }

  /**
   * Handle remove keyword command
   */
  async handleRemoveKeyword(keyword) {
    if (!keyword) {
      console.log('❌ Please provide a keyword to remove');
      console.log('Usage: remove <keyword>');
      return;
    }

    const success = await this.app.removeKeyword(keyword);
    if (success) {
      console.log(`✅ Removed keyword: ${keyword}`);
    } else {
      console.log(`❌ Failed to remove keyword: ${keyword}`);
    }
  }

  /**
   * Handle search command
   */
  async handleSearch(keyword) {
    if (!keyword) {
      console.log('❌ Please provide a keyword to search');
      console.log('Usage: search <keyword>');
      return;
    }

    console.log(`🔍 Searching for videos with keyword: ${keyword}`);
    const result = await this.app.searchVideos(keyword, { count: 10 });
    
    console.log(`📊 Search Results:`);
    console.log(`   Total found: ${result.total}`);
    console.log(`   Unique videos: ${result.unique}`);
    console.log(`   Duplicates filtered: ${result.duplicates}`);
    
    if (result.videos.length > 0) {
      console.log(`\n📹 Videos found:`);
      result.videos.slice(0, 5).forEach((video, index) => {
        console.log(`   ${index + 1}. ${video.title} by ${video.author} (${video.duration}s)`);
      });
      
      if (result.videos.length > 5) {
        console.log(`   ... and ${result.videos.length - 5} more`);
      }
    }
  }

  /**
   * Handle cleanup command
   */
  async handleCleanup() {
    console.log('🧹 Running cleanup...');
    const result = await this.app.cleanup();
    console.log(`✅ Cleanup completed:`);
    console.log(`   Files deleted: ${result.filesDeleted}`);
    console.log(`   Space freed: ${result.formattedSpaceFreed}`);
  }

  /**
   * Handle config command
   */
  async handleConfig() {
    const config = this.app.getConfig();
    
    console.log('⚙️ Current Configuration:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`App Config:`);
    console.log(`  Auto Start: ${config.app.autoStart}`);
    console.log(`  Default Keywords: ${config.app.defaultKeywords.join(', ')}`);
    
    console.log(`\nScheduler Config:`);
    console.log(`  Search Interval: ${config.scheduler.searchInterval}`);
    console.log(`  Post Interval: ${config.scheduler.postInterval}`);
    console.log(`  Max Videos per Search: ${config.scheduler.maxVideosPerSearch}`);
    console.log(`  Max Posts per Interval: ${config.scheduler.maxPostsPerInterval}`);
    
    console.log(`\nWhatsApp Config:`);
    console.log(`  Max Status Duration: ${config.whatsapp.maxStatusDuration}s`);
    console.log(`  Max File Size: ${config.whatsapp.formattedMaxFileSize}`);
    console.log(`  Supported Formats: ${config.whatsapp.supportedFormats.join(', ')}`);
    
    console.log(`\nFile Manager Config:`);
    console.log(`  Max Storage Size: ${this.app.fileManager.formatFileSize(config.fileManager.maxStorageSize)}`);
    console.log(`  Max File Age: ${Math.round(config.fileManager.maxFileAge / (24 * 60 * 60 * 1000))} days`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  }

  /**
   * Handle exit command
   */
  async handleExit() {
    console.log('👋 Shutting down TurboRabbit...');
    await this.app.stop();
    this.rl.close();
    process.exit(0);
  }
}

// Start the CLI if this file is run directly
if (require.main === module) {
  const cli = new TurboRabbitCLI();
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\n🛑 Received interrupt signal...');
    await cli.handleExit();
  });

  cli.start().catch(error => {
    console.error('❌ Failed to start TurboRabbit CLI:', error.message);
    process.exit(1);
  });
}

module.exports = TurboRabbitCLI;