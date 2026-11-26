import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const sourceDir = path.join(rootDir, 'node_modules', 'onnxruntime-web', 'dist');
const targetDir = path.join(rootDir, 'public', 'ort');

if (!fs.existsSync(sourceDir)) {
  console.error(`[copy-ort-wasm] No se encontró el directorio fuente: ${sourceDir}`);
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

const entries = fs.readdirSync(sourceDir);
const filesToCopy = entries.filter((name) => /^ort-wasm.*\.(wasm|mjs)$/i.test(name));

if (filesToCopy.length === 0) {
  console.error('[copy-ort-wasm] No se encontraron archivos ort-wasm*.wasm ni ort-wasm*.mjs para copiar.');
  process.exit(1);
}

for (const fileName of filesToCopy) {
  const srcPath = path.join(sourceDir, fileName);
  const destPath = path.join(targetDir, fileName);
  fs.copyFileSync(srcPath, destPath);
}

console.log(`[copy-ort-wasm] Copiados ${filesToCopy.length} archivos en public/ort/: ${filesToCopy.join(', ')}`);
