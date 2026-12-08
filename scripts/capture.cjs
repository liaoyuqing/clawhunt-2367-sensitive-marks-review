#!/usr/bin/env node
/* 用 Playwright 真实渲染页面，产出五张截图与一段 J/K 录屏。
 * 运行前需可 require('playwright')（本机可用 PW_PATH 指向已安装的 playwright 目录）。
 * 应用运行依赖不含 playwright，仅取证工具需要。 */
const fs = require('node:fs');
const path = require('node:path');

function loadPlaywright() {
  try { return require('playwright'); } catch (_) {}
  const c = process.env.PW_PATH;
  if (c) { try { return require(c); } catch (_) {} }
  throw new Error('未找到 playwright，请用环境变量 PW_PATH 指向其安装目录，或在工程内安装 playwright');
}

const PW = loadPlaywright();
const BASE = process.env.BASE_URL;
if (!BASE) throw new Error('请用环境变量 BASE_URL 指定本地预览地址（本地预览服务地址，端口 5273）');
const OUT = process.env.OUT_DIR || path.join(process.cwd(), 'evidence');
const SHOTS = path.join(OUT, 'screenshots');
const REC = path.join(OUT, 'recordings');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(REC, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ready(page) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="sensitive-page"]', { timeout: 20000 });
  await page.waitForSelector('[data-testid="mark-segment"]', { timeout: 20000 });
}

(async () => {
  const browser = await PW.chromium.launch({ headless: true });
  const report = {};

  // ---- 1. 四类高亮 + 图例 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1500 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await ready(page);
    await sleep(600);
    const counts = await page.evaluate(() => {
      const segs = Array.from(document.querySelectorAll('[data-testid="mark-segment"]'));
      const types = new Set(segs.map((s) => s.getAttribute('data-mark-type')));
      const colors = new Set(segs.map((s) => getComputedStyle(s).backgroundColor));
      const iconsOk = segs.every((s) => !!s.querySelector('[data-icon]'));
      const legend = Array.from(document.querySelectorAll('[data-testid="legend-item"]')).map((l) => l.getAttribute('data-type'));
      const badge = document.querySelector('[data-testid="session-badge"]');
      return {
        segments: segs.length, types: Array.from(types), colorCount: colors.size, iconsOk, legend,
        sessionBadge: badge ? badge.textContent.trim() : null,
        hasSelect: !!document.querySelector('select')
      };
    });
    report.ac1 = counts;
    await page.screenshot({ path: path.join(SHOTS, '01-four-types-legend.png'), fullPage: true });
    await ctx.close();
  }

  // ---- 2. 筛选后的列表 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(BASE + '/?types=commercial&statuses=pending', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="sensitive-page"]');
    await sleep(600);
    const rows = await page.$$eval('[data-testid="mark-item"]', (els) =>
      els.map((e) => ({ type: e.getAttribute('data-mark-type'), status: e.getAttribute('data-mark-status') }))
    );
    report.ac_filter = { rows: rows.length, sample: rows.slice(0, 5) };
    await page.screenshot({ path: path.join(SHOTS, '02-filtered-list.png'), fullPage: true });
    await ctx.close();
  }

  // ---- 3. 保留说明不足，按钮禁用 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await ready(page);
    const firstPending = await page.$('[data-testid="mark-item"][data-mark-status="pending"]');
    await firstPending.click();
    await page.click('[data-testid="act-keep"]');
    await page.waitForSelector('[data-testid="disposition-note"]');
    const state0 = await page.evaluate(() => ({
      disabled: document.querySelector('[data-testid="disposition-submit"]').disabled,
      error: !!document.querySelector('[data-testid="note-error"]')
    }));
    report.ac2 = state0;
    await page.screenshot({ path: path.join(SHOTS, '03-keep-note-disabled.png'), fullPage: true });
    await ctx.close();
  }

  // ---- 4. 非主管 vs 主管 对照 ----
  {
    const clip = { x: 0, y: 0, width: 1440, height: 1000 };
    async function snapRole(role) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      const url = BASE + '/' + (role === 'supervisor' ? '' : '?as=agent');
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="sensitive-page"]');
      const nl = await page.$('[data-testid="mark-item"][data-mark-status="need_license"]');
      await nl.click();
      await page.waitForSelector('[data-testid="disposition-panel"]');
      await sleep(300);
      const hasOverride = !!(await page.$('[data-testid="override-to-keep"]'));
      const badgeText = (await page.textContent('[data-testid="session-badge"]')) || '';
      const panel = await page.$('[data-testid="disposition-panel"]');
      await panel.scrollIntoViewIfNeeded();
      const buf = await panel.screenshot();
      await ctx.close();
      return { hasOverride, badgeText: badgeText.trim(), dataUrl: 'data:image/png;base64,' + buf.toString('base64') };
    }
    const staff = await snapRole('staff');
    const sv = await snapRole('supervisor');
    report.ac3 = {
      staffHasOverride: staff.hasOverride,
      supervisorHasOverride: sv.hasOverride,
      staffBadge: staff.badgeText,
      supervisorBadge: sv.badgeText,
      staffUrl: '?as=agent',
      supervisorUrl: '/'
    };

    const harness = `<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;font-family:"Segoe UI","Microsoft YaHei",sans-serif;background:#eef1f5;padding:18px}
      .row{display:flex;gap:18px}
      .col{flex:1;background:#fff;border:1px solid #d5dae1;border-radius:10px;overflow:hidden}
      .cap{padding:12px 16px;font-size:15px;font-weight:600}
      .cap.staff{color:#cf1322;background:#fff1f0}.cap.sup{color:#237804;background:#f6ffed}
      .cap small{display:block;font-weight:400;color:#555;font-size:12px;margin-top:2px}
      img{display:block;width:100%;border-top:1px solid #eef0f3}
      </style></head><body>
      <div class="row">
        <div class="col"><div class="cap staff">低权限令牌 ?as=agent（李哲·普通员工）：无「改为保留」按钮<small>override-to-keep 节点 = null</small></div><img src="${staff.dataUrl}"></div>
        <div class="col"><div class="cap sup">主管令牌（周敏·主管）：出现「改为保留」按钮<small>override-to-keep 存在且可点击</small></div><img src="${sv.dataUrl}"></div>
      </div></body></html>`;
    const hctx = await browser.newContext({ viewport: { width: 1500, height: 1120 }, deviceScaleFactor: 2 });
    const hp = await hctx.newPage();
    await hp.setContent(harness, { waitUntil: 'networkidle' });
    await sleep(400);
    await hp.screenshot({ path: path.join(SHOTS, '04-role-compare.png'), fullPage: true });
    await hctx.close();
  }

  // ---- 5. 全部处置后出现就绪横幅 ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await ready(page);
    // 逐条删除待处置标记
    let guard = 0;
    while (guard++ < 40) {
      const item = await page.$('[data-testid="mark-item"][data-mark-status="pending"]');
      if (!item) break;
      await item.click();
      await page.click('[data-testid="act-delete"]');
      await page.waitForSelector('[data-testid="confirm-delete"]', { timeout: 5000 });
      await page.click('[data-testid="confirm-delete"]');
      await sleep(120);
    }
    await page.waitForSelector('[data-testid="ready-banner"]', { timeout: 8000 });
    const pending = await page.evaluate(() => document.querySelector('[data-testid="pending-count"]').textContent);
    report.ac5 = { pendingText: pending && pending.trim(), banner: true };
    await sleep(400);
    await page.screenshot({ path: path.join(SHOTS, '05-ready-banner.png'), fullPage: true });
    await ctx.close();
  }

  // ---- J/K 录屏 ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 820 },
      recordVideo: { dir: REC, size: { width: 1280, height: 820 } }
    });
    const page = await ctx.newPage();
    const t0 = Date.now();
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="sensitive-page"]');
    await page.waitForSelector('[data-testid="mark-segment"]');
    await sleep(800);
    const seq = [];
    const capture = async (label) => {
      const cur = await page.evaluate(() => {
        const a = document.querySelector('.mark-item--active');
        return a ? a.getAttribute('data-mark-id') : null;
      });
      seq.push({ label, active: cur, t: Date.now() - t0 });
    };
    await capture('start');
    // 1) 先选首条，再连按 K 两次：仍停在首条（不回绕）
    await page.keyboard.press('j');
    await sleep(800);
    await capture('j1');
    for (let i = 1; i <= 2; i++) { await page.keyboard.press('k'); await sleep(800); await capture('k' + i); }
    // 2) 连续按 J 走到末条
    const pendingCount = await page.evaluate(
      () => document.querySelectorAll('[data-testid="mark-item"][data-mark-status="pending"]').length
    );
    for (let i = 2; i <= pendingCount; i++) {
      await page.keyboard.press('j');
      await sleep(i === 2 ? 800 : 250);
      await capture('j' + i);
    }
    // 3) 末条再按 J：停在末条（不回绕到首条）
    await page.keyboard.press('j');
    await sleep(600);
    await capture('j-end');
    await sleep(600);
    report.ac4_video = { sequence: seq, durationMs: Date.now() - t0 };
    const video = page.video();
    await ctx.close();
    const vpath = await video.path();
    const target = path.join(REC, 'jk-navigation.webm');
    fs.copyFileSync(vpath, target);
    try { fs.unlinkSync(vpath); } catch (_) {}
    report.ac4_video.file = path.relative(process.cwd(), target).split(path.sep).join('/');
    report.ac4_video.size = fs.statSync(target).size;
  }

  fs.writeFileSync(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})().catch((e) => { console.error('CAPTURE_FAILED', e && e.stack || e); process.exit(1); });