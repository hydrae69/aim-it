import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.fitbharat.app",
  appName: "FitBharat",
  webDir: "dist/public",
  server: {
    url: "https://aim-it-bay.vercel.app",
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
