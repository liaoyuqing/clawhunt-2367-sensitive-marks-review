import type { Mark, MarkType, MarkStatus, MarkSource, Transcript } from '../types';

/** 虚构转写全文（不含任何真实姓名、企业或个人信息）。 */
const TRANSCRIPT_TEXT = [
  '—— 以下为虚构的会员空间招商会议转写，仅用于界面演示 ——',
  '发言人甲：上周拜访的 张先生（手机号 139-0000-1111） 对共享办公很感兴趣，他留下的 邮箱 limou@example-mall.test 已录入客户档案。',
  '发言人乙：对方也核对过 身份证号 3101**********1234，并提到 家庭住址 云杉路 88 号，我们只做记录，不对外提供。',
  '发言人甲：财务那边说 季度毛利率 61.8% 比预期好，但 供应商底价 每件 42 元 还要再谈。',
  '发言人乙：续约折扣 7.5 折 是内部标准。云杉路 88 号 周边租金 我们内部测算过，先不要外传。',
  '发言人甲：品牌方面，对方希望做 耐克同款外观，还要 仿 星巴克 绿色标志，我们不能答应。',
  '发言人乙：另外 迪士尼联名造型 与 茅台镇特供字样 也一并否掉了，避免侵权。',
  '发言人甲：内部还有 蓝鲸计划 这个名字，对外改用 蓝鲸计划联名款 的临时叫法，注意区分。',
  '发言人乙：还有 尚未公开的选址方案、涉密会议纪要编号 A-772、合作方口头承诺未落纸，都要标注。'
].join('\n');

interface Spec {
  anchor: string;
  type: MarkType;
  source: MarkSource;
  reason: string;
  confidence: number;
  status: MarkStatus;
  note?: string;
}

const SPECS: Spec[] = [
  // 他人信息 pii ×4
  { anchor: '张先生（手机号 139-0000-1111）', type: 'pii', source: 'model', reason: '包含姓名与手机号，属个人联系方式', confidence: 0.93, status: 'pending' },
  { anchor: '身份证号 3101**********1234', type: 'pii', source: 'both', reason: '身份证号码片段，敏感个人信息', confidence: 0.97, status: 'pending' },
  { anchor: '邮箱 limou@example-mall.test', type: 'pii', source: 'rule', reason: '电子邮箱地址，可识别到个人', confidence: 0.88, status: 'kept', note: '已获当事人同意对外展示' },
  { anchor: '家庭住址 云杉路 88 号', type: 'pii', source: 'model', reason: '家庭住址属个人隐私', confidence: 0.81, status: 'pending' },
  // 未公开商业数据 commercial ×4
  { anchor: '季度毛利率 61.8%', type: 'commercial', source: 'model', reason: '未披露的财务经营数据', confidence: 0.9, status: 'pending' },
  { anchor: '供应商底价 每件 42 元', type: 'commercial', source: 'both', reason: '采购底价属商业机密', confidence: 0.95, status: 'deleted', note: '与供应商合同冲突，已删除' },
  { anchor: '续约折扣 7.5 折', type: 'commercial', source: 'rule', reason: '内部折扣标准不应外泄', confidence: 0.84, status: 'pending' },
  { anchor: '云杉路 88 号 周边租金 我们内部测算过', type: 'commercial', source: 'model', reason: '周边租金与内部测算属未公开商业数据', confidence: 0.72, status: 'pending' },
  // 未授权品牌 brand ×4
  { anchor: '耐克同款外观', type: 'brand', source: 'model', reason: '疑似借用他人品牌外观', confidence: 0.79, status: 'pending' },
  { anchor: '仿 星巴克 绿色标志', type: 'brand', source: 'both', reason: '仿制他人注册品牌标志', confidence: 0.91, status: 'pending' },
  { anchor: '迪士尼联名造型', type: 'brand', source: 'model', reason: '未经授权的联名形象', confidence: 0.86, status: 'kept', note: '已有书面授权，保留展示' },
  { anchor: '茅台镇特供字样', type: 'brand', source: 'rule', reason: '特供字样存在侵权风险', confidence: 0.68, status: 'need_license', note: '需取得品牌书面授权后方可使用' },
  // 其他 other ×4
  { anchor: '蓝鲸计划 这个名字', type: 'other', source: 'manual', reason: '内部项目代号，对外叫法不同易混淆', confidence: 0.55, status: 'pending' },
  { anchor: '尚未公开的选址方案', type: 'other', source: 'model', reason: '未公开的决策信息', confidence: 0.83, status: 'pending' },
  { anchor: '涉密会议纪要编号 A-772', type: 'other', source: 'rule', reason: '涉密文件编号，不宜外传', confidence: 0.89, status: 'pending' },
  { anchor: '周边租金 我们内部测算过，先不要外传', type: 'other', source: 'model', reason: '未公开的成本测算与禁止外传要求', confidence: 0.58, status: 'pending' }
];

let seq = 0;
function buildMarks(): Mark[] {
  seq = 0;
  return SPECS.map((s) => {
    const start = TRANSCRIPT_TEXT.indexOf(s.anchor);
    if (start < 0) throw new Error('mock anchor 未找到: ' + s.anchor);
    if (TRANSCRIPT_TEXT.indexOf(s.anchor, start + 1) !== -1) throw new Error('mock anchor 不唯一: ' + s.anchor);
    seq += 1;
    return {
      id: 'mk-' + String(seq).padStart(3, '0'),
      start,
      end: start + s.anchor.length,
      type: s.type,
      source: s.source,
      reason: s.reason,
      confidence: s.confidence,
      status: s.status,
      note: s.note || '',
      updated_by: s.status === 'pending' ? '' : 'reviewer.demo',
      updated_at: s.status === 'pending' ? '' : '2026-12-08T02:00:00Z'
    };
  });
}

export function createMockTranscript(projectId = 'proj-demo-001'): Transcript {
  return { project_id: projectId, text: TRANSCRIPT_TEXT, marks: buildMarks() };
}