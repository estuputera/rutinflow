import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.rutinflow.app",
  appName: "RutinFlow",
  webDir: "out",
  android: {
    allowMixedContent: false,
    backgroundColor: "#F4F7FB",
  },
  server: {
    // Auto-update langsung dari Vercel — cukup install APK 1x selamanya
    url: "https://rutinflowapp.vercel.app",
    androidScheme: "https",
    cleartext: false,
  },
};

export default config;
