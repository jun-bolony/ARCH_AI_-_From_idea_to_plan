import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // v0.15.4: force a single React instance across the entire bundle.
  //
  // Vite can pull in two copies of React when a transitive dependency
  // declares react as a peerDependency and does not resolve it to the
  // same version as the app. When that happens, react-dom and the
  // app's own components (e.g. ChatPage) end up referencing different
  // React instances, and every hook call in the component that landed
  // on the "wrong" instance throws "Invalid hook call" (minified in
  // production as React error #321). Deduplicating react and
  // react-dom guarantees that every import resolves to the same
  // module, which removes the class of errors entirely.
  //
  // This must stay in sync with the react / react-dom versions
  // declared in package.json: dedupe only resolves the resolution
  // target, it does not unify mismatched major versions.
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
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