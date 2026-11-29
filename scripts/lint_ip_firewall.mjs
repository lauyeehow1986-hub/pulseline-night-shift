import fs from 'node:fs';
import path from 'node:path';

const PROTECTED_PATTERNS = [
  { name: 'NHCS acronym', regex: /\bNHCS\b/i },
  { name: 'National Heart Centre', regex: /National\s+Heart\s+Centre/i },
  { name: 'SingHealth mark', regex: /\bSingHealth\b/i },
  { name: 'SGH mark', regex: /\bSGH\b|Singapore\s+General\s+Hospital/i },
  { name: 'NUHCS/SKH/CGH mark', regex: /\b(NUHCS|SKH|CGH)\b/i },
  { name: 'SCDF mark', regex: /\bSCDF\b/i },
  { name: 'HealthHub/Health Buddy mark', regex: /\b(HealthHub|Health\s+Buddy)\b/i },
  { name: 'Outram real address', regex: /5\s+Hospital\s+Drive|Outram\s+Campus|169609/i },
  { name: 'Real SG clinical phone', regex: /6321\s*4240|6262\s*6262/i },
];

const EXCLUDED_DIR = path.normalize('src/themes/institutional');
const SCAN_ROOTS = ['src', 'dist'].filter((p) => fs.existsSync(p));
const TEXT_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.html', '.css', '.json', '.webmanifest']);
const violations = [];
let scannedCount = 0;

function walk(dir) {
  const normalized = path.normalize(dir);
  if (normalized === EXCLUDED_DIR || normalized.startsWith(EXCLUDED_DIR + path.sep)) {
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (TEXT_EXTS.has(path.extname(entry.name))) {
      scannedCount += 1;
      const text = fs.readFileSync(full, 'utf8');
      for (const rule of PROTECTED_PATTERNS) {
        if (rule.regex.test(text)) {
          violations.push({ file: full, rule: rule.name });
        }
      }
    }
  }
}

for (const rootDir of SCAN_ROOTS) walk(rootDir);

if (violations.length > 0) {
  console.error('❌ IP FIREWALL FAILED — Protected institutional strings leaked into commercial build:');
  for (const v of violations) console.error(`   - ${v.file}: ${v.rule}`);
  process.exit(1);
}
console.log(`✅ IP FIREWALL PASSED (${SCAN_ROOTS.join(', ')}; ${scannedCount} files scanned) — 0 protected institutional strings detected.`);
