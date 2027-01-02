import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
// Offline: firebase.js is a stub. The robot is pretend unless REAL_MICROBIT=1.
export default defineConfig({
  root: at('./'), publicDir: at('../../public'), cacheDir: at('../../node_modules/.vite-robo-buddy'), plugins: [react()],
  resolve: { alias: [
    { find: /^(\.\.\/)+firebase\.js$/, replacement: at('./firebaseStub.js') },
    ...(process.env.REAL_MICROBIT ? [] : [{ find: '@microbit/microbit-connection/usb', replacement: at('./fakeMicrobit.js') }])
  ] },
  server: { host: '127.0.0.1', port: 5231, strictPort: true, fs: { allow: [at('../../')] } }
});
