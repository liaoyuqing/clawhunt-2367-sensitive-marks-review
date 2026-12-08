import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessagePlugin } from 'tdesign-react';
import type { Mark, MarkType, MarkStatus, Permissions, Transcript } from '../types';
import { buildSegments } from '../lib/segment';
import { pendingCount, isDisposed, canOverrideToKeep } from '../lib/marks';
import { TYPE_PRIORITY } from '../lib/typeMeta';
import { useMarkNavigation } from '../hooks/useMarkNavigation';
import { issueSession, resolveSession, revokeSession, type Session } from '../services/session';
import {
  ApiError,
  addMark,
  getPermissions,
  getTranscript,
  isSupervisor as checkSupervisor,
  updateMark
} from '../services/ipSensitive';
import { SensitiveTextViewer } from '../components/SensitiveTextViewer';
import { MarkList } from '../components/MarkList';
import { MarkFilterBar, FilterState } from '../components/MarkFilterBar';
import { DispositionPanel } from '../components/DispositionPanel';
import { LegendBar } from '../components/LegendBar';
import { SelectionAddDialog, SelectionInput } from '../components/SelectionAddDialog';
import { ReadyBanner } from '../components/ReadyBanner';

/** `?as=agent` 选择以哪个演示登录码换会话；令牌本身在登录时随机生成。 */
type DemoActor = 'agent' | 'supervisor';

const SESSION_KEY = 'clawhunt.demo.token';

/** 登录码由运行期 demo-config 决定；这里只给按需查询的入口，前端不写死码值。 */
function keyOf(actor: DemoActor): string {
  return actor === 'agent' ? 'staff' : 'supervisor';
}

function readQuery(): { filter: FilterState; actor: DemoActor; activeType: MarkType | null } {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const types = params.get('types');
  const statuses = params.get('statuses');
  const actor: DemoActor = params.get('as') === 'agent' ? 'agent' : 'supervisor';
  const activeType = (params.get('only') as MarkType) || null;
  return {
    filter: {
      types: types ? (types.split(',').filter(Boolean) as MarkType[]) : [],
      statuses: statuses ? (statuses.split(',').filter(Boolean) as MarkStatus[]) : [],
      onlyPending: params.get('onlyPending') === '1'
    },
    actor,
    activeType
  };
}

function writeQuery(filter: FilterState, actor: DemoActor, activeType: MarkType | null) {
  if (typeof window === 'undefined' || !window.history) return;
  const params = new URLSearchParams();
  if (filter.types.length) params.set('types', filter.types.join(','));
  if (filter.statuses.length) params.set('statuses', filter.statuses.join(','));
  if (filter.onlyPending) params.set('onlyPending', '1');
  if (actor === 'agent') params.set('as', 'agent');
  if (activeType) params.set('only', activeType);
  const qs = params.toString();
  const next = window.location.pathname + (qs ? '?' + qs : '');
  window.history.replaceState(null, '', next);
}

export function SensitivePage({ projectId = 'proj-demo-001' }: { projectId?: string }) {
  const initial = useRef(readQuery());
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [perms, setPerms] = useState<Permissions>({ permissions: [] });
  const [filter, setFilter] = useState<FilterState>(initial.current.filter);
  const actor = initial.current.actor;
  const [session, setSession] = useState<Session | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<MarkType | null>(initial.current.activeType);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [navId, setNavId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<SelectionInput | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      // 前端只持随机令牌；首次进入用运行期登录码换会话，之后复用内存/会话级令牌。
      const stored = typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_KEY) : null;
      let me: Session;
      try {
        me = resolveSession(stored);
      } catch {
        me = await issueSession(keyOf(actor));
        window.sessionStorage.setItem(SESSION_KEY, me.token);
      }
      const [t, p] = await Promise.all([getTranscript(projectId, me), getPermissions(me)]);
      setSession(me);
      setTranscript(t);
      setPerms(p);
      setAuthError(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '会话失效');
    }
  }, [projectId, actor]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    writeQuery(filter, actor, activeType);
  }, [filter, actor, activeType]);

  const marks: Mark[] = transcript?.marks ?? [];
  const supervisor = checkSupervisor(perms);
  const pending = pendingCount(marks);

  const filtered = useMemo(() => {
    const list = marks.filter((m) => {
      if (filter.types.length && !filter.types.includes(m.type)) return false;
      if (filter.statuses.length && !filter.statuses.includes(m.status)) return false;
      if (filter.onlyPending && m.status !== 'pending') return false;
      return true;
    });
    return list.slice().sort((a, b) => {
      const pr = TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type];
      return pr !== 0 ? pr : a.start - b.start;
    });
  }, [marks, filter]);

  const segments = useMemo(() => {
    if (!transcript) return [];
    const scoped = activeType ? marks.filter((m) => m.type === activeType) : marks;
    return buildSegments(transcript.text, scoped);
  }, [transcript, marks, activeType]);

  const selectedMark = useMemo(() => marks.find((m) => m.id === selectedId) || null, [marks, selectedId]);
  const activeMarkIds = useMemo(() => new Set<string>(navId ? [navId] : []), [navId]);

  const selectMark = useCallback((id: string) => {
    setSelectedId(id);
    setNavId(id);
    const row = listRef.current?.querySelector<HTMLElement>('[data-mark-row="' + id + '"]');
    if (row) {
      try { row.scrollIntoView({ block: 'center' }); } catch { /* jsdom no-op */ }
      try { row.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
  }, []);

  const navIdRef = useRef<string | null>(null);
  navIdRef.current = navId;

  // J/K 序列 =「全部 pending 项」按类型优先级 + 起点排序（与 Tab 筛选无关），
  // 顺序见 docs/checks/nav-sequence.md；mk-003/006/011/012 已处置，不进序列。
  const navStatuses = useMemo(
    () =>
      marks
        .map((m) => ({ id: m.id, status: m.status }))
        .sort((a, b) => {
          const ma = marks.find((x) => x.id === a.id)!;
          const mb = marks.find((x) => x.id === b.id)!;
          const pr = TYPE_PRIORITY[ma.type] - TYPE_PRIORITY[mb.type];
          return pr !== 0 ? pr : ma.start - mb.start;
        }),
    [marks]
  );

  useMarkNavigation(
    {
      statuses: navStatuses,
      onSelect: selectMark,
      getCurrentId: () => navIdRef.current
    },
    marks.length > 0
  );

  const handleSegmentClick = (ids: string[]) => {
    if (ids.length) selectMark(ids[0]);
  };

  const handleApply = async (mark: Mark, action: 'keep' | 'delete' | 'need_license', note: string) => {
    setBusy(true);
    setBanner(null);
    try {
      if (!session) throw new ApiError('UNAUTHENTICATED', 401, '会话已失效');
      const updated = await updateMark(projectId, mark.id, { next: action, note }, session);
      setTranscript((prev) =>
        prev ? { ...prev, marks: prev.marks.map((m) => (m.id === updated.id ? updated : m)) } : prev
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBanner('该操作需要主管权限');
        void MessagePlugin.error('该操作需要主管权限');
      } else {
        const msg = err instanceof Error ? err.message : '处置失败';
        setBanner(msg);
        void MessagePlugin.error(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubmit = async (payload: { type: MarkType; reason: string }) => {
    if (!selection) return;
    if (!session) {
      setAddError('会话已失效，请刷新页面');
      return;
    }
    try {
      const mark = await addMark({
        project_id: projectId,
        start: selection.start,
        end: selection.end,
        type: payload.type,
        reason: payload.reason
      }, session);
      setTranscript((prev) => (prev ? { ...prev, marks: [...prev.marks, mark] } : prev));
      setDialogOpen(false);
      setSelection(null);
      setAddError(null);
      selectMark(mark.id);
      void MessagePlugin.success('已新增标记');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MARK_EXISTS') {
        const existing = marks.find((m) => m.start === selection.start && m.end === selection.end);
        setAddError('该片段已被标记');
        if (existing) selectMark(existing.id);
      } else {
        setAddError(err instanceof Error ? err.message : '新增失败');
      }
    }
  };

  const toggleLegend = (t: MarkType) => setActiveType((cur) => (cur === t ? null : t));

  if (authError) {
    return <div className="page-loading" data-testid="auth-error">会话无效：{authError}</div>;
  }
  if (!transcript || !session) {
    return <div className="page-loading" data-testid="page-loading">正在加载转写全文…</div>;
  }

  return (
    <div className="sensitive-page" data-testid="sensitive-page" data-account={supervisor ? 'supervisor' : 'staff'} data-pending={pending}>
      <header className="page-header">
        <div className="header-title">
          <h1>敏感内容标红视图与逐条处置</h1>
          <span className="header-sub">工作台 / 个人 IP 内容助手 / 项目 {projectId}</span>
        </div>
        <div className="header-actions">
          <span className="session-badge" data-testid="session-badge" data-supervisor={supervisor ? '1' : '0'}>
            当前登录：{session.name}（{supervisor ? '主管' : '普通员工'}）
          </span>
          <a
            className="session-switch"
            data-testid="session-switch"
            href={actor === 'agent' ? '/' : '/?as=agent'}
            onClick={(e) => {
              e.preventDefault();
              // 登出：撤销服务端会话记录并清掉本地令牌，再用目标演示账号重新登录。
              revokeSession(session.token);
              window.sessionStorage.removeItem(SESSION_KEY);
              window.location.assign(actor === 'agent' ? '/' : '/?as=agent');
            }}
          >
            {actor === 'agent' ? '切回主管演示账号' : '切换演示账号'}
          </a>
          <div className="pending-chip" data-testid="pending-count">
            待处置 <strong>{pending}</strong> 条
          </div>
        </div>
      </header>

      {pending === 0 && marks.length > 0 && (
        <ReadyBanner onGoPublish={() => void MessagePlugin.success('已进入发布流程（演示）')} />
      )}
      {banner && <div className="page-banner" data-testid="page-banner">{banner}</div>}

      <LegendBar activeType={activeType} onToggleType={toggleLegend} />

      <div className="page-body">
        <section className="panel panel-left">
          <div className="panel-head">
            <h2>转写全文</h2>
            {selection && (
              <button type="button" className="btn btn-primary btn-sm" data-testid="open-add-dialog"
                onClick={() => { setAddError(null); setDialogOpen(true); }}>
                新增标记（选中 {selection.text.length} 字）
              </button>
            )}
          </div>
          <SensitiveTextViewer
            text={transcript.text}
            segments={segments}
            activeMarkIds={activeMarkIds}
            onSegmentClick={handleSegmentClick}
            onSelection={(sel) => setSelection(sel)}
          />
        </section>

        <section className="panel panel-right">
          <div className="panel-head">
            <h2>标记列表</h2>
            <span className="panel-sub">共 {filtered.length} / {marks.length} 条</span>
          </div>
          <MarkFilterBar filter={filter} onChange={setFilter} />
          <div className="list-scroll" ref={listRef}>
            <MarkList marks={filtered} activeMarkId={navId} onSelect={selectMark} />
          </div>
          <DispositionPanel
            mark={selectedMark}
            isSupervisor={supervisor}
            busy={busy}
            onApply={handleApply}
          />
        </section>
      </div>

      <footer className="page-foot">
        <span>快捷键：J 下一条待处置 / K 上一条；输入框内不响应。</span>
      </footer>

      <SelectionAddDialog
        open={dialogOpen}
        selection={selection}
        error={addError}
        onCancel={() => { setDialogOpen(false); setAddError(null); }}
        onSubmit={handleAddSubmit}
      />
    </div>
  );
}