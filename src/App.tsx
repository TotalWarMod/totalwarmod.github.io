import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Map as MapIcon,
  RefreshCw,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import type {
  ArmoursData,
  AuthState,
  GalleryData,
  MapRegionsData,
  ModUnitsData,
  PermissionsData,
  SiteConfig,
} from './types';
import {
  fetchDataJson,
  fetchDataText,
  resolveEffectiveAccess,
  saveDataJson,
  saveDataText,
  verifyGitHubToken,
} from './lib/github';
import { LoginModal } from './components/LoginModal';
import { PlanView } from './components/PlanView';
import { MapWorkbench } from './components/MapWorkbench';
import { ArmourCatalog } from './components/ArmourCatalog';
import { UnitsWorkbench } from './components/UnitsWorkbench';
import { MediaGallery } from './components/MediaGallery';
import { PermissionsPanel } from './components/PermissionsPanel';

type TabId =
  | 'plan'
  | 'map'
  | 'armours'
  | 'jiashen'
  | 'shaosong'
  | 'yuanmo'
  | 'frontier'
  | 'gallery'
  | 'permissions';

export function App() {
  const [tab, setTab] = useState<TabId>('plan');
  const [loginOpen, setLoginOpen] = useState(false);

  const [cfg, setCfg] = useState<SiteConfig | null>(null);
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [perms, setPerms] = useState<PermissionsData | null>(null);
  const [planMd, setPlanMd] = useState('');
  const [mapData, setMapData] = useState<MapRegionsData | null>(null);
  const [armoursData, setArmoursData] = useState<ArmoursData | null>(null);
  const [jiashenData, setJiashenData] = useState<ModUnitsData | null>(null);
  const [shaosongData, setShaosongData] = useState<ModUnitsData | null>(null);
  const [yuanmoData, setYuanmoData] = useState<ModUnitsData | null>(null);
  const [frontierData, setFrontierData] = useState<ModUnitsData | null>(null);
  const [galleryData, setGalleryData] = useState<GalleryData | null>(null);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err'; link?: string } | null>(null);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok', link?: string) => {
    setToast({ msg, type, link });
    window.setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 5500);
  };

  const loadAll = async (activeCfg: SiteConfig, activeAuth: AuthState | null) => {
    setLoading(true);
    try {
      const [p, md, mp, ar, js, ss, ym, fr, gal] = await Promise.all([
        fetchDataJson<PermissionsData>('permissions.json', activeCfg, activeAuth),
        fetchDataText('plan.md', activeCfg, activeAuth),
        fetchDataJson<MapRegionsData>('map_regions.json', activeCfg, activeAuth),
        fetchDataJson<ArmoursData>('armours.json', activeCfg, activeAuth),
        fetchDataJson<ModUnitsData>('units_jiashen.json', activeCfg, activeAuth),
        fetchDataJson<ModUnitsData>('units_shaosong.json', activeCfg, activeAuth),
        fetchDataJson<ModUnitsData>('units_yuanmo.json', activeCfg, activeAuth),
        fetchDataJson<ModUnitsData>('units_frontier.json', activeCfg, activeAuth),
        fetchDataJson<GalleryData>('gallery.json', activeCfg, activeAuth),
      ]);
      setPerms(p);
      setPlanMd(md);
      setMapData(mp);
      setArmoursData(ar);
      setJiashenData(js);
      setShaosongData(ss);
      setYuanmoData(ym);
      setFrontierData(fr);
      setGalleryData(gal);
    } catch (err: any) {
      showToast(err?.message || '加载数据失败', 'err');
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

        let restoredAuth: AuthState | null = null;
        const savedToken = localStorage.getItem('twm_gh_token');
        const savedMode = (localStorage.getItem('twm_publish_mode') as 'direct' | 'pr') || 'direct';
        if (savedToken) {
          try {
            restoredAuth = await verifyGitHubToken(savedToken, loadedCfg, savedMode);
            setAuth(restoredAuth);
          } catch {
            localStorage.removeItem('twm_gh_token');
          }
        }
        await loadAll(loadedCfg, restoredAuth);
      } catch (err: any) {
        showToast(err?.message || '初始化失败', 'err');
        setLoading(false);
      }
    })();
  }, []);

  const access = resolveEffectiveAccess(auth, perms);

  const commitJson = async <T,>(
    fileName: string,
    nextData: T,
    setter: (v: T) => void,
    message: string
  ) => {
    if (!cfg) return;
    setter(nextData);
    if (!auth) {
      showToast('未登录 GitHub，改动仅保留在当前浏览器预览中', 'err');
      return;
    }
    try {
      const res = await saveDataJson(fileName, nextData, `${message} (by @${auth.login})`, cfg, auth);
      if (res.mode === 'pr') {
        showToast('已自动创建审核 PR，等待管理员合并', 'ok', res.prUrl);
      } else {
        showToast('已直接提交至 GitHub 仓库（约 30 秒自动发布）', 'ok', res.commitUrl);
      }
    } catch (err: any) {
      showToast(err?.message || '提交失败', 'err');
    }
  };

  const commitPlan = async (nextMd: string) => {
    if (!cfg) return;
    setPlanMd(nextMd);
    if (!auth) {
      showToast('未登录 GitHub，改动仅保留在本地预览', 'err');
      return;
    }
    try {
      const res = await saveDataText('plan.md', nextMd, `docs: update redesign plan by @${auth.login}`, cfg, auth);
      if (res.mode === 'pr') {
        showToast('文档修改已发起 PR 审核', 'ok', res.prUrl);
      } else {
        showToast('总设计文档已提交到 GitHub', 'ok', res.commitUrl);
      }
    } catch (err: any) {
      showToast(err?.message || '保存文档失败', 'err');
    }
  };

  const navItems: { id: TabId; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'plan', label: '总设计文档', icon: <BookOpen className="h-4 w-4" /> },
    {
      id: 'map',
      label: '大地图 300 城',
      icon: <MapIcon className="h-4 w-4" />,
      badge: mapData
        ? `${mapData.regions.filter((r) => r.status === 'keep' && r.theater !== '海域与水系' && r.theater !== '不可通行区域').length}`
        : undefined,
    },
    {
      id: 'armours',
      label: '甲胄图库 & 规范',
      icon: <Shield className="h-4 w-4" />,
      badge: armoursData ? `${armoursData.armours.length}` : undefined,
    },
    {
      id: 'jiashen',
      label: '甲申 1644 兵种',
      icon: <Swords className="h-4 w-4" />,
      badge: jiashenData ? `${jiashenData.units.length}` : undefined,
    },
    {
      id: 'shaosong',
      label: '绍宋 1127 兵种',
      icon: <Swords className="h-4 w-4" />,
      badge: shaosongData ? `${shaosongData.units.length}` : undefined,
    },
    {
      id: 'yuanmo',
      label: '元末 1360 兵种',
      icon: <Swords className="h-4 w-4" />,
      badge: yuanmoData ? `${yuanmoData.units.length}` : undefined,
    },
    {
      id: 'frontier',
      label: '外藩 T1–T3 简线',
      icon: <Layers className="h-4 w-4" />,
      badge: frontierData ? `${frontierData.units.length}` : undefined,
    },
    {
      id: 'gallery',
      label: '团队共享图库',
      icon: <ImageIcon className="h-4 w-4" />,
      badge: galleryData ? `${galleryData.items.length}` : undefined,
    },
    { id: 'permissions', label: '权限与修改日志', icon: <Users className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-stone-950 text-stone-100 lg:flex-row">
      {/* Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-stone-800 bg-stone-950 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-sm font-black text-stone-950 shadow">
              TW
            </div>
            <div>
              <div className="text-sm font-bold text-stone-100">{cfg?.siteTitle || 'TotalWarMod Hub'}</div>
              <div className="text-[11px] text-stone-400">{cfg?.subtitle || '甲申 · 绍宋 · 元末'}</div>
            </div>
          </div>
        </div>

        <nav className="flex flex-1 gap-1 overflow-x-auto p-3 lg:flex-col">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition ${
                tab === item.id
                  ? 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/40'
                  : 'text-stone-400 hover:bg-stone-900 hover:text-stone-100'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {item.badge && (
                <span className="rounded-md bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] text-stone-400">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="hidden border-t border-stone-800 p-4 text-[11px] text-stone-500 lg:block">
          <div>Hosted on GitHub Pages</div>
          {cfg && (
            <a
              href={`https://github.com/${cfg.owner}/${cfg.repo}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-stone-400 hover:text-amber-300"
            >
              {cfg.owner}/{cfg.repo}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/90 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-200">
            {navItems.find((n) => n.id === tab)?.label}
            {auth && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                {access.role === 'admin' ? '管理员模式' : access.role === 'editor' ? '编辑模式' : '只读模式'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {cfg && (
              <button
                onClick={() => loadAll(cfg, auth)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-800 bg-stone-900 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
                title="拉取最新仓库数据"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                同步数据
              </button>
            )}

            <button
              onClick={() => setLoginOpen(true)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                auth
                  ? 'border border-emerald-700/60 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50'
                  : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
              }`}
            >
              {auth?.avatarUrl ? (
                <img src={auth.avatarUrl} alt="" className="h-4 w-4 rounded-full" />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              {auth ? `@${auth.login}` : '登录编辑 / 传图'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-5">
          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-stone-400">
              正在加载三大 Mod 协作数据...
            </div>
          ) : (
            <>
              {tab === 'plan' && (
                <PlanView markdown={planMd} canEdit={access.canEditScope('plan')} onSave={commitPlan} />
              )}
              {tab === 'map' && mapData && cfg && (
                <MapWorkbench
                  data={mapData}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('map')}
                  onSave={(next, msg) => commitJson('map_regions.json', next, setMapData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'armours' && armoursData && cfg && (
                <ArmourCatalog
                  data={armoursData}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('armours')}
                  onSave={(next, msg) => commitJson('armours.json', next, setArmoursData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'jiashen' && jiashenData && armoursData && cfg && (
                <UnitsWorkbench
                  key="jiashen"
                  data={jiashenData}
                  armours={armoursData.armours}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('jiashen')}
                  onSave={(next, msg) => commitJson('units_jiashen.json', next, setJiashenData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'shaosong' && shaosongData && armoursData && cfg && (
                <UnitsWorkbench
                  key="shaosong"
                  data={shaosongData}
                  armours={armoursData.armours}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('shaosong')}
                  onSave={(next, msg) => commitJson('units_shaosong.json', next, setShaosongData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'yuanmo' && yuanmoData && armoursData && cfg && (
                <UnitsWorkbench
                  key="yuanmo"
                  data={yuanmoData}
                  armours={armoursData.armours}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('yuanmo')}
                  onSave={(next, msg) => commitJson('units_yuanmo.json', next, setYuanmoData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'frontier' && frontierData && armoursData && cfg && (
                <UnitsWorkbench
                  key="frontier"
                  data={frontierData}
                  armours={armoursData.armours}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('frontier')}
                  onSave={(next, msg) => commitJson('units_frontier.json', next, setFrontierData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'gallery' && galleryData && cfg && (
                <MediaGallery
                  data={galleryData}
                  cfg={cfg}
                  auth={auth}
                  canEdit={access.canEditScope('gallery')}
                  onSave={(next, msg) => commitJson('gallery.json', next, setGalleryData, msg)}
                  onToast={showToast}
                />
              )}
              {tab === 'permissions' && perms && cfg && (
                <PermissionsPanel
                  data={perms}
                  cfg={cfg}
                  auth={auth}
                  canManage={access.canManagePermissions}
                  onSave={(next, msg) => commitJson('permissions.json', next, setPerms, msg)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {cfg && (
        <LoginModal
          open={loginOpen}
          onClose={() => setLoginOpen(false)}
          cfg={cfg}
          auth={auth}
          onAuthChange={(next) => {
            setAuth(next);
            if (next) loadAll(cfg, next);
          }}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-xs shadow-2xl ${
            toast.type === 'err'
              ? 'border-red-700 bg-red-950/95 text-red-100'
              : 'border-emerald-700 bg-emerald-950/95 text-emerald-100'
          }`}
        >
          <span>{toast.msg}</span>
          {toast.link && (
            <a
              href={toast.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-0.5 font-medium underline"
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
