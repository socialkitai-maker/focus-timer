import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { RootTabParamList } from './src/types';
import { colors, getPhaseColors } from './src/theme';
import { useFocusTimer } from './src/hooks/useFocusTimer';
import { TimerScreen } from './src/screens/TimerScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator<RootTabParamList>();

export default function App() {
  const timer = useFocusTimer();
  const activeColor = getPhaseColors(timer.timerState.phase).accent;

  if (!timer.isHydrated) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.work.accent} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: activeColor,
            tabBarInactiveTintColor: colors.textTertiary,
            tabBarStyle: styles.tabBar,
            tabBarLabelStyle: styles.tabBarLabel,
            tabBarIcon: ({ focused, color, size }) => {
              let iconName: keyof typeof Ionicons.glyphMap;
              if (route.name === 'Timer') {
                iconName = focused ? 'timer' : 'timer-outline';
              } else if (route.name === 'History') {
                iconName = focused ? 'time' : 'time-outline';
              } else {
                iconName = focused ? 'options' : 'options-outline';
              }
              return <Ionicons name={iconName} size={size} color={color} />;
            },
          })}
        >
          <Tab.Screen name="Timer">
            {({ navigation }) => (
              <TimerScreen
                phase={timer.timerState.phase}
                cycleState={timer.cycleState}
                remainingSeconds={timer.remainingSeconds}
                durationSeconds={timer.timerState.durationSeconds}
                progress={timer.progress}
                completedWorkCount={timer.timerState.completedWorkCount}
                permissionState={timer.permissionState}
                lastCatchUpSummary={timer.lastCatchUpSummary}
                onDismissCatchUpSummary={timer.dismissCatchUpSummary}
                onStart={() => void timer.start()}
                onPause={() => void timer.pause()}
                onResume={() => void timer.resume()}
                onReset={() => void timer.reset()}
                onSkip={() => void timer.skip()}
                onOpenSettings={() => navigation.navigate('Settings')}
              />
            )}
          </Tab.Screen>

          <Tab.Screen name="History">
            {() => (
              <HistoryScreen
                history={timer.history}
                onClearHistory={() => void timer.clearHistory()}
              />
            )}
          </Tab.Screen>

          <Tab.Screen name="Settings">
            {() => (
              <SettingsScreen
                durations={timer.durations}
                cycleState={timer.cycleState}
                permissionState={timer.permissionState}
                onUpdateDurations={(next) => void timer.updateDurations(next)}
                onRequestNotifications={() => void timer.requestNotifications()}
              />
            )}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabBarLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
