import os from 'os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const lanIps = [];
Object.values(os.networkInterfaces()).forEach((list) => {
  (list || []).forEach((iface) => {
    if (iface.family === 'IPv4' && !iface.internal) {
      lanIps.push(iface.address);
    }
  });
});

export default defineConfig({
  base: './',
  plugins: [
    react(),
    basicSsl({
      name: 'ChineseByPhoenixLAN',
      domains: ['localhost', '127.0.0.1', ...lanIps],
    }),
  ],
  server: {
    host: '0.0.0.0',
    https: true,
    // Disable dev HMR WebSocket over self-signed SSL so Safari iOS never aborts with "network connection was lost"
    hmr: false,
    proxy: {
      '/edge-tts': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/edge-tts/, ''),
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    https: true,
    proxy: {
      '/edge-tts': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/edge-tts/, ''),
      },
    },
  },
});
