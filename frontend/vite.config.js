import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default defineConfig({
  plugins: [react()],
  // Keep Vite's frequently replaced optimizer cache out of OneDrive-synced node_modules.
  cacheDir: join(tmpdir(), 'swiftparcel-vite-cache'),
  server: { port: 5173 },
});
