import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Keep requests same-origin even when Vite moves to the next free port.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    strictPort: false,
    proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } },
  },
});
