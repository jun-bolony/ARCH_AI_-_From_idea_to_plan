import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        // Structured AI plans can take 60+ seconds to generate (large
        // JSON, max_tokens: 8192). Increase the dev proxy timeouts so
        // the SSE stream is not cut off early and the frontend does not
        // reissue the POST request, which previously multiplied the
        // number of upstream calls to Google.
        timeout: 120000,
        proxyTimeout: 120000,
      },
    },
  },
});