import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// React exists in both the root (dev dependencies for component tests) and
// web/node_modules (the app). Vitest runs from the root, so every import is
// aliased to the root copy — two copies would break hooks ("null.useRef").
const rootModule = (name) => fileURLToPath(new URL(`./node_modules/${name}`, import.meta.url));

export default defineConfig({
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom', '@fortawesome/react-fontawesome'],
    alias: {
      'react/jsx-runtime': rootModule('react/jsx-runtime'),
      'react/jsx-dev-runtime': rootModule('react/jsx-dev-runtime'),
      react: rootModule('react'),
      'react-dom/client': rootModule('react-dom/client'),
      'react-dom/test-utils': rootModule('react-dom/test-utils'),
      'react-dom': rootModule('react-dom'),
      'react-router-dom': rootModule('react-router-dom'),
      'react-router': rootModule('react-router'),
      '@fortawesome/react-fontawesome': rootModule('@fortawesome/react-fontawesome'),
      '@fortawesome/fontawesome-svg-core': rootModule('@fortawesome/fontawesome-svg-core'),
      '@fortawesome/free-solid-svg-icons': rootModule('@fortawesome/free-solid-svg-icons'),
      '@fortawesome/free-regular-svg-icons': rootModule('@fortawesome/free-regular-svg-icons'),
      '@fortawesome/free-brands-svg-icons': rootModule('@fortawesome/free-brands-svg-icons'),
    },
  },
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    include: ['tests/**/*.test.js', 'tests/**/*.test.jsx'],
    // Node by default; component specs opt into jsdom by location.
    environment: 'node',
    environmentMatchGlobs: [
      ['tests/components/**', 'jsdom'],
    ],
    globals: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    reporters: ['default'],
    server: {
      deps: {
        inline: ['@fortawesome/react-fontawesome', '@fortawesome/fontawesome-svg-core', '@fortawesome/free-solid-svg-icons', '@fortawesome/free-regular-svg-icons', '@fortawesome/free-brands-svg-icons'],
      },
    },
  },
});
