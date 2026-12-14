import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aicompagnion.today',
  appName: 'AI Compagnion Today',
  webDir: 'dist',
  android: { backgroundColor: '#0f0f14' },
  plugins: {
    CapacitorHttp: { enabled: true },
    LocalNotifications: { smallIcon: 'ic_stat_icon', iconColor: '#ff4f81' },
  },
};

export default config;
