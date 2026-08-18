import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: './index.html',
      },
    },
    outDir: 'dist',
  },
  server: {
    port: 5175,
  },
});
