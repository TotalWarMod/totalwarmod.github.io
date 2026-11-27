export interface SiteConfig {
  owner: string;
  repo: string;
  branch: string;
  siteTitle: string;
  subtitle: string;
  mapTargetMax: number;
  mapTargetIdeal: number;
}

export type MemberRole = 'admin' | 'editor' | 'viewer';
export type EditScope =
  | 'all'
  | 'plan'
  | 'map'
  | 'armours'
  | 'jiashen'
  | 'shaosong'
  | 'yuanmo'
  | 'frontier'
  | 'gallery';

export interface PermissionMember {
  username: string;
  displayName: string;
  role: MemberRole;
  scopes: EditScope[];
  note: string;
}

export interface PermissionsData {
  updatedAt: string;
  defaultPublishMode: 'direct' | 'pr';
  members: PermissionMember[];
  scopeLabels: Record<string, string>;
}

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

export interface MapRegion {
  key: string;
  name: string;
  province: string;
  theater: string;
  source: 'vanilla' | 'rtz' | 'mea' | 'syx' | string;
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

export interface ArmourItem {
  id: string;
  name: string;
  modScope: 'jiashen' | 'shaosong_yuanmo' | string;
  pool: string;
  armourClass: string;
  weight: 'light' | 'medium' | 'heavy' | string;
  helmet: string;
  colours: string;
  channelMaskNote: string;
  hasHuanbi: boolean;
  banMongolHanStyle: boolean;
  note: string;
  images: UploadedImage[];
}

export interface ArmoursData {
  version: string;
  armours: ArmourItem[];
}

export interface UnitLine {
  id: string;
  name: string;
  camp: string;
  shared: boolean;
  note: string;
}

export interface UnitItem {
  id: string;
  name: string;
  lineId: string;
  tier: number;
  role: string;
  factions: string;
  armourId: string;
  overrideLook: string;
  cap: number;
  note: string;
  cardImage: string;
}

export interface ModUnitsData {
  modId: 'jiashen' | 'shaosong' | 'yuanmo' | 'frontier';
  modName: string;
  maxTier: number;
  rulesSummary: string;
  lines: UnitLine[];
  units: UnitItem[];
}

export interface GalleryData {
  version: string;
  items: UploadedImage[];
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

export interface CommitEntry {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string;
  avatarUrl: string;
  date: string;
  htmlUrl: string;
}
