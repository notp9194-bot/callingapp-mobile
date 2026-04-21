import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

const HTML_MODULE = require("../assets/web/index.html");

export default function HomeScreen() {
  const [htmlSource, setHtmlSource] = useState<{ uri: string } | null>(null);
  const webRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const asset = Asset.fromModule(HTML_MODULE);
        await asset.downloadAsync();
        let uri = asset.localUri ?? asset.uri;

        // On Android, for full WebView functionality (localStorage, fetch, etc.)
        // we need a file:// URI. Copy from cache if needed.
        if (Platform.OS === "android" && uri && !uri.startsWith("file://")) {
          const dest = `${FileSystem.documentDirectory}index.html`;
          try {
            await FileSystem.copyAsync({ from: uri, to: dest });
            uri = dest;
          } catch {
            // ignore — use original URI
          }
        }

        if (!cancelled && uri) setHtmlSource({ uri });
      } catch (e) {
        console.warn("Failed to load HTML asset", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBackRef.current && webRef.current) {
        webRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  const onMessage = (e: WebViewMessageEvent) => {
    console.log("[WebView Message]", e.nativeEvent.data);
  };

  const injectedJS = `
    window.isNativeApp = true;
    true;
  `;

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor="#0a0a14" translucent={false} />
      {htmlSource ? (
        <WebView
          ref={webRef}
          source={htmlSource}
          originWhitelist={["*"]}
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          domStorageEnabled
          javaScriptEnabled
          mixedContentMode="always"
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          setSupportMultipleWindows={false}
          style={styles.webview}
          onMessage={onMessage}
          injectedJavaScriptBeforeContentLoaded={injectedJS}
          onNavigationStateChange={(nav) => {
            canGoBackRef.current = nav.canGoBack;
          }}
        />
      ) : (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#FF3CAC" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0a0a14" },
  webview: { flex: 1, backgroundColor: "#0a0a14" },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0a0a14",
  },
});
