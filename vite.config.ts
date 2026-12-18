import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the build works from any GitHub Pages path
  // (user.github.io/<repo>/) without knowing the repo name.
  base: './',
  // Listen on all interfaces so the server is reachable from outside the dev container.
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
});
