# J/K 待处置序列（与 Tab 筛选无关）

排序键：类型优先级 pii(0) < commercial(1) < brand(2) < other(3)，同类型按起点升序；过滤 status === 'pending'。
mk-003（kept）、mk-006（deleted）、mk-011（kept）、mk-012（need_license）已处置，不在序列中。

| 序号 | 标记 | 类型 | 原文锚点 |
| --- | --- | --- | --- |
| 1 | mk-001 | pii | 张先生（手机号 …） |
| 2 | mk-002 | pii | 身份证号 … |
| 3 | mk-004 | pii | 家庭住址 … |
| 4 | mk-005 | commercial | 季度毛利率 … |
| 5 | mk-007 | commercial | 续约折扣 … |
| 6 | mk-008 | commercial | 周边租金（跨类型重叠段） |
| 7 | mk-009 | brand | 耐克同款外观 |
| 8 | mk-010 | brand | 仿 … 绿色标志 |
| 9 | mk-016 | other | 周边租金 … 先不要外传 |
| 10 | mk-013 | other | 蓝鲸计划 这个名字 |
| 11 | mk-014 | other | 尚未公开的选址方案 |
| 12 | mk-015 | other | 涉密会议纪要编号 |

J 严格 +1、K 严格 −1；到首尾停住不回绕；未选中时 J 落第 1 项、K 不动。
