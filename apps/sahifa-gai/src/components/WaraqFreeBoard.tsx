import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, FileText, FolderOpen, LayoutGrid, Link2, NotebookPen, StickyNote, Trash2, Unlink, Upload, X } from 'lucide-react';
import type { SahifaBook, WaraqFlowGroup, WaraqFlowProject, WaraqFlowTask } from '../types/sahifa';

/**
 * «لوحة حرة» in ورق فلو: the structure built from the bottom up.
 * A person often starts talking about a task before there is any project, so here every paper element is created on
 * its own, with no link, and Lama links them by hand, step by step, until they reach a project:
 *   ورقة / ورق ملاحظات  →  بوك مارك (قسم من الدفتر)  →  دفتر
 *   ورقة / ورق ملاحظات  →  ملف أوراق                →  مجلد ملفات
 * Only these functional elements count in the indicators; the decorative ones (المرسام، الرسم، النص، الستكر، الصور) are not here.
 * A project that has its sections can then be adopted as a real project of «تدفق المشروع».
 */

type FreeKind = 'paper' | 'note' | 'bookmark' | 'binder_file' | 'notebook' | 'folder';
type Level = 'task' | 'group' | 'project';
interface FreeNode { id: string; kind: FreeKind; title: string; x: number; y: number; parentId?: string; done?: boolean }

const KIND: Record<FreeKind, { label: string; level: Level; track?: 'notebook' | 'binder'; icon: React.ComponentType<{ className?: string }>; tint: string }> = {
  paper: { label: 'ورقة', level: 'task', icon: FileText, tint: '#E9E2D4' },
  note: { label: 'ورق ملاحظات', level: 'task', icon: StickyNote, tint: '#E8D48A' },
  bookmark: { label: 'بوك مارك', level: 'group', track: 'notebook', icon: Bookmark, tint: '#C98A5B' },
  binder_file: { label: 'ملف أوراق', level: 'group', track: 'binder', icon: FolderOpen, tint: '#D8BC86' },
  notebook: { label: 'دفتر', level: 'project', track: 'notebook', icon: NotebookPen, tint: '#9C7B5C' },
  folder: { label: 'مجلد ملفات', level: 'project', track: 'binder', icon: LayoutGrid, tint: '#6E8A73' },
};
const LEVEL_LABEL: Record<Level, string> = { task: 'مهمة', group: 'مجموعة مهام', project: 'مشروع' };
const GROUP_OF: Record<'notebook' | 'folder', FreeKind> = { notebook: 'bookmark', folder: 'binder_file' };
const PROJECT_OF: Record<'bookmark' | 'binder_file', FreeKind> = { bookmark: 'notebook', binder_file: 'folder' };

const STORE_KEY = 'sahifa-waraq-free-v1';
const load = (): FreeNode[] => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { return []; } };
const newId = () => `fr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
const CARD_W = 150, CARD_H = 56;

interface Props {
  books: SahifaBook[];
  isNoir: boolean;
  tokens: { panelBg: string; subtleBg: string; mutedText: string; accentText: string; accentSolid: string; btnRadius: string };
  onCreateProject: (input: Omit<WaraqFlowProject, 'id' | 'createdAt'>) => WaraqFlowProject;
  onAddGroup: (projectId: string, groupInput: Omit<WaraqFlowGroup, 'id' | 'tasks' | 'linkedItems'>, createNewFolioSection?: boolean) => string;
  onAddTask: (projectId: string, groupId: string, taskInput: Omit<WaraqFlowTask, 'id' | 'completed' | 'linkedItems'>) => string;
  onToggleTask: (projectId: string, groupId: string, taskId: string) => void;
  onAdopted: (projectId: string) => void;
}

export function WaraqFreeBoard({ books, tokens, onCreateProject, onAddGroup, onAddTask, onToggleTask, onAdopted }: Props) {
  const { subtleBg, mutedText, accentText, accentSolid, btnRadius } = tokens;
  const [nodes, setNodes] = useState<FreeNode[]>(load);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [adoptBook, setAdoptBook] = useState<Record<string, string>>({});
  const boardRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean; sx: number; sy: number } | null>(null);

  useEffect(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(nodes)); } catch { /* storage unavailable */ } }, [nodes]);
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (!hint) return; const t = setTimeout(() => setHint(''), 3200); return () => clearTimeout(t); }, [hint]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const childrenOf = (id: string) => nodes.filter((n) => n.parentId === id);
  const rootOf = (n: FreeNode): FreeNode => { let r = n; const seen = new Set<string>(); while (r.parentId && byId.get(r.parentId) && !seen.has(r.id)) { seen.add(r.id); r = byId.get(r.parentId)!; } return r; };

  // ---- the indicators: only the functional paper elements count
  const kpi = useMemo(() => {
    const tasks = nodes.filter((n) => KIND[n.kind].level === 'task');
    const nonProject = nodes.filter((n) => KIND[n.kind].level !== 'project');
    const linked = nonProject.filter((n) => n.parentId).length;
    const aimless = nonProject.filter((n) => KIND[rootOf(n).kind].level !== 'project').length;
    const ready = nodes.filter((n) => KIND[n.kind].level === 'project' && childrenOf(n.id).length > 0).length;
    const count = (k: FreeKind) => nodes.filter((n) => n.kind === k).length;
    return {
      total: nodes.length, linkPct: nonProject.length ? Math.round((linked / nonProject.length) * 100) : 0,
      done: tasks.filter((t) => t.done).length, tasks: tasks.length, aimless, ready, count,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes]);

  // ---- creating: any element, on its own, wherever there is room
  const create = (kind: FreeKind, at?: { x: number; y: number }, parentId?: string, title?: string) => {
    const n: FreeNode = {
      id: newId(), kind, title: title ?? '', parentId,
      x: at?.x ?? 0.15 + Math.random() * 0.7, y: at?.y ?? (KIND[kind].level === 'project' ? 0.15 : KIND[kind].level === 'group' ? 0.42 : 0.72) + (Math.random() - 0.5) * 0.12,
      ...(KIND[kind].level === 'task' ? { done: false } : {}),
    };
    setNodes((list) => [...list, n]);
    if (title === undefined) setEditing(n.id);
    return n;
  };
  const patch = (id: string, p: Partial<FreeNode>) => setNodes((list) => list.map((n) => (n.id === id ? { ...n, ...p } : n)));
  const remove = (id: string) => {
    setNodes((list) => list.filter((n) => n.id !== id).map((n) => (n.parentId === id ? { ...n, parentId: undefined } : n)));
    setSelected((s) => s.filter((x) => x !== id));
  };

  // ---- linking: a child is dropped on the element it belongs to. Papers dropped straight on a دفتر / مجلد go into a
  // new section of it, so the three levels always hold
  const link = (childId: string, parentId: string) => {
    const c = byId.get(childId), p = byId.get(parentId);
    if (!c || !p || c.id === p.id) return;
    const cl = KIND[c.kind].level, pl = KIND[p.kind].level;
    if (cl === 'task' && pl === 'group') { patch(c.id, { parentId: p.id }); setHint(`ربطتِ «${c.title || KIND[c.kind].label}» بـ ${KIND[p.kind].label}`); return; }
    if (cl === 'task' && pl === 'project') {
      const gk = GROUP_OF[p.kind as 'notebook' | 'folder'];
      const g = create(gk, { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 }, p.id, KIND[gk].label === 'بوك مارك' ? 'قسم جديد' : 'ملف جديد');
      patch(c.id, { parentId: g.id });
      setHint(`أنشأتُ ${KIND[gk].label} داخل ${KIND[p.kind].label} وحطيت الورقة فيه`);
      return;
    }
    if (cl === 'group' && pl === 'project') {
      if (KIND[c.kind].track !== KIND[p.kind].track) { setHint(`${KIND[c.kind].label} يرتبط بـ ${KIND[PROJECT_OF[c.kind as 'bookmark' | 'binder_file']].label} فقط`); return; }
      patch(c.id, { parentId: p.id }); setHint(`ربطتِ ${KIND[c.kind].label} بـ ${KIND[p.kind].label}`); return;
    }
    setHint(`الربط يصعد: ${LEVEL_LABEL[cl]} ← ${cl === 'task' ? 'مجموعة مهام' : 'مشروع'}`);
  };

  // ---- gathering selected elements upward: they get a new parent of the next level
  const gatherOptions = (): FreeKind[] => {
    const sel = selected.map((id) => byId.get(id)).filter(Boolean) as FreeNode[];
    if (sel.length === 0) return [];
    const lv = new Set(sel.map((n) => KIND[n.kind].level));
    if (lv.size !== 1) return [];
    const level = [...lv][0];
    if (level === 'task') return ['bookmark', 'binder_file'];
    if (level === 'group') {
      const tr = new Set(sel.map((n) => KIND[n.kind].track));
      return tr.size === 1 ? [[...tr][0] === 'notebook' ? 'notebook' : 'folder'] : [];
    }
    return [];
  };
  const gather = (kind: FreeKind) => {
    const sel = selected.map((id) => byId.get(id)).filter(Boolean) as FreeNode[];
    const cx = sel.reduce((s, n) => s + n.x, 0) / sel.length, cy = Math.min(...sel.map((n) => n.y));
    const p = create(kind, { x: cx, y: Math.max(0.08, cy - 0.22) });
    setNodes((list) => list.map((n) => (selected.includes(n.id) ? { ...n, parentId: p.id } : n)));
    setSelected([]);
  };

  // ---- رتّبي الهدف: each project with its sections and papers laid out as a tree, the loose ones in the bottom row
  const arrange = () => {
    const pos = new Map<string, { x: number; y: number }>();
    const projects = nodes.filter((n) => KIND[n.kind].level === 'project');
    const colW = 1 / Math.max(1, projects.length + 1);
    projects.forEach((p, i) => {
      const px = colW * (i + 0.5);
      pos.set(p.id, { x: px, y: 0.1 });
      const groups = childrenOf(p.id);
      groups.forEach((g, j) => {
        const gx = px + (j - (groups.length - 1) / 2) * Math.min(colW / Math.max(1, groups.length), 0.2);
        pos.set(g.id, { x: gx, y: 0.36 });
        childrenOf(g.id).forEach((t, k) => pos.set(t.id, { x: gx + (k % 2 ? 0.035 : -0.035), y: 0.56 + Math.floor(k / 2) * 0.1 + (k % 2) * 0.03 }));
      });
    });
    const loose = nodes.filter((n) => !pos.has(n.id));
    // loose groups keep their papers just under them; the rest go into the column on the left
    const looseGroups = loose.filter((n) => KIND[n.kind].level === 'group');
    looseGroups.forEach((g, j) => {
      const gx = 1 - colW * 0.5, gy = 0.12 + j * 0.3;
      pos.set(g.id, { x: gx, y: gy });
      childrenOf(g.id).forEach((t, k) => pos.set(t.id, { x: gx + (k % 2 ? 0.05 : -0.05), y: gy + 0.12 + Math.floor(k / 2) * 0.09 }));
    });
    nodes.filter((n) => !pos.has(n.id)).forEach((n, k) => pos.set(n.id, { x: 0.08 + (k % 8) * 0.12, y: 0.9 - Math.floor(k / 8) * 0.09 }));
    setNodes((list) => list.map((n) => ({ ...n, ...clampPos(pos.get(n.id) ?? n) })));
  };
  const clampPos = (p: { x: number; y: number }) => ({
    x: Math.min(1 - CARD_W / 2 / size.w, Math.max(CARD_W / 2 / size.w, p.x)),
    y: Math.min(1 - CARD_H / 2 / size.h, Math.max(CARD_H / 2 / size.h, p.y)),
  });

  // ---- adopting a finished project into «تدفق المشروع»
  const adopt = (p: FreeNode) => {
    const track = KIND[p.kind].track!;
    const groups = childrenOf(p.id);
    const bookId = track === 'notebook' ? adoptBook[p.id] || books[0]?.id : undefined;
    const proj = onCreateProject({
      title: p.title || KIND[p.kind].label, subtitle: `من اللوحة الحرة · ${KIND[p.kind].label}`,
      mode: 'story', paperTrack: track, bookId, folioLinked: track === 'binder', groups: [], linkedItems: [],
    });
    groups.forEach((g, gi) => {
      const gid = onAddGroup(proj.id, {
        title: g.title || `${KIND[g.kind].label} ${gi + 1}`,
        unitLabel: KIND[g.kind].label,
        ...(track === 'notebook' ? { bookmarkLabel: g.title || `بوك مارك ${gi + 1}`, bookmarkColor: '#B68942' } : {}),
      }, track === 'binder');
      childrenOf(g.id).forEach((t) => {
        const tid = onAddTask(proj.id, gid, { title: t.title || KIND[t.kind].label, unitLabel: KIND[t.kind].label });
        if (t.done) onToggleTask(proj.id, gid, tid);
      });
    });
    const subtree = new Set([p.id, ...groups.map((g) => g.id), ...groups.flatMap((g) => childrenOf(g.id).map((t) => t.id))]);
    setNodes((list) => list.filter((n) => !subtree.has(n.id)));
    onAdopted(proj.id);
  };

  // ---- carrying a card; dropping it on another card links it
  const toLocal = (cx: number, cy: number) => {
    const r = boardRef.current!.getBoundingClientRect();
    return { x: (cx - r.left) / r.width, y: (cy - r.top) / r.height };
  };
  const cardUnder = (cx: number, cy: number, self: string) =>
    document.elementsFromPoint(cx, cy).map((el) => (el as HTMLElement).closest?.('[data-free-node]') as HTMLElement | null)
      .find((el) => el && el.dataset.freeNode !== self)?.dataset.freeNode ?? null;
  const onCardDown = (e: React.PointerEvent, n: FreeNode) => {
    if ((e.target as HTMLElement).closest('button,input')) return;
    const p = toLocal(e.clientX, e.clientY);
    drag.current = { id: n.id, dx: n.x - p.x, dy: n.y - p.y, moved: false, sx: e.clientX, sy: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onCardMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
    d.moved = true;
    const p = toLocal(e.clientX, e.clientY);
    patch(d.id, clampPos({ x: p.x + d.dx, y: p.y + d.dy }));
    setDropTarget(cardUnder(e.clientX, e.clientY, d.id));
  };
  const onCardUp = (e: React.PointerEvent, n: FreeNode) => {
    const d = drag.current;
    drag.current = null;
    setDropTarget(null);
    if (!d) return;
    if (!d.moved) {
      setSelected((s) => (e.shiftKey || e.ctrlKey || e.metaKey ? (s.includes(n.id) ? s.filter((x) => x !== n.id) : [...s, n.id]) : s.includes(n.id) && s.length === 1 ? [] : [n.id]));
      return;
    }
    const target = cardUnder(e.clientX, e.clientY, n.id);
    if (target) link(n.id, target);
  };

  const options = gatherOptions();
  const selNodes = selected.map((id) => byId.get(id)).filter(Boolean) as FreeNode[];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* indicators */}
      <div className="px-4 pt-3 pb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 shrink-0 text-[11px]">
        {[
          ['العناصر', kpi.total], ['نسبة الترابط', `${kpi.linkPct}%`], ['مهام منجزة', `${kpi.done}/${kpi.tasks}`],
          ['بلا هدف', kpi.aimless], ['مشاريع جاهزة للاعتماد', kpi.ready],
        ].map(([l, v]) => (
          <span key={l as string} className="flex items-baseline gap-1.5"><span className={mutedText}>{l}</span><b className="font-display text-sm">{v}</b></span>
        ))}
        <span className={`flex items-baseline gap-3 ${mutedText}`}>
          {(Object.keys(KIND) as FreeKind[]).map((k) => <span key={k}>{KIND[k].label} {kpi.count(k)}</span>)}
        </span>
      </div>

      {/* creating any element on its own, and acting on the selection */}
      <div className="px-4 pb-2.5 flex flex-wrap items-center gap-1.5 shrink-0">
        {(Object.keys(KIND) as FreeKind[]).map((k) => {
          const Icon = KIND[k].icon;
          return (
            <button key={k} type="button" onClick={() => create(k)} title={`${KIND[k].label} · ${LEVEL_LABEL[KIND[k].level]}`}
              className={`h-8 px-2.5 text-xs flex items-center gap-1.5 cursor-pointer bg-white/[0.05] hover:bg-white/[0.1] ${btnRadius}`}>
              <Icon className="w-3.5 h-3.5" /><span>{KIND[k].label}</span>
            </button>
          );
        })}
        <span className="flex-1" />
        {options.map((k) => (
          <button key={k} type="button" onClick={() => gather(k)} className={`h-8 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${btnRadius} ${accentSolid}`}>
            <Link2 className="w-3.5 h-3.5" />اجمعيها في {KIND[k].label}
          </button>
        ))}
        {selNodes.length > 0 && (
          <button type="button" onClick={() => setSelected([])} className={`h-8 px-2.5 text-xs cursor-pointer ${mutedText} hover:text-white`}>
            إلغاء التحديد ({selNodes.length})
          </button>
        )}
        <button type="button" onClick={arrange} disabled={nodes.length === 0}
          className={`h-8 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 ${btnRadius}`}>
          <LayoutGrid className="w-3.5 h-3.5" />رتّبي الهدف
        </button>
      </div>

      {/* the board */}
      <div ref={boardRef} className={`relative flex-1 min-h-0 mx-4 mb-4 overflow-hidden ${btnRadius} ${subtleBg.replace(/border-\S+/g, '')}`}
        onPointerDown={(e) => { if (e.target === e.currentTarget) setSelected([]); }}>
        {nodes.length === 0 && (
          <div className={`absolute inset-0 flex flex-col items-center justify-center gap-1 text-center px-6 ${mutedText}`}>
            <p className="text-sm">ابدئي من أي عنصر: ورقة، ملاحظة، بوك مارك، ملف، دفتر أو مجلد.</p>
            <p className="text-xs">كل عنصر يبدأ لحاله. اسحبيه فوق العنصر اللي ينتمي له ليرتبط، أو حدّدي عدة عناصر واجمعيها في مستوى أعلى.</p>
          </div>
        )}

        {/* the links, from each element up to its parent */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {nodes.filter((n) => n.parentId && byId.get(n.parentId)).map((n) => {
            const p = byId.get(n.parentId!)!;
            const x1 = n.x * size.w, y1 = n.y * size.h - CARD_H / 2, x2 = p.x * size.w, y2 = p.y * size.h + CARD_H / 2;
            const my = (y1 + y2) / 2;
            return <path key={n.id} d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`} fill="none" stroke={KIND[p.kind].tint} strokeOpacity={0.75} strokeWidth={1.6} />;
          })}
        </svg>

        {nodes.map((n) => {
          const meta = KIND[n.kind];
          const Icon = meta.icon;
          const kids = childrenOf(n.id);
          const isSel = selected.includes(n.id);
          const isDrop = dropTarget === n.id;
          const isProject = meta.level === 'project';
          return (
            <div key={n.id} data-free-node={n.id}
              onPointerDown={(e) => onCardDown(e, n)} onPointerMove={onCardMove} onPointerUp={(e) => onCardUp(e, n)}
              className={`absolute select-none touch-none cursor-grab active:cursor-grabbing ${btnRadius} transition-shadow ${
                isDrop ? 'ring-2 ring-[#E5BD7E]' : isSel ? 'ring-2 ring-white/70' : ''}`}
              style={{ left: n.x * size.w - CARD_W / 2, top: n.y * size.h - CARD_H / 2, width: CARD_W, minHeight: CARD_H,
                background: `linear-gradient(90deg, ${meta.tint}26, ${meta.tint}10)`, boxShadow: '0 6px 18px -8px rgba(0,0,0,0.7)' }}>
              <div className="flex items-start gap-1.5 p-2">
                <span className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center" style={{ background: meta.tint, color: '#1C160C' }}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <div className="flex-1 min-w-0">
                  {editing === n.id ? (
                    <input autoFocus defaultValue={n.title} placeholder={meta.label}
                      onBlur={(e) => { patch(n.id, { title: e.target.value.trim() }); setEditing(null); }}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }}
                      className="w-full bg-transparent text-xs font-semibold outline-none placeholder:text-white/35" />
                  ) : (
                    <div onDoubleClick={() => setEditing(n.id)} className={`text-xs font-semibold truncate ${n.done ? 'line-through opacity-60' : ''}`} title="انقر مرتين لتغيير الاسم">
                      {n.title || meta.label}
                    </div>
                  )}
                  <div className={`text-[10px] truncate ${mutedText}`}>
                    {LEVEL_LABEL[meta.level]}{kids.length ? ` · ${kids.length}` : ''}{!n.parentId && !isProject ? ' · بلا هدف' : ''}
                  </div>
                </div>
                <div className="flex flex-col gap-0.5 shrink-0">
                  {meta.level === 'task' && (
                    <button type="button" onClick={() => patch(n.id, { done: !n.done })} title={n.done ? 'لم تُنجز' : 'أُنجزت'}
                      className={`w-4 h-4 rounded flex items-center justify-center cursor-pointer ${n.done ? accentSolid : 'bg-white/10 hover:bg-white/20'}`}>
                      {n.done && <Check className="w-3 h-3" />}
                    </button>
                  )}
                  {n.parentId && (
                    <button type="button" onClick={() => patch(n.id, { parentId: undefined })} title="فك الربط" className={`w-4 h-4 flex items-center justify-center cursor-pointer ${mutedText} hover:text-white`}>
                      <Unlink className="w-3 h-3" />
                    </button>
                  )}
                  <button type="button" onClick={() => remove(n.id)} title="حذف" className={`w-4 h-4 flex items-center justify-center cursor-pointer ${mutedText} hover:text-white`}>
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              {isProject && kids.length > 0 && (
                <div className="px-2 pb-2 flex items-center gap-1">
                  {meta.track === 'notebook' && books.length > 0 && (
                    <select value={adoptBook[n.id] || books[0].id} onChange={(e) => setAdoptBook((m) => ({ ...m, [n.id]: e.target.value }))}
                      className="flex-1 min-w-0 h-6 text-[10px] bg-black/30 rounded outline-none cursor-pointer" title="الدفتر الذي يرتبط به المشروع">
                      {books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  )}
                  <button type="button" onClick={() => adopt(n)} title="اعتماده مشروعاً في تدفق المشروع"
                    className={`h-6 px-2 text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 rounded ${accentSolid}`}>
                    <Upload className="w-3 h-3" />اعتماد
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {hint && (
          <div className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 text-xs bg-black/70 ${btnRadius} ${accentText} flex items-center gap-2`}>
            {hint}
            <button type="button" onClick={() => setHint('')} className="cursor-pointer"><X className="w-3 h-3" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
