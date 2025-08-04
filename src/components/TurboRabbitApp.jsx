import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
  ActivityIndicator
} from 'react-native';
import { Share } from 'react-native';

/**
 * TurboRabbit Main Component
 * React Native interface for the TurboRabbit app
 */
const TurboRabbitApp = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [keywords, setKeywords] = useState([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pendingVideos, setPendingVideos] = useState([]);

  // Initialize app on component mount
  useEffect(() => {
    initializeApp();
    loadStats();
    loadKeywords();
    loadPendingVideos();
  }, []);

  /**
   * Initialize the TurboRabbit app
   */
  const initializeApp = async () => {
    try {
      setLoading(true);
      // This would call the native module to initialize the app
      // const result = await TurboRabbitNative.initialize();
      console.log('TurboRabbit initialized');
    } catch (error) {
      Alert.alert('Error', 'Failed to initialize TurboRabbit: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Load app statistics
   */
  const loadStats = async () => {
    try {
      // Mock stats - in real app, this would come from native module
      const mockStats = {
        totalVideos: 45,
        processedVideos: 38,
        successfulPosts: 32,
        pendingPosts: 6,
        activeKeywords: 5,
        storageUsed: '2.3 GB',
        storagePercent: 46
      };
      setStats(mockStats);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  /**
   * Load active keywords
   */
  const loadKeywords = async () => {
    try {
      // Mock keywords - in real app, this would come from native module
      const mockKeywords = ['viral', 'funny', 'dance', 'comedy', 'trending'];
      setKeywords(mockKeywords);
    } catch (error) {
      console.error('Error loading keywords:', error);
    }
  };

  /**
   * Load pending videos ready for sharing
   */
  const loadPendingVideos = async () => {
    try {
      // Mock pending videos
      const mockVideos = [
        {
          id: 1,
          title: 'Funny Cat Video',
          author: '@catlovers',
          duration: 25,
          segments: 1,
          thumbnail: 'https://example.com/thumb1.jpg'
        },
        {
          id: 2,
          title: 'Dance Challenge',
          author: '@dancer123',
          duration: 45,
          segments: 2,
          thumbnail: 'https://example.com/thumb2.jpg'
        }
      ];
      setPendingVideos(mockVideos);
    } catch (error) {
      console.error('Error loading pending videos:', error);
    }
  };

  /**
   * Toggle scheduler on/off
   */
  const toggleScheduler = async () => {
    try {
      setLoading(true);
      if (isRunning) {
        // Stop scheduler
        // await TurboRabbitNative.stopScheduler();
        setIsRunning(false);
        Alert.alert('Success', 'Scheduler stopped');
      } else {
        // Start scheduler
        // await TurboRabbitNative.startScheduler();
        setIsRunning(true);
        Alert.alert('Success', 'Scheduler started');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle scheduler: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Add new keyword
   */
  const addKeyword = async () => {
    if (!newKeyword.trim()) {
      Alert.alert('Error', 'Please enter a keyword');
      return;
    }

    if (keywords.includes(newKeyword.trim())) {
      Alert.alert('Error', 'Keyword already exists');
      return;
    }

    try {
      // await TurboRabbitNative.addKeyword(newKeyword.trim());
      setKeywords([...keywords, newKeyword.trim()]);
      setNewKeyword('');
      Alert.alert('Success', `Added keyword: ${newKeyword.trim()}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to add keyword: ' + error.message);
    }
  };

  /**
   * Remove keyword
   */
  const removeKeyword = async (keyword) => {
    Alert.alert(
      'Confirm',
      `Remove keyword "${keyword}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              // await TurboRabbitNative.removeKeyword(keyword);
              setKeywords(keywords.filter(k => k !== keyword));
              Alert.alert('Success', `Removed keyword: ${keyword}`);
            } catch (error) {
              Alert.alert('Error', 'Failed to remove keyword: ' + error.message);
            }
          }
        }
      ]
    );
  };

  /**
   * Share video to WhatsApp Status
   */
  const shareToWhatsApp = async (video) => {
    try {
      Alert.alert(
        'Share to WhatsApp',
        `Share "${video.title}" to WhatsApp Status?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Share',
            onPress: async () => {
              try {
                // In real app, this would use native WhatsApp sharing
                await Share.share({
                  title: video.title,
                  message: `Check out this video: ${video.title} by ${video.author}`,
                  url: 'file://path/to/video.mp4' // Would be actual video path
                });
                
                // Remove from pending list after sharing
                setPendingVideos(pendingVideos.filter(v => v.id !== video.id));
                Alert.alert('Success', 'Video shared to WhatsApp!');
              } catch (error) {
                Alert.alert('Error', 'Failed to share video: ' + error.message);
              }
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to prepare video for sharing: ' + error.message);
    }
  };

  /**
   * Manual search for videos
   */
  const searchVideos = async () => {
    Alert.prompt(
      'Search Videos',
      'Enter keyword to search:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Search',
          onPress: async (keyword) => {
            if (keyword) {
              try {
                setLoading(true);
                // await TurboRabbitNative.searchVideos(keyword);
                Alert.alert('Success', `Searching for videos with keyword: ${keyword}`);
                // Refresh pending videos after search
                setTimeout(loadPendingVideos, 2000);
              } catch (error) {
                Alert.alert('Error', 'Search failed: ' + error.message);
              } finally {
                setLoading(false);
              }
            }
          }
        }
      ]
    );
  };

  if (loading && !stats) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B6B" />
        <Text style={styles.loadingText}>Loading TurboRabbit...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🐰 TurboRabbit</Text>
        <Text style={styles.subtitle}>TikTok to WhatsApp Status</Text>
      </View>

      {/* Status Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Status</Text>
          <View style={styles.statusIndicator}>
            <View style={[styles.statusDot, { backgroundColor: isRunning ? '#4CAF50' : '#FF5722' }]} />
            <Text style={styles.statusText}>{isRunning ? 'Running' : 'Stopped'}</Text>
          </View>
        </View>
        
        <TouchableOpacity style={styles.toggleButton} onPress={toggleScheduler} disabled={loading}>
          <Text style={styles.toggleButtonText}>
            {loading ? 'Please wait...' : (isRunning ? 'Stop Scheduler' : 'Start Scheduler')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Stats Card */}
      {stats && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.totalVideos}</Text>
              <Text style={styles.statLabel}>Total Videos</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.successfulPosts}</Text>
              <Text style={styles.statLabel}>Posted</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.pendingPosts}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.activeKeywords}</Text>
              <Text style={styles.statLabel}>Keywords</Text>
            </View>
          </View>
          <View style={styles.storageInfo}>
            <Text style={styles.storageText}>Storage: {stats.storageUsed} ({stats.storagePercent}%)</Text>
            <View style={styles.storageBar}>
              <View style={[styles.storageProgress, { width: `${stats.storagePercent}%` }]} />
            </View>
          </View>
        </View>
      )}

      {/* Keywords Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Keywords</Text>
        <View style={styles.keywordInput}>
          <TextInput
            style={styles.textInput}
            placeholder="Add new keyword..."
            value={newKeyword}
            onChangeText={setNewKeyword}
            onSubmitEditing={addKeyword}
          />
          <TouchableOpacity style={styles.addButton} onPress={addKeyword}>
            <Text style={styles.addButtonText}>Add</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.keywordList}>
          {keywords.map((keyword, index) => (
            <TouchableOpacity
              key={index}
              style={styles.keywordTag}
              onPress={() => removeKeyword(keyword)}
            >
              <Text style={styles.keywordText}>{keyword}</Text>
              <Text style={styles.removeX}>×</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Pending Videos Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Ready to Share</Text>
          <TouchableOpacity style={styles.searchButton} onPress={searchVideos}>
            <Text style={styles.searchButtonText}>🔍 Search</Text>
          </TouchableOpacity>
        </View>
        
        {pendingVideos.length === 0 ? (
          <Text style={styles.emptyText}>No videos ready to share</Text>
        ) : (
          pendingVideos.map((video) => (
            <View key={video.id} style={styles.videoItem}>
              <View style={styles.videoInfo}>
                <Text style={styles.videoTitle}>{video.title}</Text>
                <Text style={styles.videoAuthor}>{video.author}</Text>
                <Text style={styles.videoDetails}>
                  {video.duration}s • {video.segments} segment{video.segments > 1 ? 's' : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.shareButton}
                onPress={() => shareToWhatsApp(video)}
              >
                <Text style={styles.shareButtonText}>Share</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity style={styles.actionButton} onPress={loadStats}>
          <Text style={styles.actionButtonText}>Refresh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={() => Alert.alert('Cleanup', 'Cleanup completed!')}>
          <Text style={styles.actionButtonText}>Cleanup</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#FF6B6B',
    padding: 20,
    paddingTop: 50,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
  },
  subtitle: {
    fontSize: 16,
    color: 'white',
    opacity: 0.9,
    marginTop: 5,
  },
  card: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#666',
  },
  toggleButton: {
    backgroundColor: '#FF6B6B',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF6B6B',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  storageInfo: {
    marginTop: 10,
  },
  storageText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  storageBar: {
    height: 6,
    backgroundColor: '#e0e0e0',
    borderRadius: 3,
  },
  storageProgress: {
    height: '100%',
    backgroundColor: '#FF6B6B',
    borderRadius: 3,
  },
  keywordInput: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    marginRight: 10,
  },
  addButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
  },
  addButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  keywordList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  keywordTag: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    margin: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  keywordText: {
    color: '#1976d2',
    marginRight: 8,
  },
  removeX: {
    color: '#1976d2',
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  searchButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    fontStyle: 'italic',
    padding: 20,
  },
  videoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  videoInfo: {
    flex: 1,
  },
  videoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  videoAuthor: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  videoDetails: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  shareButton: {
    backgroundColor: '#25D366',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 6,
  },
  shareButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    margin: 15,
    marginBottom: 30,
  },
  actionButton: {
    backgroundColor: '#666',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
  },
  actionButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
});

export default TurboRabbitApp;