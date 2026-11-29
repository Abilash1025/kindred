import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

const pages = Object.fromEntries(
  readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{2}-/.test(entry.name))
    .filter((entry) => existsSync(resolve(root, entry.name, 'index.html')))
    .map((entry) => [entry.name, resolve(root, entry.name, 'index.html')]),
);

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: { gallery: resolve(root, 'index.html'), ...pages },
    },
  },
});
