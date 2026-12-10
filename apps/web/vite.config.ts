import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

import { pwaPlugin } from './pwaPlugin.ts';

export default defineConfig({
  plugins: [vue(), pwaPlugin()],
  test: {
    name: 'web',
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.tz.test.ts', '**/node_modules/**'],
  },
});
