// 依次生成三份检查日志，全部基于当次真实输出，不手写数字。
// 用法：node scripts/regen-checks.cjs（需在仓库根目录执行；依赖 npx tsc / npx vite build）
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const R = process.cwd();

function run(cmd) {
  try {
    const out = execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'], cwd: R, maxBuffer: 64 * 1024 * 1024 });
    return { code: 0, out: out.toString() };
  } catch (e) {
    return { code: e.status === undefined ? 1 : e.status, out: (e.stdout || Buffer.from('')).toString() + (e.stderr || Buffer.from('')).toString() };
  }
}

// 1) 类型检查与构建的原始输出（UTF-8 无 BOM）；构建前先清空 dist/assets，保证统计口径唯一
const tsc = run('npx tsc --noEmit');
fs.writeFileSync(path.join(R, 'docs/checks/tsc-output.log'), tsc.out, 'utf8');
const assetsDir = path.join(R, 'dist/assets');
for (const f of fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : []) fs.rmSync(path.join(assetsDir, f), { force: true });
const build = run('npx vite build');
fs.writeFileSync(path.join(R, 'docs/checks/build-output.log'), build.out, 'utf8');

// 2) 由 tsc/build 日志与产物现算 measure.log
execSync('node scripts/measure-log.cjs', { stdio: 'inherit', cwd: R });
// 3) 由 capture-report.json 现算 ac-evidence.log
execSync('node scripts/ac-log.cjs', { stdio: 'inherit', cwd: R });
console.log('TSC_EXIT=' + tsc.code + ' BUILD_EXIT=' + build.code);