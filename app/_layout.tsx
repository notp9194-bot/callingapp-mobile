import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import messaging from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";

SplashScreen.preventAutoHideAsync();

// Background message handler — MUST be registered at module top-level,
// outside any component. Fires when app is in background or quit.
if (Platform.OS !== "web") {
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log("[FCM] Background message:", remoteMessage);
    const title =
      remoteMessage.notification?.title ??
      remoteMessage.data?.title?.toString() ??
      "New message";
    const body =
      remoteMessage.notification?.body ??
      remoteMessage.data?.body?.toString() ??
      "";
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: remoteMessage.data ?? {},
          sound: "default",
        },
        trigger: null,
      });
    } catch (e) {
      console.warn("[FCM] Failed to display background notification", e);
    }
  });
}

// Foreground notification handler — show heads-up even when app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowAlert: true,
  }),
});

const queryClient = new QueryClient();

async function setupAndroidChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Default",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF3CAC",
    sound: "default",
  });
}

async function requestPermissionAndGetToken() {
  if (Platform.OS === "web") return;
  try {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    if (!enabled) {
      console.log("[FCM] Permission denied");
      return;
    }
    if (Platform.OS === "android") {
      await Notifications.requestPermissionsAsync();
    }
    await messaging().registerDeviceForRemoteMessages();
    const token = await messaging().getToken();
    console.log("[FCM] Device Token:", token);
  } catch (e) {
    console.warn("[FCM] setup error", e);
  }
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    setupAndroidChannel();
    requestPermissionAndGetToken();

    if (Platform.OS === "web") return;

    // Foreground messages → display via expo-notifications
    const unsubMessage = messaging().onMessage(async (remoteMessage) => {
      console.log("[FCM] Foreground message:", remoteMessage);
      const title =
        remoteMessage.notification?.title ??
        remoteMessage.data?.title?.toString() ??
        "New message";
      const body =
        remoteMessage.notification?.body ??
        remoteMessage.data?.body?.toString() ??
        "";
      await Notifications.scheduleNotificationAsync({
        content: { title, body, data: remoteMessage.data ?? {}, sound: "default" },
        trigger: null,
      });
    });

    const unsubTokenRefresh = messaging().onTokenRefresh((token) => {
      console.log("[FCM] Token refreshed:", token);
    });

    const unsubOpened = messaging().onNotificationOpenedApp((remoteMessage) => {
      console.log("[FCM] Notification opened from background:", remoteMessage);
    });

    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) {
          console.log("[FCM] App opened from quit by notification:", remoteMessage);
        }
      });

    return () => {
      unsubMessage();
      unsubTokenRefresh();
      unsubOpened();
    };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <RootLayoutNav />
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
