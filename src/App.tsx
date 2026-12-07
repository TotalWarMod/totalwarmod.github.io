import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Box,
  Bug,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  Compass,
  ExternalLink,
  Image as ImageIcon,
  Map as MapIcon,
  Menu,
  RefreshCw,
  Shield,
  Swords,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthState,
  BugsData,
  GalleryData,
  MapRegionsData,
  MembersData,
  ModelAssetsData,
  ModUnitsData,
  ReleasesData,
  SiteConfig,
  TaskCategory,
  TasksData,
  TeamMember,
} from './types';
import {
  getSavedMemberId,
  initSyncAuth,
  loadJsonWithLocalFallback,
  loadTextWithLocalFallback,
  persistJson,
  persistText,
  setSavedMemberId,
} from './lib/teamSync';
import { ProgressDashboard } from './components/ProgressDashboard';
import { MemberAvatar, MembersPanel } from './components/MembersPanel';
import { TasksPanel } from './components/TasksPanel';
import { BugsPanel } from './components/BugsPanel';
import { ModelAssetsPanel } from './components/ModelAssetsPanel';
import { ModUnitsWorkbench } from './components/ModUnitsWorkbench';
import { MapWorkbench } from './components/MapWorkbench';
import { PlanView } from './components/PlanView';
import { MediaGallery } from './components/MediaGallery';
import { QuickGuideModal } from './components/QuickGuideModal';

type TabId =
  | 'dashboard'
  | 'members'
  | 'tasks'
  | 'bugs'
  | 'assets'
  | 'jiashen'
  | 'shaosong'
  | 'yuanmo'
  | 'map'
  | 'plan'
  | 'gallery';

const VALID_TABS: TabId[] = [
  'dashboard',
  'members',
  'tasks',
  'bugs',
  'assets',
  'jiashen',
  'shaosong',
  'yuanmo',
  'map',
  'plan',
  'gallery',
];

function getInitialTab(): TabId {
  try {
    const t = new URLSearchParams(window.location.search).get('tab') as TabId | null;
    if (t && VALID_TABS.includes(t)) return t;
  } catch {}
  return 'dashboard';
}

export function App() {
  const [tab, setTabState] = useState<TabId>(getInitialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [returnTab, setReturnTab] = useState<TabId | null>(null);
  const [deepTaskCat, setDeepTaskCat] = useState<{ cat: 'all' | TaskCategory; nonce: number }>({
    cat: 'all',
    nonce: 0,
  });
  const [deepSubLine, setDeepSubLine] = useState<{ subLineId: string | null; nonce: number }>({
    subLineId: null,
    nonce: 0,
  });

  const [cfg, setCfg] = useState<SiteConfig | null>(null);
  const [syncAuth, setSyncAuth] = useState<AuthState | null>(null);
  const [membersData, setMembersData] = useState<MembersData | null>(null);
  const [currentMember, setCurrentMember] = useState<TeamMember | null>(null);

  const [tasksData, setTasksData] = useState<TasksData | null>(null);
  const [bugsData, setBugsData] = useState<BugsData | null>(null);
  const [assetsData, setAssetsData] = useState<ModelAssetsData | null>(null);
  const [jiashenData, setJiashenData] = useState<ModUnitsData | null>(null);
  const [shaosongData, setShaosongData] = useState<ModUnitsData | null>(null);
  const [yuanmoData, setYuanmoData] = useState<ModUnitsData | null>(null);
  const [mapData, setMapData] = useState<MapRegionsData | null>(null);
  const [planMd, setPlanMd] = useState('');
  const [galleryData, setGalleryData] = useState<GalleryData | null>(null);
  const [releasesData, setReleasesData] = useState<ReleasesData | null>(null);

  const [loading, setLoading] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err'; link?: string } | null>(null);

  const setTab = (next: TabId, opts?: { keepDeep?: boolean; keepReturn?: boolean }) => {
    setTabState(next);
    setMobileMenuOpen(false);
    if (!opts?.keepDeep) {
      setDeepSubLine({ subLineId: null, nonce: 0 });
      setDeepTaskCat({ cat: 'all', nonce: 0 });
    }
    if (!opts?.keepReturn && next !== 'members') {
      setReturnTab(null);
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    } catch {}
  };

  const jumpToTasks = (cat: 'all' | TaskCategory = 'all') => {
    setDeepTaskCat((prev) => ({ cat, nonce: prev.nonce + 1 }));
    setTab('tasks', { keepDeep: true });
  };

  const jumpToSubLine = (modId: 'jiashen' | 'shaosong' | 'yuanmo', subLineId: string) => {
    setDeepSubLine((prev) => ({ subLineId, nonce: prev.nonce + 1 }));
    setTab(modId, { keepDeep: true });
  };

  const requireLoginFrom = (fromTab: TabId) => {
    setReturnTab(fromTab);
    setTab('members', { keepReturn: true });
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok', link?: string) => {
    setToast({ msg, type, link });
    window.setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 5000);
  };

  const loadAll = async (activeCfg: SiteConfig, activeSync: AuthState | null) => {
    setLoading(true);
    try {
      const [mem, tsk, bug, ast, js, ss, ym, mp, md, gal, rel] = await Promise.all([
        loadJsonWithLocalFallback<MembersData>('members.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<TasksData>('tasks.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<BugsData>('bugs.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<ModelAssetsData>('model_assets.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<ModUnitsData>('units_jiashen.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<ModUnitsData>('units_shaosong.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<ModUnitsData>('units_yuanmo.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<MapRegionsData>('map_regions.json', activeCfg, activeSync),
        loadTextWithLocalFallback('plan.md', activeCfg, activeSync),
        loadJsonWithLocalFallback<GalleryData>('gallery.json', activeCfg, activeSync),
        loadJsonWithLocalFallback<ReleasesData>('releases.json', activeCfg, activeSync).catch(
          () => null
        ),
      ]);
      setMembersData(mem);
      setTasksData(tsk);
      setBugsData(bug);
      setAssetsData(ast);
      setJiashenData(js);
      setShaosongData(ss);
      setYuanmoData(ym);
      setMapData(mp);
      setPlanMd(md);
      setGalleryData(gal);
      setReleasesData(rel);

      const savedId = getSavedMemberId();
      if (savedId) {
        const found = mem.members.find((m) => m.id === savedId) || null;
        setCurrentMember(found);
      }
    } catch (err: any) {
      showToast(err?.message || '加载协作数据失败', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`./data/config.json?_t=${Date.now()}`);
        const loadedCfg = (await res.json()) as SiteConfig;
        setCfg(loadedCfg);
        const restoredSync = await initSyncAuth(loadedCfg);
        setSyncAuth(restoredSync);
        await loadAll(loadedCfg, restoredSync);
      } catch (err: any) {
        showToast(err?.message || '站点初始化失败', 'err');
        setLoading(false);
      }
    })();
  }, []);

  const selectMember = (m: TeamMember | null, opts?: { skipRedirect?: boolean }) => {
    setCurrentMember(m);
    setSavedMemberId(m?.id || '');
    if (m && !opts?.skipRedirect && returnTab && returnTab !== 'members') {
      const target = returnTab;
      setReturnTab(null);
      setTab(target);
    }
  };

  const saveJson = async <T,>(
    fileName: string,
    nextData: T,
    setter: (v: T) => void,
    message: string
  ) => {
    if (!cfg) return;
    setter(nextData);
    try {
      const actor = currentMember?.nickname || '匿名成员';
      const res = await persistJson(fileName, nextData, message, actor, cfg, syncAuth);
      if (res.mode === 'cloud') {
        showToast('已实时同步到团队仓库（全员可见）', 'ok', res.link);
      } else {
        showToast('已保存到当前浏览器（可在「团队成员」配置同步链接或导出快照）', 'ok');
      }
    } catch (err: any) {
      showToast(err?.message || '保存失败', 'err');
    }
  };

  const savePlan = async (nextMd: string) => {
    if (!cfg) return;
    setPlanMd(nextMd);
    try {
      const actor = currentMember?.nickname || '匿名成员';
      const res = await persistText('plan.md', nextMd, 'docs: update master plan', actor, cfg, syncAuth);
      showToast(res.mode === 'cloud' ? '总设计文档已同步到云端' : '文档已保存到本地浏览器', 'ok', res.link);
    } catch (err: any) {
      showToast(err?.message || '保存文档失败', 'err');
    }
  };

  const exportSnapshot = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      exportedBy: currentMember?.nickname || 'guest',
      members: membersData,
      tasks: tasksData,
      bugs: bugsData,
      model_assets: assetsData,
      units_jiashen: jiashenData,
      units_shaosong: shaosongData,
      units_yuanmo: yuanmoData,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TotalWarMod_collab_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出全站协作快照 JSON，可发群里合并');
  };

  const importSnapshot = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.members) await saveJson('members.json', parsed.members, setMembersData, 'import: members');
      if (parsed.tasks) await saveJson('tasks.json', parsed.tasks, setTasksData, 'import: tasks');
      if (parsed.bugs) await saveJson('bugs.json', parsed.bugs, setBugsData, 'import: bugs');
      if (parsed.model_assets)
        await saveJson('model_assets.json', parsed.model_assets, setAssetsData, 'import: model_assets');
      if (parsed.units_jiashen)
        await saveJson('units_jiashen.json', parsed.units_jiashen, setJiashenData, 'import: jiashen');
      if (parsed.units_shaosong)
        await saveJson('units_shaosong.json', parsed.units_shaosong, setShaosongData, 'import: shaosong');
      if (parsed.units_yuanmo)
        await saveJson('units_yuanmo.json', parsed.units_yuanmo, setYuanmoData, 'import: yuanmo');
      showToast('协作快照已成功导入并更新！');
    } catch {
      showToast('快照 JSON 格式无效', 'err');
    }
  };

  const openBugs = bugsData?.bugs.filter((b) => b.status === 'open' || b.status === 'in_progress').length;
  const navGroups: {
    group: string;
    items: { id: TabId; label: string; icon: React.ReactNode; badge?: string }[];
  }[] = [
    {
      group: '团队协作',
      items: [
        { id: 'dashboard', label: '进度看板', icon: <TrendingUp className="h-4 w-4" /> },
        {
          id: 'members',
          label: '团队成员',
          icon: <Users className="h-4 w-4" />,
          badge: membersData ? `${membersData.members.length}` : undefined,
        },
        {
          id: 'tasks',
          label: '团队分工',
          icon: <ClipboardList className="h-4 w-4" />,
          badge: tasksData ? `${tasksData.tasks.filter((t) => t.status !== 'done').length}` : undefined,
        },
        {
          id: 'bugs',
          label: 'Bug 追踪',
          icon: <Bug className="h-4 w-4" />,
          badge: openBugs ? `${openBugs}` : undefined,
        },
      ],
    },
    {
      group: '资产与三大 Mod 兵种',
      items: [
        {
          id: 'assets',
          label: '建模资产库',
          icon: <Box className="h-4 w-4" />,
          badge: assetsData ? `${assetsData.assets.length}` : undefined,
        },
        {
          id: 'jiashen',
          label: '甲申 1644',
          icon: <Swords className="h-4 w-4" />,
          badge: jiashenData ? `${jiashenData.subLines.length}线` : undefined,
        },
        {
          id: 'shaosong',
          label: '绍宋 1127',
          icon: <Swords className="h-4 w-4" />,
          badge: shaosongData
            ? shaosongData.subLines.length > 0
              ? `${shaosongData.subLines.length}线`
              : '规范'
            : undefined,
        },
        {
          id: 'yuanmo',
          label: '元末 1360',
          icon: <Swords className="h-4 w-4" />,
          badge: yuanmoData
            ? yuanmoData.subLines.length > 0
              ? `${yuanmoData.subLines.length}线`
              : '规范'
            : undefined,
        },
      ],
    },
    {
      group: '地图与文档',
      items: [
        { id: 'map', label: '大地图 300 城', icon: <MapIcon className="h-4 w-4" /> },
        { id: 'plan', label: '总设计文档', icon: <BookOpen className="h-4 w-4" /> },
        { id: 'gallery', label: '参考图库', icon: <ImageIcon className="h-4 w-4" /> },
      ],
    },
  ];

  const activeNavMeta = navGroups
    .flatMap((g) => g.items.map((it) => ({ ...it, group: g.group })))
    .find((n) => n.id === tab);

  const renderNavList = () => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {navGroups.map((grp) => (
        <div key={grp.group}>
          <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-400">
            {grp.group}
          </div>
          <div className="space-y-0.5">
            {grp.items.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`relative flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition ${
                    active
                      ? 'bg-blue-50/85 font-semibold text-blue-700 before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-[3px] before:rounded-r-full before:bg-blue-600'
                      : 'font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? 'text-blue-600' : 'text-slate-400'}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums ${
                        active ? 'bg-blue-100/90 text-blue-800' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div>
        <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-400">
          独立实模图鉴
        </div>
        <div className="space-y-0.5">
          <a
            href="./armours/"
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-2 text-[13px] font-semibold text-amber-900 transition hover:bg-amber-100/80"
          >
            <span className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-amber-600" />
              铠甲筛选与兵种线
            </span>
            <span className="rounded-md bg-amber-200/80 px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-amber-900">
              96套
            </span>
          </a>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-slate-900">
      {/* Desktop Sticky Sidebar (Linear-inspired light chrome) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/80 lg:bg-[#FBFBFD]">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200/80 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-black tracking-tight text-white shadow-2xs">
            TW
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold text-slate-900">
              {cfg?.siteTitle || 'TotalWarMod 协作中心'}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {cfg?.subtitle || '甲申 · 绍宋 · 元末'}
            </div>
          </div>
        </div>

        {renderNavList()}

        <div className="border-t border-slate-200/80 px-4 py-3 text-[11px] text-slate-500">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600">TotalWarMod Org</span>
            <a
              href="https://github.com/TotalWarMod"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-blue-600 hover:underline"
            >
              GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <a
            href="https://github.com/TotalWarMod/TotalWarModSkill"
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-slate-500 transition hover:text-blue-600"
          >
            AI Skill 开发文档库
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-50 flex bg-slate-900/35 backdrop-blur-xs lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-64 flex-col bg-white shadow-2xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white">
                  TW
                </div>
                <span className="text-sm font-bold text-slate-900">TotalWarMod</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavList()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 lg:hidden"
              title="打开菜单"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="hidden text-slate-400 sm:inline">{activeNavMeta?.group}</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <h1 className="truncate text-sm font-bold text-slate-900">{activeNavMeta?.label}</h1>
            </div>
            <span
              className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
                syncAuth
                  ? 'border-emerald-200/90 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
              title={syncAuth ? '已开启全队实时云端同步' : '当前为本地浏览器保存模式'}
            >
              {syncAuth ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
              {syncAuth ? '云端同步' : '本地模式'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setGuideOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Compass className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden sm:inline">使用教程</span>
            </button>

            {cfg && (
              <button
                onClick={() => loadAll(cfg, syncAuth)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
                title="刷新数据"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              onClick={() => setTab('members')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                currentMember
                  ? 'border border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                  : 'bg-blue-600 text-white shadow-2xs hover:bg-blue-700'
              }`}
            >
              {currentMember ? (
                <MemberAvatar member={currentMember} size="xs" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              <span className="max-w-[140px] truncate">
                {currentMember ? currentMember.nickname : '注册 / 登录'}
              </span>
            </button>
          </div>
        </header>

        {/* Unregistered helper strip (hidden on dashboard & members to avoid stacked banners) */}
        {!loading && !currentMember && tab !== 'members' && tab !== 'dashboard' && (
          <div className="border-b border-blue-100 bg-blue-50/60 px-4 py-2 text-xs text-blue-900 lg:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span>
                <strong>无需 GitHub 账号</strong>：登记昵称与头像后，即可加入任务协作、上传模型与绑定兵种线。
              </span>
              <button
                onClick={() => requireLoginFrom(tab)}
                className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
              >
                10 秒注册 / 登录 →
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          {loading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-24 rounded-2xl border border-slate-200/80 bg-white p-5">
                <div className="h-4 w-48 rounded bg-slate-200" />
                <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100" />
              </div>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-2xl border border-slate-200/80 bg-white p-4">
                    <div className="h-3.5 w-24 rounded bg-slate-200" />
                    <div className="mt-4 h-2 w-full rounded-full bg-slate-100" />
                  </div>
                ))}
              </div>
              <div className="h-64 rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-8 w-full rounded-lg bg-slate-100/80" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {tab === 'dashboard' &&
                jiashenData &&
                shaosongData &&
                yuanmoData &&
                tasksData &&
                bugsData &&
                assetsData &&
                membersData && (
                  <ProgressDashboard
                    jiashen={jiashenData}
                    shaosong={shaosongData}
                    yuanmo={yuanmoData}
                    tasks={tasksData.tasks}
                    bugs={bugsData.bugs}
                    assets={assetsData.assets}
                    members={membersData.members}
                    currentMember={currentMember}
                    release={releasesData?.current || null}
                    onNavigate={(t) => setTab(t as TabId)}
                    onJumpToSubLine={jumpToSubLine}
                    onOpenGuide={() => setGuideOpen(true)}
                  />
                )}

              {tab === 'members' && membersData && tasksData && bugsData && assetsData && cfg && (
                <MembersPanel
                  data={membersData}
                  currentMember={currentMember}
                  tasks={tasksData.tasks}
                  bugs={bugsData.bugs}
                  assets={assetsData.assets}
                  cfg={cfg}
                  syncAuth={syncAuth}
                  returnTabLabel={
                    returnTab
                      ? navGroups.flatMap((g) => g.items).find((i) => i.id === returnTab)?.label
                      : undefined
                  }
                  onSelectMember={selectMember}
                  onSaveMembers={(next, msg) => saveJson('members.json', next, setMembersData, msg)}
                  onSyncAuthChange={(next) => {
                    setSyncAuth(next);
                    if (next) loadAll(cfg, next);
                  }}
                  onExportAllSnapshot={exportSnapshot}
                  onImportAllSnapshot={importSnapshot}
                  onToast={showToast}
                />
              )}

              {tab === 'tasks' && tasksData && membersData && (
                <TasksPanel
                  data={tasksData}
                  members={membersData.members}
                  currentMember={currentMember}
                  initialCategory={deepTaskCat.cat}
                  navNonce={deepTaskCat.nonce}
                  onSave={(next, msg) => saveJson('tasks.json', next, setTasksData, msg)}
                  onToast={showToast}
                  onRequireLogin={() => requireLoginFrom('tasks')}
                />
              )}

              {tab === 'bugs' && bugsData && membersData && cfg && (
                <BugsPanel
                  data={bugsData}
                  members={membersData.members}
                  currentMember={currentMember}
                  cfg={cfg}
                  syncAuth={syncAuth}
                  onSave={(next, msg) => saveJson('bugs.json', next, setBugsData, msg)}
                  onToast={showToast}
                  onRequireLogin={() => requireLoginFrom('bugs')}
                />
              )}

              {tab === 'assets' &&
                assetsData &&
                jiashenData &&
                shaosongData &&
                yuanmoData &&
                tasksData &&
                membersData &&
                cfg && (
                  <ModelAssetsPanel
                    data={assetsData}
                    allModUnits={[jiashenData, shaosongData, yuanmoData]}
                    tasks={tasksData.tasks}
                    members={membersData.members}
                    currentMember={currentMember}
                    cfg={cfg}
                    syncAuth={syncAuth}
                    onJumpToTasks={() => jumpToTasks('model')}
                    onJumpToSubLine={jumpToSubLine}
                    onSave={(next, msg) => saveJson('model_assets.json', next, setAssetsData, msg)}
                    onToast={showToast}
                    onRequireLogin={() => requireLoginFrom('assets')}
                  />
                )}

              {tab === 'jiashen' && jiashenData && assetsData && membersData && tasksData && (
                <ModUnitsWorkbench
                  key="jiashen"
                  data={jiashenData}
                  assets={assetsData.assets}
                  tasks={tasksData.tasks}
                  members={membersData.members}
                  currentMember={currentMember}
                  initialSubLineId={deepSubLine.subLineId}
                  navNonce={deepSubLine.nonce}
                  onSave={(next, msg) => saveJson('units_jiashen.json', next, setJiashenData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => jumpToTasks('unit_design')}
                  onToast={showToast}
                  onRequireLogin={() => requireLoginFrom('jiashen')}
                />
              )}

              {tab === 'shaosong' && shaosongData && assetsData && membersData && tasksData && (
                <ModUnitsWorkbench
                  key="shaosong"
                  data={shaosongData}
                  assets={assetsData.assets}
                  tasks={tasksData.tasks}
                  members={membersData.members}
                  currentMember={currentMember}
                  initialSubLineId={deepSubLine.subLineId}
                  navNonce={deepSubLine.nonce}
                  onSave={(next, msg) => saveJson('units_shaosong.json', next, setShaosongData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => jumpToTasks('unit_design')}
                  onToast={showToast}
                  onRequireLogin={() => requireLoginFrom('shaosong')}
                />
              )}

              {tab === 'yuanmo' && yuanmoData && assetsData && membersData && tasksData && (
                <ModUnitsWorkbench
                  key="yuanmo"
                  data={yuanmoData}
                  assets={assetsData.assets}
                  tasks={tasksData.tasks}
                  members={membersData.members}
                  currentMember={currentMember}
                  initialSubLineId={deepSubLine.subLineId}
                  navNonce={deepSubLine.nonce}
                  onSave={(next, msg) => saveJson('units_yuanmo.json', next, setYuanmoData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => jumpToTasks('unit_design')}
                  onToast={showToast}
                  onRequireLogin={() => requireLoginFrom('yuanmo')}
                />
              )}

              {tab === 'map' && mapData && tasksData && membersData && cfg && (
                <MapWorkbench
                  data={mapData}
                  cfg={cfg}
                  auth={syncAuth}
                  canEdit={Boolean(currentMember)}
                  tasks={tasksData.tasks}
                  members={membersData.members}
                  onJumpToTasks={() => jumpToTasks('map')}
                  onSave={(next, msg) => saveJson('map_regions.json', next, setMapData, msg)}
                  onToast={showToast}
                />
              )}

              {tab === 'plan' && tasksData && membersData && (
                <PlanView
                  markdown={planMd}
                  canEdit={Boolean(currentMember)}
                  tasks={tasksData.tasks}
                  members={membersData.members}
                  onJumpToTasks={() => jumpToTasks('scenario')}
                  onRequireLogin={() => requireLoginFrom('plan')}
                  onSave={savePlan}
                />
              )}

              {tab === 'gallery' && galleryData && cfg && (
                <MediaGallery
                  data={galleryData}
                  cfg={cfg}
                  auth={syncAuth}
                  canEdit={Boolean(currentMember)}
                  onSave={(next, msg) => saveJson('gallery.json', next, setGalleryData, msg)}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <QuickGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onNavigate={(t) => setTab(t as TabId)}
      />

      {toast && (
        <div
          className={`animate-fade-up fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-xl backdrop-blur-md ${
            toast.type === 'err'
              ? 'border-rose-200 bg-rose-50/95 text-rose-900'
              : 'border-slate-200 bg-white/95 text-slate-900'
          }`}
        >
          {toast.type === 'err' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span className="flex-1 leading-relaxed">{toast.msg}</span>
          {toast.link && (
            <a
              href={toast.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 hover:underline"
            >
              查看
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <button
            onClick={() => setToast(null)}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
