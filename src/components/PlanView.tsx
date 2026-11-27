import React, { useMemo, useState } from 'react';
import { marked } from 'marked';
import { Download, Edit3, Eye, Save, Loader2 } from 'lucide-react';

interface Props {
  markdown: string;
  canEdit: boolean;
  onSave: (nextMd: string) => Promise<void>;
}

export const PlanView: React.FC<Props> = ({ markdown, canEdit, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(markdown);
  const [saving, setSaving] = useState(false);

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-900/70 px-5 py-3.5">
        <div>
          <h2 className="text-base font-semibold text-amber-200">三大 Mod 大修改总设计文档</h2>
          <p className="text-xs text-stone-400">
            实时同步仓库 <code className="text-stone-300">public/data/plan.md</code>，支持 Markdown 在线协作编辑
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
          >
            <Download className="h-3.5 w-3.5" />
            导出 .md
          </button>
          {canEdit && !editing && (
            <button
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400"
            >
              <Edit3 className="h-3.5 w-3.5" />
              在线编辑文档
            </button>
          )}
          {editing && (
            <>
              <button
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
              >
                <Eye className="h-3.5 w-3.5" />
                取消
              </button>
              <button
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                保存并提交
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
            className="min-h-[68vh] w-full rounded-2xl border border-stone-700 bg-stone-950 p-4 font-mono text-xs leading-relaxed text-stone-200 focus:border-amber-500 focus:outline-none"
          />
          <div className="max-h-[68vh] overflow-y-auto rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
            <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-6 md:p-8">
          <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </div>
  );
};
