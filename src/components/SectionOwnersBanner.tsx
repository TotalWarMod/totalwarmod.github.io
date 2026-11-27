import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Users } from 'lucide-react';
import type { TeamMember, TeamTask } from '../types';
import { getTaskAssignees, normalizeTaskCategory } from '../lib/taskHelpers';
import { MemberAvatar } from './MembersPanel';
import { StatusBadge } from './StatusBadge';

interface Props {
  title: string;
  subtitle?: string;
  tasks: TeamTask[];
  members: TeamMember[];
  onJumpToTasks: () => void;
  defaultExpanded?: boolean;
}

const CAT_SHORT: Record<string, string> = {
  map: '地图',
  scenario: '剧本',
  unit_design: '兵种设计与平衡',
  model: '兵种建模',
  animation: '动作移植',
  mechanics: '机制脚本',
  qa: '前期测试',
  integration: '整合发布',
};

export const SectionOwnersBanner: React.FC<Props> = ({
  title,
  subtitle,
  tasks,
  members,
  onJumpToTasks,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const memberByName = useMemo(() => {
    const m = new Map<string, TeamMember>();
    for (const mem of members) m.set(mem.nickname, mem);
    return m;
  }, [members]);

  const uniqueOwners = useMemo(() => {
    const list: string[] = [];
    for (const t of tasks) {
      for (const name of getTaskAssignees(t)) {
        if (!list.includes(name)) list.push(name);
      }
    }
    return list;
  }, [tasks]);

  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Compact single-row owner bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Users className="h-3.5 w-3.5" />
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-slate-900">{title}</span>
            {uniqueOwners.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {uniqueOwners.map((name) => {
                  const mem = memberByName.get(name);
                  return (
                    <span
                      key={name}
                      title={mem ? `${mem.nickname} · ${mem.role}${mem.contact ? ` · ${mem.contact}` : ''}` : name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-2.5 py-0.5 text-xs font-semibold text-slate-800"
                    >
                      <MemberAvatar member={mem} nameFallback={name} size="xs" />
                      {name}
                    </span>
                  );
                })}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                暂未认领 · 欢迎组队加入
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tasks.length > 0 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 tabular-nums"
            >
              <span>
                关联任务 {tasks.length} 项
                {inProgressCount > 0 ? `（${inProgressCount} 进行中）` : doneCount > 0 ? `（${doneCount} 已完成）` : ''}
              </span>
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            onClick={onJumpToTasks}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
          >
            去分工页
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable detailed task list */}
      {expanded && (
        <div className="mt-3 border-t border-slate-100 pt-3 space-y-2 animate-fade-up">
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {tasks.map((task) => {
              const owners = getTaskAssignees(task);
              const cat = normalizeTaskCategory(task.category);
              return (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {task.id}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200/80">
                        {CAT_SHORT[cat] || cat}
                      </span>
                      <span className="truncate font-semibold text-slate-800">{task.title}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {owners.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {owners.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-800"
                          >
                            <MemberAvatar
                              member={memberByName.get(name)}
                              nameFallback={name}
                              size="xs"
                            />
                            {name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-amber-700">待认领</span>
                    )}
                    <StatusBadge status={task.status} compact dot />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
