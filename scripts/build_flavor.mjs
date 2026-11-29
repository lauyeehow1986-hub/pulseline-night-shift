import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const flavor = process.argv[2] === 'institutional' ? 'institutional' : 'commercial';
const env = { ...process.env, VITE_BRAND_MODE: flavor };

function runStep(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', env });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const viteBin = path.resolve('node_modules/vite/bin/vite.js');
runStep(process.execPath, [viteBin, 'build']);

if (flavor === 'commercial') {
  runStep(process.execPath, [path.resolve('scripts/lint_ip_firewall.mjs')]);
  const mcpServerPath = path.resolve('mcp/cardiac_chaos_commercial_mcp.py');
  if (fs.existsSync(mcpServerPath)) {
    const pyCmd = process.platform === 'win32' ? 'python' : 'python3';
    runStep(pyCmd, [path.resolve('scripts/verify_mcp_gates.py'), '--gate', '0']);
  }
}
