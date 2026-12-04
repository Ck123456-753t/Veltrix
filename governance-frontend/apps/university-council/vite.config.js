import { resolve } from 'node:path';

export default { server: { host: '0.0.0.0', fs: { allow: [resolve(process.cwd(), '..', '..', '..')] } }, build: { outDir: 'dist', emptyOutDir: true, sourcemap: true } };