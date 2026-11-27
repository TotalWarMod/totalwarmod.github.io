import React, { useMemo, useState } from 'react';
import { marked } from 'marked';
import { Download, Edit3, Eye, Save, Loader2 } from 'lucide-react';
import type { TeamMember, TeamTask } from '../types';
import { normalizeTaskCategory } from '../lib/taskHelpers';
import { SectionOwnersBanner } from './SectionOwnersBanner';

interface Props {
  markdown: string;
  canEdit: boolean;
  tasks: TeamTask[];
  members: TeamMember[];
  onJumpToTasks: () => void;
  onRequireLogin?: () => void;
  onSave: (nextMd: string) => Promise<void>;
}

export const PlanView: React.FC<Props> = ({
  markdown,
  canEdit,
  tasks,
  members,
  onJumpToTasks,
  onRequireLogin,
  onSave,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(markdown);
  const [saving, setSaving] = useState(false);

  const planTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const c = normalizeTaskCategory(t.category);
        return c === 'scenario' || c === 'mechanics' || c === 'integration' || c === 'qa';
      }),
    [tasks]
  );

  const html = useMemo(() => {
    return marked.parse(editing ? draft : markdown, { async: false }) as string;
  }, [editing, draft, markdown]);

  const startEdit = () => {
    setDraft(markdown);
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([editing ? draft : markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MOD_REDESIGN_MASTER_PLAN.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <SectionOwnersBanner
        title="总方案 · 剧本 / 机制 / 测试 / 版本整合负责人"
        subtitle="遇到剧本事件、新机制脚本、QA 测试或 3.1 版本整合问题时，可直接联系下方对应任务参与人"
        tasks={planTasks}
        members={members}
        onJumpToTasks={onJumpToTasks}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">三大 Mod 大修改总设计文档</h2>
          <p className="text-xs text-slate-500">
            同步仓库 <code className="rounded bg-slate-100 px-1 py-0.5 text-blue-700">public/data/plan.md</code>，支持在线 Markdown 协作编辑
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            导出 .md
          </button>
          {canEdit && !editing && (
            <button
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Edit3 className="h-3.5 w-3.5" />
              在线编辑文档
            </button>
          )}
          {!canEdit && onRequireLogin && (
            <button
              onClick={onRequireLogin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <Edit3 className="h-3.5 w-3.5" />
              登录后可在线编辑
            </button>
          )}
          {editing && (
            <>
              <button
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5" />
                取消
              </button>
              <button
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                保存文档
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="min-h-[68vh] w-full rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none"
          />
          <div className="max-h-[68vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6">
            <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs">
          <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
};
