import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs: the same build works on GitHub Pages, a sub-path or a custom domain.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
});
