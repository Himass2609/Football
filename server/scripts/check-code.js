// Kiểm tra cú pháp mọi file JS và các đường dẫn import / <script src> có trỏ tới file thật không.
// Chạy: npm run check   (node --check không báo lỗi cú pháp của ES Module nên không dùng)
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CLIENT_DIR = path.join(ROOT, 'client');
const JS_PATTERNS = ['client/**/*.js', 'server/src/**/*.js', 'server/prisma/**/*.js', 'server/scripts/**/*.js'];

const errors = [];

// Đường dẫn bắt đầu bằng "/" tính từ client/, còn lại tính từ file đang đọc
function assertExists(file, target) {
  const clean = target.split(/[?#]/)[0];
  const resolved = clean.startsWith('/') ? path.join(CLIENT_DIR, clean) : path.resolve(path.dirname(file), clean);
  if (!existsSync(resolved)) errors.push(`${path.relative(ROOT, file)}: không tìm thấy "${target}"`);
}

// Lỗi từ SourceTextModule không kèm số dòng → cho node đọc lại file qua stdin để lấy
function findErrorLine(source) {
  const { stderr } = spawnSync(process.execPath, ['--check', '--input-type=module', '-'], { input: source, encoding: 'utf8' });
  return stderr.match(/\[stdin\]:(\d+)/)?.[1] ?? '?';
}

const jsFiles = globSync(JS_PATTERNS, { cwd: ROOT }).map((file) => path.join(ROOT, file));
for (const file of jsFiles) {
  const source = readFileSync(file, 'utf8');
  try {
    const module = new vm.SourceTextModule(source, { identifier: file });
    module.dependencySpecifiers.filter((name) => /^[./]/.test(name)).forEach((name) => assertExists(file, name));
  } catch (error) {
    errors.push(`${path.relative(ROOT, file)}:${findErrorLine(source)}: ${error.message}`);
  }
}

const htmlFiles = globSync('client/**/*.html', { cwd: ROOT }).map((file) => path.join(ROOT, file));
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const links = html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g);
  for (const [, url] of links) if (!/^(https?:)?\/\//.test(url)) assertExists(file, url);
}

if (!jsFiles.length || !htmlFiles.length) errors.push('Không tìm thấy file nào để kiểm tra');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.info(`Đạt: ${jsFiles.length} file JS, ${htmlFiles.length} trang HTML`);
