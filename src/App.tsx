import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Box,
  Bug,
  ClipboardList,
  Cloud,
  CloudOff,
  Compass,
  ExternalLink,
  Image as ImageIcon,
  Map as MapIcon,
  RefreshCw,
  Swords,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AuthState,
  BugsData,
  GalleryData,
  MapRegionsData,
  MembersData,
  ModelAssetsData,
  ModUnitsData,
  SiteConfig,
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

export function App() {
  const [tab, setTab] = useState<TabId>('dashboard');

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

  const [loading, setLoading] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err'; link?: string } | null>(null);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok', link?: string) => {
    setToast({ msg, type, link });
    window.setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 5000);
  };

  const loadAll = async (activeCfg: SiteConfig, activeSync: AuthState | null) => {
    setLoading(true);
    try {
      const [mem, tsk, bug, ast, js, ss, ym, mp, md, gal] = await Promise.all([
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

  const selectMember = (m: TeamMember | null) => {
    setCurrentMember(m);
    setSavedMemberId(m?.id || '');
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
        showToast('已保存到当前浏览器（如需全队共享，请点击「团队成员」配置同步链接或导出快照）', 'ok');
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
        { id: 'dashboard', label: '总进度与筛选看板', icon: <TrendingUp className="h-4 w-4" /> },
        {
          id: 'members',
          label: '团队成员（注册/登录）',
          icon: <Users className="h-4 w-4" />,
          badge: membersData ? `${membersData.members.length}` : undefined,
        },
        {
          id: 'tasks',
          label: '团队分工与任务领取',
          icon: <ClipboardList className="h-4 w-4" />,
          badge: tasksData ? `${tasksData.tasks.filter((t) => t.status !== 'done').length}` : undefined,
        },
        {
          id: 'bugs',
          label: 'Bug 记录与追踪',
          icon: <Bug className="h-4 w-4" />,
          badge: openBugs ? `${openBugs}` : undefined,
        },
      ],
    },
    {
      group: '建模资产 & 三大 Mod 兵种',
      items: [
        {
          id: 'assets',
          label: '建模资产库',
          icon: <Box className="h-4 w-4" />,
          badge: assetsData ? `${assetsData.assets.length}` : undefined,
        },
        {
          id: 'jiashen',
          label: '甲申 1644 兵种线',
          icon: <Swords className="h-4 w-4" />,
          badge: jiashenData ? `${jiashenData.subLines.length}线` : undefined,
        },
        {
          id: 'shaosong',
          label: '绍宋 1127 兵种线',
          icon: <Swords className="h-4 w-4" />,
          badge: shaosongData
            ? shaosongData.subLines.length > 0
              ? `${shaosongData.subLines.length}线`
              : '规范'
            : undefined,
        },
        {
          id: 'yuanmo',
          label: '元末 1360 兵种线',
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
        { id: 'gallery', label: '共享参考图库', icon: <ImageIcon className="h-4 w-4" /> },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 lg:flex-row">
      {/* Crisp White Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-sm font-black text-white shadow-xs">
              TW
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">
                {cfg?.siteTitle || 'TotalWarMod 团队协作中心'}
              </div>
              <div className="text-[11px] text-slate-500">
                {cfg?.subtitle || '甲申 · 绍宋 · 元末'}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
          {navGroups.map((grp) => (
            <div key={grp.group}>
              <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {grp.group}
              </div>
              <div className="flex gap-1 overflow-x-auto lg:flex-col">
                {grp.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition ${
                      tab === item.id
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.badge && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                          tab === item.id
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="hidden border-t border-slate-200 p-4 text-[11px] text-slate-500 lg:block">
          <div className="flex items-center justify-between">
            <span>TotalWarMod Org</span>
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
            className="mt-1 inline-flex items-center gap-1 text-slate-500 hover:text-blue-600"
          >
            AI Skill 教程库
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <h1 className="text-sm font-bold text-slate-900">
              {allNavItems.find((n) => n.id === tab)?.label}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                syncAuth
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {syncAuth ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
              {syncAuth ? '云端实时同步' : '本地保存模式'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Compass className="h-3.5 w-3.5" />
              使用教程
            </button>

            {cfg && (
              <button
                onClick={() => loadAll(cfg, syncAuth)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                刷新
              </button>
            )}

            <button
              onClick={() => setTab('members')}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                currentMember
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {currentMember ? (
                <MemberAvatar member={currentMember} size="xs" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              {currentMember ? `${currentMember.nickname} · ${currentMember.role}` : '成员注册 / 登录（免 GitHub）'}
            </button>
          </div>
        </header>

        {/* Prompt banner for unregistered teammates */}
        {!loading && !currentMember && tab !== 'members' && (
          <div className="border-b border-blue-100 bg-blue-50/70 px-5 py-2.5 text-xs text-blue-900">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <span>
                欢迎来到 TotalWarMod 协作站！<strong>无需 GitHub 账号</strong>，先登记你的昵称和分工，即可领取任务、记录 Bug、上传建模资产与绑定兵种线路。
              </span>
              <button
                onClick={() => setTab('members')}
                className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
              >
                去注册 / 登录 →
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-5">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              正在加载三大 Mod 协作数据...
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
                    onNavigate={(t) => setTab(t as TabId)}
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
                  onSave={(next, msg) => saveJson('tasks.json', next, setTasksData, msg)}
                  onToast={showToast}
                  onRequireLogin={() => setTab('members')}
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
                  onRequireLogin={() => setTab('members')}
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
                    onJumpToTasks={() => setTab('tasks')}
                    onSave={(next, msg) => saveJson('model_assets.json', next, setAssetsData, msg)}
                    onToast={showToast}
                    onRequireLogin={() => setTab('members')}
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
                  onSave={(next, msg) => saveJson('units_jiashen.json', next, setJiashenData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => setTab('tasks')}
                  onToast={showToast}
                  onRequireLogin={() => setTab('members')}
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
                  onSave={(next, msg) => saveJson('units_shaosong.json', next, setShaosongData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => setTab('tasks')}
                  onToast={showToast}
                  onRequireLogin={() => setTab('members')}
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
                  onSave={(next, msg) => saveJson('units_yuanmo.json', next, setYuanmoData, msg)}
                  onJumpToAssets={() => setTab('assets')}
                  onJumpToTasks={() => setTab('tasks')}
                  onToast={showToast}
                  onRequireLogin={() => setTab('members')}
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
                  onJumpToTasks={() => setTab('tasks')}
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
                  onJumpToTasks={() => setTab('tasks')}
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
          className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-xs shadow-xl ${
            toast.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-white text-slate-900'
          }`}
        >
          <span>{toast.msg}</span>
          {toast.link && (
            <a
              href={toast.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 underline"
            >
              查看
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
