import type { ModelAsset, ModelAssetType, TaskCategory, TeamTask } from '../types';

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

export function inferAssetType(
  asset: Pick<ModelAsset, 'assetType' | 'id' | 'category'>
): ModelAssetType {
  if (asset.assetType === 'troop' || asset.assetType === 'weapon' || asset.assetType === 'hero_head') {
    return asset.assetType;
  }
  const id = (asset.id || '').toLowerCase();
  const cat = (asset.category || '').toLowerCase();
  if (id.startsWith('head_') || cat.includes('头模')) {
    return 'hero_head';
  }
  if (
    id.startsWith('wp_') ||
    id.startsWith('cannon_') ||
    id.startsWith('dyzz_dp') ||
    cat.includes('盾牌') ||
    cat.includes('火炮') ||
    cat.includes('武器模') ||
    cat.includes('枪械') ||
    cat.includes('弓弩')
  ) {
    return 'weapon';
  }
  return 'troop';
}
