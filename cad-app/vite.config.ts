import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createAuraSyncPlugin } from '../shared/viteSyncPlugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), createAuraSyncPlugin(path.resolve(__dirname, '../shared/sync'))],
  server: {
    port: 5174,
    host: true,
  },
});
