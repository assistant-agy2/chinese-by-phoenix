import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = (process.env.VITE_HTTPS || '').trim() === '1';

export default defineConfig({
  base: './',
  plugins: [react(), ...(useHttps ? [basicSsl()] : [])],
  server: {
    host: '0.0.0.0',
    // Proxy /edge-tts -> local Python Edge TTS server (127.0.0.1:5005)
    // Works seamlessly over BOTH HTTP and HTTPS on Mobile without Mixed-Content or Windows port-5005 firewall blocks!
    proxy: {
      '/edge-tts': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/edge-tts/, ''),
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    allowedHosts: true,
    proxy: {
      '/edge-tts': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/edge-tts/, ''),
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          chinese: ['pinyin-pro', 'hanzi-writer'],
        },
      },
    },
  },
});
