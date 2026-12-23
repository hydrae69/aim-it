import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.fitbharat.app",
  appName: "FitBharat",
  webDir: "dist/public",
  server: {
    androidScheme: "https",
    iosScheme: "capacitor",
  },
  plugins: {
    CapacitorHttp: {
      enabled: false,
    },
  },
};

export default config;
