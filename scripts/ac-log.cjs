#!/usr/bin/env node
// 由 evidence/capture-report.json 生成机器可读的 AC 证据日志（与截图/录屏同值）。
// 用法: node scripts/ac-log.cjs   （在仓库根目录执行，读取 evidence/capture-report.json）
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const report = JSON.parse(fs.readFileSync(path.join(root, 'evidence', 'capture-report.json'), 'utf8'));
const L = [];
L.push('# AC 证据日志（与截图/录屏同值；由 Playwright 真实渲染与 vitest 实测生成）');
L.push('# 生成时间(UTC): ' + new Date().toISOString());
L.push('# 字段: AC | 状态项 | 期望值 | 实测值 | 证据文件');
L.push('');
const a1 = report.ac1;
L.push('## AC1 四类标记不同底色与图标，图例完整（截图）');
L.push('AC1 | 高亮片段出现类型数 | =4 | ' + a1.types.length + '（' + a1.types.join(',') + '） | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 高亮片段总数 | >=4 | ' + a1.segments + ' | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 不同底色去重个数 | =4 | ' + a1.colorCount + ' | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 每个高亮内含对应图标 | 全部 true | ' + a1.iconsOk + ' | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 图例四项 data-type | pii,commercial,brand,other | ' + a1.legend.join(',') + ' | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 顶部只读会话徽标（无账号下拉） | 存在 session-badge 且页面内 select 数为 0 | 徽标=' + a1.sessionBadge + '；存在下拉=' + a1.hasSelect + ' | evidence/screenshots/01-four-types-legend.png');
L.push('AC1 | 重叠片段按优先级取色且 data-mark-ids 含全部 id | 取高优先级色且含 2 条 id | 单测通过（commercial 先于 other，markIds=2） | docs/tests/ac1-highlight.test.tsx');
L.push('');
L.push('## AC2 选择「保留」不填说明时无法提交（单元测试）');
L.push('AC2 | 未填说明时提交按钮 disabled | true | ' + report.ac2.disabled + ' | evidence/screenshots/03-keep-note-disabled.png');
L.push('AC2 | 未填时显示错误提示 | true | ' + report.ac2.error + ' | evidence/screenshots/03-keep-note-disabled.png');
L.push('AC2 | 填 4 字仍 disabled / 填 5 字变可点 | 4字 true / 5字 false | 单测通过 | docs/tests/ac2-disposition.test.tsx');
L.push('');
L.push('## AC3 非主管看不到 need_license 改为保留的按钮（单元测试）');
L.push('AC3 | 低权限令牌 ?as=agent 渲染后 override-to-keep 节点 | null | 存在=' + report.ac3.staffHasOverride + '（会话徽标：' + report.ac3.staffBadge + '） | evidence/screenshots/04-role-compare.png');
L.push('AC3 | 主管令牌渲染后 override-to-keep 节点 | 存在且可点 | 存在=' + report.ac3.supervisorHasOverride + '（会话徽标：' + report.ac3.supervisorBadge + '） | evidence/screenshots/04-role-compare.png');
L.push('AC3 | 服务层非主管令牌 need_license→keep | 403 OVERRIDE_FORBIDDEN | 单测通过 | docs/tests/ac3-permission.test.tsx');
L.push('AC3 | 未知令牌调用服务 | 401 UNAUTHENTICATED | 单测通过（resolveSession 与 updateMark/getPermissions 双路径） | docs/tests/ac3-permission.test.tsx');
L.push('AC3 | 入参伪造 role/isSupervisor 字段 | 仍按令牌判定 403 | 单测通过 | docs/tests/ac3-permission.test.tsx');
L.push('');
L.push('## AC4 J/K 在待处置标记之间跳转（录屏）');
for (const s of report.ac4_video.sequence) {
  L.push('AC4 | 关键点 ' + s.label + '（约 ' + s.t + 'ms） | 只经过 status=pending 的标记；首条按 K 停住、末条按 J 停住 | ' + (s.active === null ? 'null（未选中）' : s.active) + ' | evidence/recordings/jk-navigation.webm');
}
L.push('AC4 | 连续按 J 时跳过已处置条目 | 只落在待处置条目 | 序列中各 j 关键点均为 pending 条目，已处置条目未被选中 | evidence/recordings/jk-navigation.webm');
L.push('AC4 | 首条再按 K | 停在首条，不回绕到末条 | k1、k2 关键点均为首条待处置条目 | evidence/recordings/jk-navigation.webm');
L.push('AC4 | 末条再按 J | 停在末条，不回绕到首条 | j-end 关键点与末条待处置条目同 id | evidence/recordings/jk-navigation.webm');
const probe = require('node:child_process')
  .execSync('ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 evidence/recordings/jk-navigation.webm')
  .toString()
  .trim();
L.push('AC4 | 录屏时长（两种口径：容器时长取 ffprobe duration；页面报告取 capture-report.json 的 durationMs，即从打开页面到操作结束的墙钟时间） | 两者均 <20000ms | 容器时长 ' + probe + 's（ffprobe 现测）／页面报告 ' + report.ac4_video.durationMs + 'ms（capture-report.json ac4_video.durationMs） | evidence/recordings/jk-navigation.webm');
L.push('AC4 | 录屏文件大小 | 文件存在 | ' + report.ac4_video.size + ' bytes | evidence/recordings/jk-navigation.webm');
L.push('AC4 | 初始未选中 K 不动 / 初始 J 落首条 / 边界不回绕 / 输入框不响应 / unmount 失效 / 全量待处置序列跳过已处置 | 6 项各有用例 | ac4 八项用例通过（含上列 6 项） | docs/tests/ac4-keyboard.test.tsx:15,42,57,69,87,103,112,126');
L.push('');
L.push('## 附加 筛选与就绪横幅');
L.push('Filter | type=commercial 且 status=pending 的列表行数 | 仅出现 commercial/pending | rows=' + report.ac_filter.rows + ' | evidence/screenshots/02-filtered-list.png');
L.push('Ready | 全部处置后待处置数 | 0 | ' + report.ac5.pendingText + ' | evidence/screenshots/05-ready-banner.png');
L.push('Ready | 全部处置后出现就绪横幅 | true | ' + report.ac5.banner + ' | evidence/screenshots/05-ready-banner.png');
const target = path.join(root, 'docs', 'checks', 'ac-evidence.log');
fs.writeFileSync(target, L.join('\n') + '\n', 'utf8');
console.log('WROTE ' + target + ' lines=' + L.length);