import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// v0.15.4: ESM-safe __dirname replacement.
// Vite 6+ loads .ts config files as ESM by default, so the classic
// CJS __dirname global is not available. fileURLToPath +
// path.dirname rebuilds the same value from import.meta.url.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  // v0.15.4: force a single React module graph across every chunk.
  //
  // Background: React error #321 ("Invalid hook call") persisted
  // after resolve.dedupe was added. `npm ls react react-dom`
  // confirmed a single copy of react@19.3.0 and react-dom@19.3.0
  // (everything deduped), so the duplicate-instance cause was ruled
  // out at the package level. The remaining cause is Rollup's code
  // splitting: ChatPage is loaded via React.lazy, so it lives in its
  // own chunk. When a module inside that chunk imports "react" and a
  // module in the main chunk also imports "react", Rollup can walk
  // two different resolution paths (package.json "exports" field vs
  // legacy "main" field) and emit two copies of ReactSharedInternals
  // — the exact state that throws #321 on the first useState call
  // inside ChatPage.
  //
  // Fix: alias every React entry point to its absolute path. Because
  // Vite applies resolve.alias to both static and dynamic imports
  // (including React.lazy()), both chunks are forced through the same
  // filesystem path, and Rollup deduplicates them into a single
  // module. resolve.dedupe is kept as a second layer: it is harmless
  // and protects against future regressions if the alias list is ever
  // shortened.
  //
  // Why regex keys with ^...$ anchors instead of plain strings:
  // Vite's string alias matches by PREFIX, so the key 'react' would
  // also match 'react-dom', 'react-router-dom', 'react-markdown'
  // and every other package starting with "react". That happens to
  // resolve correctly today, but it is fragile. Anchored regexes
  // match only the exact subpaths we intend to redirect; every other
  // react-* package (react-router-dom, react-markdown, ...) falls
  // through to normal node_modules resolution, which is what we want.
  resolve: {
    alias: [
      {
        find: /^react$/,
        replacement: path.resolve(__dirname, 'node_modules/react'),
      },
      {
        find: /^react\/jsx-runtime$/,
        replacement: path.resolve(
          __dirname,
          'node_modules/react/jsx-runtime.js',
        ),
      },
      {
        find: /^react\/jsx-dev-runtime$/,
        replacement: path.resolve(
          __dirname,
          'node_modules/react/jsx-dev-runtime.js',
        ),
      },
      {
        find: /^react-dom$/,
        replacement: path.resolve(__dirname, 'node_modules/react-dom'),
      },
      {
        find: /^react-dom\/client$/,
        replacement: path.resolve(
          __dirname,
          'node_modules/react-dom/client.js',
        ),
      },
      {
        find: /^react-dom\/server$/,
        replacement: path.resolve(
          __dirname,
          'node_modules/react-dom/server.browser.js',
        ),
      },
    ],
    // Second layer of defense. Even with the explicit alias list
    // above, dedupe ensures that any transitive import of "react" or
    // "react-dom" that somehow bypasses the alias still resolves to
    // the project root copy rather than to a nested copy that a
    // future dependency might vendor.
    dedupe: ['react', 'react-dom'],
  },
  // v0.15.4: pre-bundle every React entry point during Vite's
  // optimizeDeps phase.
  //
  // In dev mode Vite discovers dependencies lazily: the first render
  // of a component that imports "react" triggers an optimization
  // pass. If React is discovered through two different subpaths
  // (e.g. "react" from an app file and "react/jsx-runtime" from a
  // transformed JSX file) in two different optimization rounds, dev
  // mode can end up with two React instances — the same #321
  // symptom, just triggered by HMR timing instead of by Rollup
  // chunking. Listing all entry points explicitly forces a single
  // optimization pass that includes everything, so the two subpaths
  // share one module instance from the very first render.
  //
  // This has no effect on the production build (Vite ignores
  // optimizeDeps during build), but it keeps the dev experience
  // aligned with production and makes the #321 regression
  // reproducible in dev mode if it ever returns.
  optimizeDeps: {
    include: [
      'react',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom',
      'react-dom/client',
    ],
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