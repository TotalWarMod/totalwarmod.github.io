export interface SiteConfig {
  owner: string;
  repo: string;
  branch: string;
  siteTitle: string;
  subtitle: string;
  mapTargetMax: number;
  mapTargetIdeal: number;
  syncApiUrl?: string;
}

export type WorkStatus = 'todo' | 'in_progress' | 'done';
export type ModScopeId = 'all' | 'jiashen' | 'shaosong' | 'yuanmo';

export interface UploadedImage {
  id: string;
  url: string;
  rawUrl?: string;
  repoPath?: string;
  caption: string;
  category: string;
  tags?: string[];
  uploadedBy: string;
  uploadedAt: string;
  width?: number;
  height?: number;
  sizeKB?: number;
}

// 1. Team Members (Zero-GitHub registration & login)
export interface TeamMember {
  id: string;
  nickname: string;
  role: string;
  pinHash: string;
  specialty: string;
  contact: string;
  avatarUrl?: string;
  isAdmin: boolean;
  joinedAt: string;
}

export interface MembersData {
  version: string;
  members: TeamMember[];
}

export interface AuthState {
  token: string;
  login: string;
  name: string;
  avatarUrl: string;
  repoExists: boolean;
  repoPerms: {
    admin: boolean;
    push: boolean;
    pull: boolean;
  };
  publishMode: 'direct' | 'pr';
}

// 2. Bug Tracker
export type BugSeverity = 'P0' | 'P1' | 'P2' | 'P3';
export type BugStatus = 'open' | 'in_progress' | 'resolved' | 'wontfix';

export interface BugItem {
  id: string;
  title: string;
  modId: ModScopeId;
  category: string;
  severity: BugSeverity;
  status: BugStatus;
  assignee: string;
  reporter: string;
  description: string;
  resolution: string;
  screenshots: UploadedImage[];
  createdAt: string;
  updatedAt: string;
}

export interface BugsData {
  version: string;
  bugs: BugItem[];
}

// 3. Team Task Division (Supports multiple participants per task!)
export type TaskCategory =
  | 'map'
  | 'scenario'
  | 'unit_design'
  | 'model'
  | 'animation'
  | 'mechanics'
  | 'qa'
  | 'integration';

export interface TeamTask {
  id: string;
  title: string;
  modId: ModScopeId;
  lineTag: string;
  category: TaskCategory | 'balance';
  status: WorkStatus;
  priority: 'P0' | 'P1' | 'P2';
  assignee?: string;
  assignees?: string[];
  description: string;
  skillDocHint: string;
  createdBy: string;
  updatedAt: string;
  tags?: string[];
}

export interface TasksData {
  version: string;
  tasks: TeamTask[];
}

// 4. Standalone Model Assets Catalog (Split into Troop / Weapon / Hero Head)
export type AssetLocationType = 'in_pack' | 'external_url';
export type ModelAssetType = 'troop' | 'weapon' | 'hero_head';

export interface ModelAsset {
  id: string;
  name: string;
  assetType?: ModelAssetType;
  modScope: 'jiashen' | 'shaosong' | 'yuanmo' | 'shaosong_yuanmo' | 'shared' | string;
  category: string;
  realism: 'historical' | 'wh_usable' | string;
  armourClass: string;
  weight: string;
  helmet: string;
  colours: string;
  channelMaskNote: string;
  hasHuanbi: boolean;
  banMongolHanStyle: boolean;
  locationType: AssetLocationType;
  packLocation: string;
  externalUrl: string;
  extractCode: string;
  fileFormat: string;
  status: WorkStatus;
  note: string;
  screenshots: UploadedImage[];
  uploadedBy: string;
  updatedAt: string;
}

export interface ModelAssetsData {
  version: string;
  assets: ModelAsset[];
}

// 5. Hierarchical Mod Units (MajorLine -> SubLine -> Unit with stats & traits)
export interface MajorLine {
  id: string;
  name: string;
  camp: string;
  shared: boolean;
  note: string;
}

export interface SubLine {
  id: string;
  majorLineId: string;
  name: string;
  factions: string;
  modelAssetId: string;
  status: WorkStatus;
  assignee: string;
  note: string;
  isPersonal?: boolean;
  lineKind?: 'core' | 'gunpowder' | 'personal' | 'frontier';
}

export interface PlayableFactionRoster {
  id: string;
  name: string;
  camp: string;
  tierGroup: 'core' | 'normal';
  targetMin: number;
  targetMax: number;
  subLineIds: string[];
  personalSubLineId?: string;
  note: string;
}

export interface UnitStats {
  men: number;
  cost: number;
  upkeep: number;
  armour: number;
  meleeAttack: number;
  meleeDefence: number;
  chargeBonus: number;
  morale: number;
  missileDamage: number;
  ammo: number;
  range: number;
  shieldBlock: number;
  speed: number;
}

export interface UnitItem {
  id: string;
  name: string;
  lineId: string;
  subLineId: string;
  tier: number;
  role: string;
  factions: string;
  armourId: string;
  overrideLook: string;
  cap: number;
  note: string;
  cardImage: string;
  stats: UnitStats;
  traits: string[];
  formations: string[];
}

export interface UnitDesignGuideSection {
  heading: string;
  points: string[];
}

export interface UnitDesignGuide {
  title: string;
  statusBadge: string;
  ownerNote: string;
  summary: string;
  relatedTaskId?: string;
  rules: UnitDesignGuideSection[];
}

export interface ModUnitsData {
  modId: 'jiashen' | 'shaosong' | 'yuanmo';
  modName: string;
  maxTier: number;
  rulesSummary: string;
  majorLines: MajorLine[];
  subLines: SubLine[];
  units: UnitItem[];
  playableFactions?: PlayableFactionRoster[];
  designGuide?: UnitDesignGuide;
}

// 6. Map & Gallery (Light Theme)
export interface MapRegion {
  key: string;
  name: string;
  province: string;
  theater: string;
  source: string;
  isPass: boolean;
  isCapital: boolean;
  status: 'keep' | 'delete';
  reason: string;
  q?: number;
  r?: number;
  note: string;
}

export interface MapRegionsData {
  version: string;
  targetMax: number;
  targetIdeal: number;
  regions: MapRegion[];
  mapImages: UploadedImage[];
}

export interface GalleryData {
  version: string;
  items: UploadedImage[];
}

export interface CommitEntry {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string;
  avatarUrl: string;
  date: string;
  htmlUrl: string;
}

// 7. Release Status & Changelog (e.g. V2.7)
export interface ReleaseRepoRef {
  name: string;
  label: string;
  commit: string;
  url: string;
}

export interface ReleaseMetric {
  value: string;
  label: string;
  detail: string;
}

export interface ReleaseChangeItem {
  id: string;
  tag: string;
  title: string;
  detail: string;
}

export interface ReleaseRecord {
  versionTag: string;
  title: string;
  subtitle: string;
  status: 'released' | 'beta' | 'in_progress';
  statusLabel: string;
  releasedAt: string;
  branches: string[];
  repos: ReleaseRepoRef[];
  metrics: ReleaseMetric[];
  changes: ReleaseChangeItem[];
  resolvedBugs: string[];
}

export interface ReleasesData {
  version: string;
  current: ReleaseRecord;
}
