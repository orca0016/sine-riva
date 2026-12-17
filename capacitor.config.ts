import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.cineriva.mobile",
  appName: "سینه‌ریوا",
  webDir: "out",
  android: {
    allowMixedContent: false,
    backgroundColor: "#0b0c0e",
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_notify",
      iconColor: "#d7ff63",
      sound: "notify.wav",
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0b0c0e",
    },
  },
};

export default config;
