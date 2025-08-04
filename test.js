const TurboRabbitApp = require('./src/index');
const path = require('path');

/**
 * TurboRabbit Test Suite
 * Basic tests to verify the app functionality
 */
async function runTests() {
  console.log('🧪 Running TurboRabbit Tests...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  let passedTests = 0;
  let totalTests = 0;

  /**
   * Test helper function
   */
  const test = async (name, testFn) => {
    totalTests++;
    try {
      console.log(`\n🔍 Testing: ${name}`);
      await testFn();
      console.log(`✅ PASSED: ${name}`);
      passedTests++;
    } catch (error) {
      console.log(`❌ FAILED: ${name}`);
      console.log(`   Error: ${error.message}`);
    }
  };

  // Test 1: App Initialization
  await test('App Initialization', async () => {
    const app = new TurboRabbitApp({
      autoStart: false,
      defaultKeywords: ['test']
    });

    if (!app) {
      throw new Error('Failed to create TurboRabbit app instance');
    }

    await app.initialize();
    
    if (!app.isInitialized) {
      throw new Error('App not properly initialized');
    }
  });

  // Test 2: Database Operations
  await test('Database Operations', async () => {
    const Database = require('./src/utils/database');
    const db = new Database(':memory:'); // Use in-memory database for testing
    
    await db.initialize();
    
    // Test setting and getting values
    await db.setSetting('test_key', 'test_value');
    const value = await db.getSetting('test_key');
    
    if (value !== 'test_value') {
      throw new Error('Database setting/getting failed');
    }
    
    db.close();
  });

  // Test 3: Video Model
  await test('Video Model', async () => {
    const Video = require('./src/models/Video');
    
    const video = new Video({
      tiktokId: 'test123',
      title: 'Test Video',
      author: 'testuser',
      duration: 45,
      url: 'https://test.com/video',
      keywords: ['test']
    });

    if (!video.isValid()) {
      throw new Error('Video model validation failed');
    }

    if (!video.needsSplitting()) {
      throw new Error('Video splitting check failed');
    }

    if (video.getSegmentCount() !== 2) {
      throw new Error('Segment count calculation failed');
    }
  });

  // Test 4: File Manager
  await test('File Manager', async () => {
    const FileManager = require('./src/utils/fileManager');
    const fileManager = new FileManager({
      baseDir: path.join(__dirname, 'test_data')
    });

    const safeFilename = fileManager.getSafeFilename('Test File!@#$%^&*()');
    if (safeFilename !== 'Test_File') {
      throw new Error('Filename sanitization failed');
    }

    const formattedSize = fileManager.formatFileSize(1024 * 1024);
    if (formattedSize !== '1 MB') {
      throw new Error('File size formatting failed');
    }
  });

  // Test 5: Duplicate Checker
  await test('Duplicate Checker', async () => {
    const Database = require('./src/utils/database');
    const DuplicateChecker = require('./src/utils/duplicateChecker');
    
    const db = new Database(':memory:');
    await db.initialize();
    
    const duplicateChecker = new DuplicateChecker(db);
    
    // Test text similarity
    const similarity = duplicateChecker.calculateTextSimilarity(
      'funny cat video',
      'funny cat video compilation'
    );
    
    if (similarity < 0.5) {
      throw new Error('Text similarity calculation failed');
    }
    
    db.close();
  });

  // Test 6: TikTok Service
  await test('TikTok Service', async () => {
    const TikTokService = require('./src/services/tiktokService');
    const tiktokService = new TikTokService();

    // Test URL validation
    const validUrl = tiktokService.isValidTikTokUrl('https://www.tiktok.com/@user/video/123456');
    if (!validUrl) {
      throw new Error('TikTok URL validation failed');
    }

    // Test video ID extraction
    const videoId = tiktokService.extractVideoId('https://www.tiktok.com/@user/video/123456');
    if (videoId !== '123456') {
      throw new Error('Video ID extraction failed');
    }
  });

  // Test 7: WhatsApp Service
  await test('WhatsApp Service', async () => {
    const WhatsAppService = require('./src/services/whatsappService');
    const whatsappService = new WhatsAppService();

    const config = whatsappService.getConfig();
    if (!config.maxStatusDuration || !config.maxFileSize) {
      throw new Error('WhatsApp service configuration invalid');
    }

    // Test caption generation
    const caption = whatsappService.generateDefaultCaption();
    if (!caption || caption.length === 0) {
      throw new Error('Caption generation failed');
    }
  });

  // Test 8: Configuration Loading
  await test('Configuration Loading', async () => {
    const fs = require('fs');
    const configPath = path.join(__dirname, 'config.json');
    
    if (!fs.existsSync(configPath)) {
      throw new Error('Configuration file not found');
    }

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    
    if (!config.app || !config.scheduler || !config.tiktok) {
      throw new Error('Configuration structure invalid');
    }
  });

  // Test 9: Scheduler Service (Basic)
  await test('Scheduler Service Basic', async () => {
    const SchedulerService = require('./src/services/schedulerService');
    const Database = require('./src/utils/database');
    
    const db = new Database(':memory:');
    await db.initialize();
    
    const scheduler = new SchedulerService({
      database: db,
      searchInterval: '*/5 * * * * *', // Every 5 seconds for testing
      postInterval: '*/10 * * * * *'   // Every 10 seconds for testing
    });

    const status = scheduler.getStatus();
    if (status.isRunning) {
      throw new Error('Scheduler should not be running initially');
    }
    
    db.close();
  });

  // Test 10: Error Handling
  await test('Error Handling', async () => {
    const Video = require('./src/models/Video');
    
    // Test invalid video creation
    const invalidVideo = new Video({
      // Missing required fields
      title: 'Test'
    });

    if (invalidVideo.isValid()) {
      throw new Error('Invalid video should not pass validation');
    }
  });

  // Print test results
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`🧪 Test Results: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 All tests passed! TurboRabbit is ready to go!');
    return true;
  } else {
    console.log(`❌ ${totalTests - passedTests} tests failed. Please check the errors above.`);
    return false;
  }
}

/**
 * Integration test - Test the full workflow
 */
async function runIntegrationTest() {
  console.log('\n🔄 Running Integration Test...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  try {
    const app = new TurboRabbitApp({
      autoStart: false,
      defaultKeywords: ['test', 'integration']
    });

    // Initialize app
    console.log('1. Initializing app...');
    await app.initialize();

    // Add a keyword
    console.log('2. Adding keyword...');
    await app.addKeyword('integration_test');

    // Get keywords
    console.log('3. Getting keywords...');
    const keywords = await app.getKeywords();
    console.log(`   Found keywords: ${keywords.join(', ')}`);

    // Get status
    console.log('4. Getting status...');
    const status = await app.getStatus();
    console.log(`   App initialized: ${status.isInitialized}`);

    // Cleanup
    console.log('5. Running cleanup...');
    await app.cleanup();

    // Stop app
    console.log('6. Stopping app...');
    await app.stop();

    console.log('✅ Integration test completed successfully!');
    return true;

  } catch (error) {
    console.log(`❌ Integration test failed: ${error.message}`);
    return false;
  }
}

/**
 * Performance test - Test app performance
 */
async function runPerformanceTest() {
  console.log('\n⚡ Running Performance Test...');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const startTime = Date.now();

  try {
    const app = new TurboRabbitApp({
      autoStart: false
    });

    // Test initialization time
    const initStart = Date.now();
    await app.initialize();
    const initTime = Date.now() - initStart;
    console.log(`✅ Initialization time: ${initTime}ms`);

    // Test database operations
    const dbStart = Date.now();
    for (let i = 0; i < 100; i++) {
      await app.addKeyword(`test_keyword_${i}`);
    }
    const dbTime = Date.now() - dbStart;
    console.log(`✅ 100 database operations: ${dbTime}ms (${dbTime/100}ms avg)`);

    // Test memory usage (basic)
    const memUsage = process.memoryUsage();
    console.log(`✅ Memory usage: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`);

    await app.stop();

    const totalTime = Date.now() - startTime;
    console.log(`✅ Total performance test time: ${totalTime}ms`);

    return true;

  } catch (error) {
    console.log(`❌ Performance test failed: ${error.message}`);
    return false;
  }
}

// Run all tests
async function main() {
  console.log('🐰 TurboRabbit Test Suite');
  console.log('========================\n');

  const unitTestsPass = await runTests();
  const integrationTestPass = await runIntegrationTest();
  const performanceTestPass = await runPerformanceTest();

  console.log('\n📊 Final Results:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`Unit Tests: ${unitTestsPass ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Integration Test: ${integrationTestPass ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Performance Test: ${performanceTestPass ? '✅ PASS' : '❌ FAIL'}`);

  if (unitTestsPass && integrationTestPass && performanceTestPass) {
    console.log('\n🎉 All tests passed! TurboRabbit is ready for production!');
    process.exit(0);
  } else {
    console.log('\n❌ Some tests failed. Please review and fix the issues.');
    process.exit(1);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  main().catch(error => {
    console.error('❌ Test suite failed:', error.message);
    process.exit(1);
  });
}

module.exports = {
  runTests,
  runIntegrationTest,
  runPerformanceTest
};