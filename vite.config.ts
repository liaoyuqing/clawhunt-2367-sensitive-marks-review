import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5273, strictPort: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./docs/tests/setup.ts'],
    include: ['docs/tests/**/*.test.{ts,tsx}'],
    css: false
  }
});
