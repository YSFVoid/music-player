import React, { useState, useCallback } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { LibraryProvider } from './src/context/LibraryContext';
import { AudioProvider, useAudio } from './src/context/AudioContext';
import { SettingsProvider, useSettings } from './src/context/SettingsContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { MiniPlayer } from './src/components/MiniPlayer';
import { FullPlayer } from './src/components/FullPlayer';
import { SettingsModal } from './src/components/SettingsModal';
import { LiquidGlassTabBar, TabName } from './src/components/LiquidGlassTabBar';
import { THEME } from './src/constants/theme';

function MainApp() {
  const [activeTab, setActiveTab] = useState<TabName>('home');
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const { currentTrack } = useAudio();
  const { settingsVisible, closeSettings, gradientColors } = useSettings();
  const insets = useSafeAreaInsets();

  const hasMiniPlayer = currentTrack !== null;
  const tabBarBottom = Math.max(insets.bottom, 12);
  const floatingNavClearance = tabBarBottom + 64 + 12;
  const miniPlayerHeight = hasMiniPlayer ? 68 : 0;

  const handleTabPress = useCallback((tab: TabName) => {
    setActiveTab(tab);
  }, []);

  const handleNavigateToSearch = useCallback(() => {
    setActiveTab('search');
  }, []);

  const handleExpandPlayer = useCallback(() => {
    setIsPlayerExpanded(true);
  }, []);

  const handleClosePlayer = useCallback(() => {
    setIsPlayerExpanded(false);
  }, []);

  const renderScreen = () => {
    switch (activeTab) {
      case 'home':
        return <HomeScreen onNavigateToSearch={handleNavigateToSearch} />;
      case 'search':
        return <SearchScreen />;
      case 'library':
        return <LibraryScreen />;
      default:
        return null;
    }
  };

  return (
    <LinearGradient colors={gradientColors} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Screen Content */}
      <View
        style={[
          styles.screenContainer,
          { paddingBottom: floatingNavClearance + miniPlayerHeight },
        ]}
      >
        {renderScreen()}
      </View>

      {/* Mini Player (floating above Liquid Glass nav bar) */}
      {hasMiniPlayer && (
        <View
          style={[
            styles.miniPlayerContainer,
            { bottom: floatingNavClearance },
          ]}
        >
          <MiniPlayer onExpand={handleExpandPlayer} />
        </View>
      )}

      {/* Floating Liquid Glass Pill Nav Bar */}
      <LiquidGlassTabBar activeTab={activeTab} onTabPress={handleTabPress} />

      {/* Lazy-mounted Full Screen Player Modal */}
      {isPlayerExpanded && (
        <FullPlayer
          visible={isPlayerExpanded}
          onClose={handleClosePlayer}
        />
      )}

      {/* Lazy-mounted Global Settings Modal */}
      {settingsVisible && (
        <SettingsModal
          visible={settingsVisible}
          onClose={closeSettings}
        />
      )}
    </LinearGradient>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <LibraryProvider>
        <AudioProvider>
          <SettingsProvider>
            <MainApp />
          </SettingsProvider>
        </AudioProvider>
      </LibraryProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  screenContainer: {
    flex: 1,
  },
  miniPlayerContainer: {
    position: 'absolute',
    left: 18,
    right: 18,
    zIndex: 15,
  },
});
