import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // listen on 0.0.0.0 so Caddy (another container) can reach it
    port: 5173,
    strictPort: true,
  },
});
