import React, { useMemo } from 'react';
import { ArrowRight, Users } from 'lucide-react';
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
}) => {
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

  return (
    <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 via-white to-slate-50 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {uniqueOwners.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {uniqueOwners.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-blue-800 shadow-2xs"
                  >
                    <MemberAvatar member={memberByName.get(name)} nameFallback={name} size="xs" />
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                当前暂未认领 · 欢迎组队加入
              </span>
            )}
          </div>
          {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
        </div>

        <button
          onClick={onJumpToTasks}
          className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs hover:bg-blue-50"
        >
          去分工页加入 / 调整任务
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {tasks.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
          {tasks.map((task) => {
            const owners = getTaskAssignees(task);
            const cat = normalizeTaskCategory(task.category);
            return (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-semibold text-slate-400">
                      {task.id}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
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
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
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
                  <StatusBadge status={task.status} compact />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
