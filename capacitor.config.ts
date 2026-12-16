import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.rutinflow.app",
  appName: "RutinFlow",
  webDir: "out",
  android: {
    allowMixedContent: true,
    backgroundColor: "#F4F7FB",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
