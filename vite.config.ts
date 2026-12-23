import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import { siteMetadataPlugin } from './scripts/site-plugin';
import { resolveSiteOrigin } from './src/lib/site-metadata';
export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), 'VITE_SITE_URL');
  const origin = resolveSiteOrigin(
    environment.VITE_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  );
  const indexable = Boolean(origin) && process.env.VERCEL_ENV !== 'preview';
  return {
    plugins: [react(), tailwindcss(), siteMetadataPlugin(origin, indexable)],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(origin),
      'import.meta.env.VITE_SITE_INDEXABLE': JSON.stringify(String(indexable)),
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      manifest: true,
      rollupOptions: {
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id) {
            if (id.includes('/node_modules/three/build/three.core.js'))
              return 'three-core';
            if (id.includes('/node_modules/three/build/three.module.js'))
              return 'three-renderer';
            if (id.includes('/node_modules/@react-three/fiber/'))
              return 'three-react';
            if (id.includes('/node_modules/react-reconciler/'))
              return 'canvas-reconciler';
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      maxWorkers: 2,
      testTimeout: 10000,
      setupFiles: ['./src/test/setup.ts'],
      css: true,
      clearMocks: true,
    },
  };
});
