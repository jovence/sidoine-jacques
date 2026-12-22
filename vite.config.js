import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every current browser reads woff2, so the older woff copies are left out.
const woff2Only = { name: 'woff2-only', enforce: 'pre', transform(code, id) { if (id.includes('@fontsource') && id.endsWith('.css')) return code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''); } };

// Relative base: the build works at a domain root or in a sub-folder.
export default defineConfig({ base: './', plugins: [woff2Only, react()], build: { assetsInlineLimit: 0 } });
