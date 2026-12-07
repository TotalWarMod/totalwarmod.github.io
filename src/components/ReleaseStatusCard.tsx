import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GitBranch,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type { ReleaseRecord } from '../types';

interface Props {
  release: ReleaseRecord;
  onJumpToBugs: () => void;
  onJumpToPlan: () => void;
}

export const ReleaseStatusCard: React.FC<Props> = ({
  release,
  onJumpToBugs,
  onJumpToPlan,
}) => {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      {/* Header Strip */}
      <div className="border-b border-emerald-100/90 bg-gradient-to-r from-emerald-50/80 via-white to-teal-50/40 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Rocket className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-100/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                  {release.versionTag}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  {release.statusLabel}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  更新日期：{release.releasedAt}
                </span>
              </div>
              <h2 className="mt-1.5 text-[15px] font-bold text-slate-900">
                {release.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">{release.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onJumpToPlan}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              查看总设计文档
            </button>
            <button
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
            >
              {expanded ? (
                <>
                  收起更新明细
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  展开全部 {release.changes.length} 项更新
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Branch & Repo Commit Badges */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200/90 bg-white px-2 py-0.5 font-mono text-slate-600">
            <GitBranch className="h-3 w-3 text-emerald-600" />
            {release.branches.join(' / ')}
          </span>
          {release.repos.map((r) => (
            <a
              key={r.name}
              href={r.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200/90 bg-white px-2 py-0.5 font-mono text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
            >
              <span className="font-sans font-semibold text-slate-800">{r.label}</span>
              <span className="text-slate-400">·</span>
              <span>{r.commit}</span>
              <ExternalLink className="h-2.5 w-2.5 text-slate-400" />
            </a>
          ))}
        </div>
      </div>

      {/* 4 Key Metrics Strip */}
      <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {release.metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5"
          >
            <div className="font-mono text-sm font-extrabold text-slate-900 tabular-nums">
              {m.value}
            </div>
            <div className="mt-0.5 text-[12px] font-semibold text-slate-700">{m.label}</div>
            <div className="mt-0.5 text-[11px] text-slate-500">{m.detail}</div>
          </div>
        ))}
      </div>

      {/* Expandable 9-item Changelog + Resolved Bugs */}
      {expanded && (
        <div className="space-y-4 px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              {release.versionTag} 核心更新内容（共 {release.changes.length} 项）
            </div>
            {release.resolvedBugs.length > 0 && (
              <button
                onClick={onJumpToBugs}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                查看全部 Bug 修复记录 →
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {release.changes.map((c, idx) => (
              <div
                key={c.id}
                className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 transition hover:border-emerald-200 hover:bg-white"
              >
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 font-mono text-[10.5px] font-bold text-emerald-800">
                    {idx + 1}
                  </span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
                    {c.tag}
                  </span>
                </div>
                <h3 className="mt-2 text-[12.5px] font-bold leading-snug text-slate-900">
                  {c.title}
                </h3>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">{c.detail}</p>
              </div>
            ))}
          </div>

          {release.resolvedBugs.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
              <span className="font-semibold text-slate-600">本版已关闭 Bug：</span>
              {release.resolvedBugs.map((bugId) => (
                <button
                  key={bugId}
                  onClick={onJumpToBugs}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  {bugId}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
