import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: true,       // <-- CHANGE: Tells Vite to bind directly to 0.0.0.0 (all interfaces)
    port: 5173,       // Explicitly lock the container's internal port
    strictPort: true  // Fail if 5173 is busy instead of falling back to another port
  }
});