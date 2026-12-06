import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
    ],
    build: {
      cssCodeSplit: true,
      // Keep built-in texture URLs identical to the earlier published app.
      // Saved material presets compare these image URLs by value. Keep large
      // GLB/HDR files separate and preserve independent JavaScript chunks.
      assetsInlineLimit: (filePath, content) => /\.(?:webp|png|jpe?g|gif|svg|avif)$/i.test(filePath) || content.length < 4096,
      sourcemap: false,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
