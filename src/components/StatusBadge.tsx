import React from 'react';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import type { WorkStatus } from '../types';

export const STATUS_META: Record<
  WorkStatus,
  { label: string; bg: string; text: string; border: string; bar: string }
> = {
  done: {
    label: '已完成',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    bar: 'bg-emerald-500',
  },
  in_progress: {
    label: '进行中',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    bar: 'bg-amber-500',
  },
  todo: {
    label: '待开始',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    bar: 'bg-slate-300',
  },
};

export const StatusBadge: React.FC<{ status: WorkStatus; compact?: boolean }> = ({
  status,
  compact,
}) => {
  const m = STATUS_META[status] || STATUS_META.todo;
  const Icon = status === 'done' ? CheckCircle2 : status === 'in_progress' ? Clock : Circle;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${m.bg} ${m.text} ${m.border} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {m.label}
    </span>
  );
};

export const ProgressBarCard: React.FC<{
  title: string;
  subtitle?: string;
  done: number;
  inProgress: number;
  total: number;
}> = ({ title, subtitle, done, inProgress, total }) => {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const ipPct = total > 0 ? Math.round((inProgress / total) * 100) : 0;
  const todo = Math.max(0, total - done - inProgress);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-blue-600">{pct}%</span>
          <span className="text-xs text-slate-500">
            已完成 {done} / {total}
          </span>
        </div>
      </div>

      <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
          title={`已完成 ${done}`}
        />
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${Math.min(100 - pct, ipPct)}%` }}
          title={`进行中 ${inProgress}`}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          已完成 <strong>{done}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          进行中 <strong>{inProgress}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300" />
          待开始 / 待配模 <strong>{todo}</strong>
        </span>
      </div>
    </div>
  );
};
