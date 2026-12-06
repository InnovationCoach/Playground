import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const firebaseStub = fileURLToPath(new URL('./firebaseStub.js', import.meta.url));
// Offline design gallery: every import of firebase.js resolves to a stub.
export default defineConfig({ root: fileURLToPath(new URL('./', import.meta.url)), publicDir: fileURLToPath(new URL('../../public', import.meta.url)), plugins: [react()], resolve: { alias: [{ find: /^(\.\.\/)+firebase\.js$/, replacement: firebaseStub }] }, server: { host: '127.0.0.1', port: 5195, strictPort: true, fs: { allow: [root, realpathSync(fileURLToPath(new URL('../../node_modules', import.meta.url)))] } } });
