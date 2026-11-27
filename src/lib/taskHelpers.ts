import type { TaskCategory, TeamTask } from '../types';

export function normalizeTaskCategory(cat: string): TaskCategory {
  if (cat === 'balance') return 'unit_design';
  const valid: TaskCategory[] = [
    'map',
    'scenario',
    'unit_design',
    'model',
    'animation',
    'mechanics',
    'qa',
    'integration',
  ];
  return valid.includes(cat as TaskCategory) ? (cat as TaskCategory) : 'mechanics';
}

export function getTaskAssignees(task: Pick<TeamTask, 'assignee' | 'assignees'>): string[] {
  const out: string[] = [];
  if (Array.isArray(task.assignees)) {
    for (const name of task.assignees) {
      const clean = String(name || '').trim();
      if (clean && !out.includes(clean)) out.push(clean);
    }
  }
  const legacy = String(task.assignee || '').trim();
  if (legacy && !out.includes(legacy)) {
    out.push(legacy);
  }
  return out;
}

export function isMemberOnTask(
  task: Pick<TeamTask, 'assignee' | 'assignees'>,
  nickname?: string | null
): boolean {
  if (!nickname) return false;
  return getTaskAssignees(task).includes(nickname);
}
