import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Compass,
  Dices,
  Globe2,
  HeartHandshake,
  Hourglass,
  Lock,
  LogIn,
  MapPin,
  Play,
  Share2,
  Sparkles,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api, createRealtimeSocket, getToken, setToken } from './api/client';
import type {
  CityGlow,
  ConstellationConfig,
  LocationCandidate,
  Marker,
  MarkerReactions,
  PlazaWorldCard,
  ReplayRenderState,
  SharePreviewResponse,
  TabKey,
  TimeCapsuleItem,
  User,
  UserStats,
  World,
} from './types';
import { StarryCanvas } from './components/StarryCanvas';
import { AuthView } from './components/AuthView';
import { ChinaStarMap, type MapRegionMode } from './components/ChinaStarMap';
import { outOfChina } from './utils/coordTransform';
import { TopWorldSwitcher } from './components/TopWorldSwitcher';
import { BottomSearchBar } from './components/BottomSearchBar';
import { BottomNavBar } from './components/BottomNavBar';
import { AddMarkerModal, type PendingLocation } from './components/AddMarkerModal';
import { MarkerDetailSheet } from './components/MarkerDetailSheet';
import { CityMemoryCardModal, type PosterTemplateType } from './components/CityMemoryCardModal';
import { FriendsTab } from './components/FriendsTab';
import { MessagesTab } from './components/MessagesTab';
import { ProfileTab } from './components/ProfileTab';
import { QuickJoinModal } from './components/QuickJoinModal';
import { OverlapCompareModal } from './components/OverlapCompareModal';
import { JourneyReplayOverlay } from './components/JourneyReplayOverlay';
import { GeoQuizModal } from './components/GeoQuizModal';
import { ExifBatchLightModal } from './components/ExifBatchLightModal';
import { ConstellationOverlay } from './components/ConstellationOverlay';
import { MeteorShowerOverlay } from './components/MeteorShowerOverlay';
import { WishlistWheelModal } from './components/WishlistWheelModal';
import { TimeCapsuleModal } from './components/TimeCapsuleModal';
import { UserMarkerFilterPopover } from './components/UserMarkerFilterPopover';
import { HomePlazaView } from './components/HomePlazaView';
import { ShareWorldModal } from './components/ShareWorldModal';
import { CreateCustomWorldModal } from './components/CreateCustomWorldModal';
import { resolveUserBadge } from './utils/userBadge';

const EMPTY_STATS: UserStats = {
  litCities: 0,
  visitedCount: 0,
  wishlistCount: 0,
  customWorldCount: 0,
  friendCount: 0,
};

interface PosterModalState {
  city?: string | null;
  markerId?: number | null;
  template?: PosterTemplateType;
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats>(EMPTY_STATS);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [homeViewMode, setHomeViewMode] = useState<'plaza' | 'map'>('plaza');
  const [plazaRefreshKey, setPlazaRefreshKey] = useState(0);
  const [showCreateWorldModal, setShowCreateWorldModal] = useState(false);
  const [shareWorldModal, setShareWorldModal] = useState<{
    open: boolean;
    world: World | null;
    initialTab?: 'plaza' | 'friends' | 'link';
  }>({ open: false, world: null });

  // Guest preview & deep-link state (Zero-login WeChat Moments entry!)
  const [guestPreview, setGuestPreview] = useState<SharePreviewResponse | null>(null);
  const [showFullLoginModal, setShowFullLoginModal] = useState(false);
  const [quickJoinState, setQuickJoinState] = useState<{
    hint: string;
    afterAuth?: () => void;
  } | null>(null);
  const pendingFocusMarkerIdRef = useRef<number | null>(null);
  const pendingOpenQuizRef = useRef(false);
  const initialShareParamsRef = useRef<{ world: string | null; uid: string | null; marker: string | null }>({
    world: null,
    uid: null,
    marker: null,
  });

  // Multi-world state
  const [myMainWorld, setMyMainWorld] = useState<World | null>(null);
  const [myMainVisitedCities, setMyMainVisitedCities] = useState<string[]>([]);
  const [customWorlds, setCustomWorlds] = useState<World[]>([]);
  const [activeWorld, setActiveWorld] = useState<World | null>(null);

  // Active world markers, glow & time capsules
  const [mapRegion, setMapRegion] = useState<MapRegionMode>('china');
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [cityGlow, setCityGlow] = useState<CityGlow[]>([]);
  const [capsules, setCapsules] = useState<TimeCapsuleItem[]>([]);
  const [canEditActive, setCanEditActive] = useState(true);
  const [selectedMarker, setSelectedMarker] = useState<Marker | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ lng: number; lat: number; zoom?: number; ts: number } | null>(null);
  const [previewLocation, setPreviewLocation] = useState<LocationCandidate | null>(null);

  // Modals, P2 Replay & Combinations A/B/C/D
  const [pendingLocation, setPendingLocation] = useState<PendingLocation | null>(null);
  const [posterModal, setPosterModal] = useState<PosterModalState | null>(null);
  const [showOverlapModal, setShowOverlapModal] = useState(false);
  const [showGeoQuizModal, setShowGeoQuizModal] = useState(false);
  const [showExifBatchModal, setShowExifBatchModal] = useState(false);
  const [showWheelModal, setShowWheelModal] = useState(false);
  const [showExploreDock, setShowExploreDock] = useState(false);
  const [showUserFilter, setShowUserFilter] = useState(false);
  const [selectedFilterUserIds, setSelectedFilterUserIds] = useState<number[]>([]);
  const [capsuleModalState, setCapsuleModalState] = useState<{
    open: boolean;
    focusedId?: number | null;
  }>({ open: false, focusedId: null });
  const [constellationConfig, setConstellationConfig] = useState<ConstellationConfig>({
    active: false,
    name: '星河漫游座',
    linkStyle: 'mst',
  });
  const [meteorShowerOn, setMeteorShowerOn] = useState(true);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayRenderState, setReplayRenderState] = useState<ReplayRenderState | null>(null);

  // Social badges & DM jump
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [initialDmPeer, setInitialDmPeer] = useState<User | null>(null);
  const [realtimeTick, setRealtimeTick] = useState(0);

  const activeWorldId = activeWorld?.id ?? null;
  useEffect(() => {
    setSelectedFilterUserIds([]);
    setShowUserFilter(false);
  }, [activeWorldId]);

  const displayedMarkers = useMemo(() => {
    if (selectedFilterUserIds.length === 0) return markers;
    const set = new Set(selectedFilterUserIds);
    return markers.filter((m) => set.has(m.creatorId));
  }, [markers, selectedFilterUserIds]);

  const displayedCityGlow = useMemo<CityGlow[]>(() => {
    if (selectedFilterUserIds.length === 0) return cityGlow;
    const cityMap = new Map<
      string,
      {
        city: string;
        province: string;
        lngSum: number;
        latSum: number;
        spotCount: number;
        userIds: Set<number>;
        markerIds: number[];
      }
    >();
    for (const m of displayedMarkers) {
      if (m.status !== 'visited') continue;
      let entry = cityMap.get(m.city);
      if (!entry) {
        entry = {
          city: m.city,
          province: m.province,
          lngSum: 0,
          latSum: 0,
          spotCount: 0,
          userIds: new Set<number>(),
          markerIds: [],
        };
        cityMap.set(m.city, entry);
      }
      entry.lngSum += m.lng;
      entry.latSum += m.lat;
      entry.spotCount += 1;
      entry.userIds.add(m.creatorId);
      entry.markerIds.push(m.id);
    }
    return Array.from(cityMap.values()).map((c) => {
      const peopleCount = c.userIds.size;
      const brightness = Math.min(5, Math.max(1, Math.round(c.spotCount + (peopleCount - 1) * 1.5)));
      return {
        city: c.city,
        province: c.province,
        lng: c.lngSum / c.spotCount,
        lat: c.latSum / c.spotCount,
        spotCount: c.spotCount,
        peopleCount,
        brightness,
        markerIds: c.markerIds,
      };
    });
  }, [selectedFilterUserIds, cityGlow, displayedMarkers]);

  const selectedFilterUsers = useMemo(() => {
    if (selectedFilterUserIds.length === 0) return [];
    const set = new Set(selectedFilterUserIds);
    const map = new Map<number, Marker['creator']>();
    for (const m of markers) {
      if (set.has(m.creatorId) && !map.has(m.creatorId)) {
        map.set(m.creatorId, m.creator);
      }
    }
    return Array.from(map.values());
  }, [markers, selectedFilterUserIds]);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const handleFocusUserMarkers = useCallback(
    (targetUserId: number) => {
      const userMarkers = markers.filter((m) => m.creatorId === targetUserId);
      if (userMarkers.length === 0) {
        showToast('该用户在当前世界暂无标记');
        return;
      }
      const first = userMarkers.find((m) => m.status === 'visited') || userMarkers[0];
      if (outOfChina(first.lng, first.lat) && mapRegion === 'china') {
        setMapRegion('world');
      }
      setFocusTarget({
        lng: first.lng,
        lat: first.lat,
        zoom: userMarkers.length === 1 ? (first.town ? 12 : 9) : 6,
        ts: Date.now(),
      });
      setShowUserFilter(false);
    },
    [markers, mapRegion, showToast]
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // Dynamic page title for WeChat H5 sharing & browser tabs
  useEffect(() => {
    if (selectedMarker && activeWorld) {
      document.title = `${selectedMarker.placeName} · 《${activeWorld.name}》| 星屿记忆地图`;
    } else if (activeWorld) {
      document.title = `《${activeWorld.name}》· 星屿记忆地图`;
    } else {
      document.title = '星屿记忆地图 · 多世界星空共建';
    }
  }, [activeWorld, selectedMarker]);

  const refreshBadges = useCallback(async () => {
    if (!getToken()) return;
    try {
      const [unread, friends] = await Promise.all([api.getUnreadCounts(), api.getFriends()]);
      setUnreadMessages(unread.total);
      setPendingRequests(friends.incomingRequests.length);
    } catch {
      // ignore
    }
  }, []);

  const syncMyMainVisitedCities = useCallback(async (mainWorldId: number) => {
    try {
      const res = await api.getWorldMarkers(mainWorldId);
      const cities = Array.from(
        new Set(res.markers.filter((m) => m.status === 'visited').map((m) => m.city))
      );
      setMyMainVisitedCities(cities);
    } catch {
      // ignore
    }
  }, []);

  const loadWorlds = useCallback(
    async (preferWorld?: World) => {
      const res = await api.getMyWorlds();
      setMyMainWorld(res.mainWorld);
      setCustomWorlds(res.customWorlds);
      if (res.mainWorld) {
        syncMyMainVisitedCities(res.mainWorld.id);
      }

      if (preferWorld) {
        setActiveWorld(preferWorld);
        return;
      }

      // Check URL deep-link params (?world=CODE or ?uid=UID & optional ?marker=ID)
      const params = new URLSearchParams(window.location.search);
      const urlWorldCode = params.get('world') || initialShareParamsRef.current.world;
      const urlUid = params.get('uid') || initialShareParamsRef.current.uid;
      const urlMarker = params.get('marker') || initialShareParamsRef.current.marker;
      if (urlMarker) {
        pendingFocusMarkerIdRef.current = Number(urlMarker);
      }

      if (urlWorldCode) {
        initialShareParamsRef.current = { world: null, uid: null, marker: null };
        try {
          const joined = await api.joinCustomWorld(urlWorldCode);
          setActiveWorld(joined.world);
          setHomeViewMode('map');
          window.history.replaceState({}, '', '/');
          return;
        } catch {
          // fallback
        }
      }
      if (urlUid) {
        initialShareParamsRef.current = { world: null, uid: null, marker: null };
        try {
          const visited = await api.visitUserMainWorld(urlUid);
          setActiveWorld(visited.world);
          setHomeViewMode('map');
          window.history.replaceState({}, '', '/');
          return;
        } catch {
          // fallback
        }
      }

      setActiveWorld((prev) => {
        if (prev) {
          if (res.mainWorld && prev.id === res.mainWorld.id) return res.mainWorld;
          const matchedCustom = res.customWorlds.find((w) => w.id === prev.id);
          if (matchedCustom) return matchedCustom;
          return prev;
        }
        return res.mainWorld || res.customWorlds[0] || null;
      });
    },
    [syncMyMainVisitedCities]
  );

  const loadActiveWorldMarkers = useCallback(
    async (worldId: number) => {
      try {
        const res = await api.getWorldMarkers(worldId);
        setMarkers(res.markers);
        setCityGlow(res.cityGlow);
        setCanEditActive(res.canEdit);

        if (pendingFocusMarkerIdRef.current) {
          const target = res.markers.find((m) => m.id === pendingFocusMarkerIdRef.current);
          pendingFocusMarkerIdRef.current = null;
          if (target) {
            setSelectedMarker(target);
            setFocusTarget({
              lng: target.lng,
              lat: target.lat,
              zoom: target.town ? 14 : 11,
              ts: Date.now(),
            });
            return;
          }
        }

        if (pendingOpenQuizRef.current && res.markers.length >= 2) {
          pendingOpenQuizRef.current = false;
          setShowGeoQuizModal(true);
        }

        setSelectedMarker((prev) =>
          prev ? res.markers.find((m) => m.id === prev.id) || null : null
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : '加载地图标记失败');
      }
    },
    [showToast]
  );

  const bootstrapSession = useCallback(async () => {
    const params = new URLSearchParams(window.location.search);
    const urlWorld = params.get('world');
    const urlUid = params.get('uid');
    const urlMarker = params.get('marker');
    if (params.get('quiz') === '1') {
      pendingOpenQuizRef.current = true;
    }
    initialShareParamsRef.current = { world: urlWorld, uid: urlUid, marker: urlMarker };

    if (!getToken()) {
      // Zero-login guest preview when arriving from a WeChat Moments / shared link!
      if (urlWorld || urlUid) {
        try {
          const preview = await api.getSharePreview({
            world: urlWorld || undefined,
            uid: urlUid || undefined,
            marker: urlMarker,
          });
          setGuestPreview(preview);
          if (!preview.locked && preview.world) {
            setActiveWorld(preview.world);
            setMarkers(preview.markers || []);
            setCityGlow(preview.cityGlow || []);
            setCanEditActive(false);
            if (pendingOpenQuizRef.current && (preview.markers?.length || 0) >= 2) {
              pendingOpenQuizRef.current = false;
              setShowGeoQuizModal(true);
            }
            if (preview.focusMarkerId && preview.markers) {
              const target = preview.markers.find((m) => m.id === preview.focusMarkerId);
              if (target) {
                setSelectedMarker(target);
                setFocusTarget({
                  lng: target.lng,
                  lat: target.lat,
                  zoom: target.town ? 14 : 11,
                  ts: Date.now(),
                });
              }
            }
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : '分享链接无效或已失效');
        }
      }
      setBooting(false);
      return;
    }

    try {
      const me = await api.me();
      setUser(me.user);
      setStats(me.stats);
      await loadWorlds();
      await refreshBadges();
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setBooting(false);
    }
  }, [loadWorlds, refreshBadges, showToast]);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const loadActiveWorldCapsules = useCallback(
    async (worldId: number, shareCode?: string) => {
      try {
        const res = await api.getWorldCapsules(worldId, shareCode);
        setCapsules(res.capsules || []);
      } catch {
        setCapsules([]);
      }
    },
    []
  );

  // Reload markers & capsules whenever logged-in user switches activeWorld
  useEffect(() => {
    if (!user || !activeWorld) return;
    setSelectedMarker(null);
    loadActiveWorldMarkers(activeWorld.id);
    loadActiveWorldCapsules(
      activeWorld.id,
      activeWorld.type === 'custom' ? activeWorld.code : undefined
    );
  }, [user, activeWorld, loadActiveWorldMarkers, loadActiveWorldCapsules]);

  // Also load capsules in Guest Preview mode
  useEffect(() => {
    if (user || !activeWorld || !guestPreview || guestPreview.locked) return;
    loadActiveWorldCapsules(
      activeWorld.id,
      activeWorld.type === 'custom' ? activeWorld.code : undefined
    );
  }, [user, activeWorld, guestPreview, loadActiveWorldCapsules]);

  // Real-time WebSocket subscription
  useEffect(() => {
    if (!user) return;
    const ws = createRealtimeSocket((evt) => {
      setRealtimeTick((t) => t + 1);
      refreshBadges();
      if (evt.type === 'notification' && typeof evt.title === 'string') {
        showToast(`🔔 ${evt.title}`);
      }
    });
    return () => {
      ws?.close();
    };
  }, [user, refreshBadges, showToast]);

  const handleAuthSuccess = async (loggedInUser: User) => {
    const prevSelectedMarkerId = selectedMarker?.id || null;
    if (prevSelectedMarkerId) {
      pendingFocusMarkerIdRef.current = prevSelectedMarkerId;
    }
    const afterAuthCallback = quickJoinState?.afterAuth;
    setQuickJoinState(null);
    setShowFullLoginModal(false);
    setGuestPreview(null);
    setUser(loggedInUser);

    const me = await api.me();
    setStats(me.stats);
    await loadWorlds();
    await refreshBadges();
    showToast(`欢迎加入星屿，${loggedInUser.nickname}（UID: ${loggedInUser.uid}）✨`);

    if (afterAuthCallback) {
      setTimeout(() => {
        afterAuthCallback();
      }, 260);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setGuestPreview(null);
    setActiveWorld(null);
    setMarkers([]);
    setSelectedMarker(null);
    setActiveTab('home');
    setHomeViewMode('plaza');
  };

  const handleVisitUserMainWorld = async (uid: string) => {
    try {
      const res = await api.visitUserMainWorld(uid);
      setActiveWorld(res.world);
      setActiveTab('home');
      setHomeViewMode('map');
      showToast(`已进入 ${res.world.owner?.nickname || uid} 的主世界 ✨`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '无法访问对方主世界');
    }
  };

  const handleJumpToWorld = async (worldId: number, worldCode?: string) => {
    try {
      if (worldCode) {
        const joined = await api.joinCustomWorld(worldCode);
        await loadWorlds(joined.world);
        setActiveWorld(joined.world);
        setActiveTab('home');
        setHomeViewMode('map');
        setPlazaRefreshKey((k) => k + 1);
        showToast(
          joined.alreadyMember
            ? `已进入「${joined.world.name}」✨`
            : `已加入并进入「${joined.world.name}」✨`
        );
        return;
      }
      const res = await api.getWorld(worldId);
      setActiveWorld(res.world);
      setActiveTab('home');
      setHomeViewMode('map');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '无法进入该世界');
    }
  };

  const handleEnterMainWorldFromPlaza = () => {
    setIsReplaying(false);
    if (myMainWorld) {
      setActiveWorld(myMainWorld);
    }
    setActiveTab('home');
    setHomeViewMode('map');
  };

  const handleEnterPlazaWorld = async (card: PlazaWorldCard) => {
    setIsReplaying(false);
    try {
      if (!card.isMember && card.type === 'custom') {
        const joined = await api.joinCustomWorld(card.code);
        await loadWorlds(joined.world);
        setActiveWorld(joined.world);
        setHomeViewMode('map');
        setPlazaRefreshKey((k) => k + 1);
        showToast(`已加入自定义世界「${joined.world.name}」，快去地图上一起点亮吧 ✨`);
        return;
      }
      setActiveWorld(card);
      setHomeViewMode('map');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '暂时无法进入该世界');
    }
  };

  const handleJoinWorldByCodeFromPlaza = async (code: string) => {
    try {
      const joined = await api.joinCustomWorld(code);
      await loadWorlds(joined.world);
      setActiveWorld(joined.world);
      setHomeViewMode('map');
      setPlazaRefreshKey((k) => k + 1);
      showToast(`已进入自定义世界「${joined.world.name}」✨`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '未找到或无权加入该世界');
    }
  };

  const handleMapPickLocation = async (lng: number, lat: number) => {
    if (!user) {
      setQuickJoinState({
        hint: '1 秒取个昵称，即可在地图上帮 TA 补一颗星，点亮你们的共同坐标 ✨',
      });
      return;
    }
    showToast('正在解析该位置的国家/城市与街道...');
    try {
      const resolved = await api.getNearestCity(lng, lat);
      setPendingLocation({
        province: resolved.province,
        city: resolved.city,
        district: resolved.district || '',
        town: resolved.town || '',
        address: resolved.address || '',
        landmark: resolved.landmark,
        lng,
        lat,
        suggestedTowns: resolved.towns,
      });
    } catch {
      setPendingLocation({
        province: '世界',
        city: '自定义位置',
        town: '',
        landmark: '星光坐标',
        lng,
        lat,
      });
    }
  };

  const handleChangeMapRegion = useCallback(
    (next: MapRegionMode) => {
      setMapRegion((prev) => {
        if (prev === next) return prev;
        showToast(
          next === 'china'
            ? '已切换至「国内」纯中文星空地图 ✨'
            : '已切换至「国际」全球星空地图（含中文国家/名城标注）🌍'
        );
        return next;
      });
    },
    [showToast]
  );

  const handleSearchSelectLocation = (loc: LocationCandidate, openAddModal: boolean) => {
    const zoomByType: Record<LocationCandidate['type'], number> = {
      street: 16,
      poi: 16,
      village: 15,
      town: 14,
      district: 12,
      city: 10,
    };
    const targetZoom = zoomByType[loc.type] || 13;
    const isOverseas = outOfChina(loc.lng, loc.lat);
    if (isOverseas && mapRegion === 'china') {
      setMapRegion('world');
      showToast(`已自动切换至「国际」地图并飞往 ${loc.placeName} 🌍`);
    }
    setSelectedMarker(null);
    setFocusTarget({ lng: loc.lng, lat: loc.lat, zoom: targetZoom, ts: Date.now() });

    if (openAddModal && canEditActive) {
      setPreviewLocation(null);
      setPendingLocation({
        province: loc.province,
        city: loc.city,
        district: loc.district || '',
        town: loc.town,
        address: loc.address || '',
        landmark: loc.landmark,
        lng: loc.lng,
        lat: loc.lat,
      });
    } else {
      setPreviewLocation(loc);
    }
  };

  const handleReactionsUpdated = useCallback(
    (markerId: number, reactions: MarkerReactions, updatedGlow: CityGlow[]) => {
      setMarkers((prev) =>
        prev.map((m) => (m.id === markerId ? { ...m, reactions } : m))
      );
      setSelectedMarker((prev) =>
        prev && prev.id === markerId ? { ...prev, reactions } : prev
      );
      setCityGlow(updatedGlow);
    },
    []
  );

  const handleRefreshAfterMarkerChange = async () => {
    if (!activeWorld || !user) return;
    await loadActiveWorldMarkers(activeWorld.id);
    const [me, updatedWorld] = await Promise.all([api.me(), api.getWorld(activeWorld.id)]);
    setStats(me.stats);
    setActiveWorld(updatedWorld.world);
    await loadWorlds(updatedWorld.world);
  };

  const isGuestMode = !user && Boolean(guestPreview && !guestPreview.locked && activeWorld);
  const isLockedGuestInvite = !user && Boolean(guestPreview?.locked);
  const isImmersiveMode = isReplaying || constellationConfig.active;
  const visitedCountActive = useMemo(
    () => markers.filter((m) => m.status === 'visited').length,
    [markers]
  );
  const meteorIntensity = useMemo<'none' | 'subtle' | 'shower'>(() => {
    if (constellationConfig.active) return meteorShowerOn ? 'shower' : 'none';
    if (isReplaying) return 'shower';
    if (visitedCountActive >= 5) return 'subtle';
    return 'none';
  }, [meteorShowerOn, constellationConfig.active, isReplaying, visitedCountActive]);

  const showOverlapButton = useMemo(() => {
    if (!activeWorld || markers.length === 0) return false;
    if (isGuestMode) return true;
    if (activeWorld.type === 'custom') return true;
    if (user && activeWorld.ownerId !== user.id) return true;
    return false;
  }, [activeWorld, markers.length, isGuestMode, user]);

  const showHelpDropStarButton = useMemo(() => {
    if (!activeWorld) return false;
    if (isGuestMode) return true;
    if (activeWorld.type === 'custom' && canEditActive) return true;
    if (user && activeWorld.ownerId !== user.id && canEditActive) return true;
    return false;
  }, [activeWorld, isGuestMode, canEditActive, user]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-cosmos-950 text-slate-100">
      {/* Deep-space starry night sky */}
      <StarryCanvas />

      {booting ? (
        <div className="relative z-10 flex h-full w-full items-center justify-center text-sm text-sky-200">
          正在点亮星屿世界地图...
        </div>
      ) : isLockedGuestInvite && !showFullLoginModal ? (
        /* Warm branded invite card when a guest opens a Friends-Only / Private Main World link */
        <div className="relative z-10 flex h-full w-full items-center justify-center p-4">
          <div className="glass-panel w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-star"
              style={{ background: guestPreview?.owner?.avatarColor || 'linear-gradient(135deg,#38bdf8,#6366f1)' }}
            >
              {(guestPreview?.owner?.nickname || '星').slice(0, 1)}
            </div>
            <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] text-amber-200 ring-1 ring-amber-300/35">
              <Lock className="h-3 w-3" />
              好友专属星空主世界
            </div>
            <h2 className="mt-2.5 text-lg font-bold text-white">
              {guestPreview?.worldSummary?.name || `${guestPreview?.owner?.nickname}的主世界`}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {guestPreview?.reason}
            </p>
            {guestPreview?.worldSummary && (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-cosmos-950/70 p-3 ring-1 ring-sky-400/15">
                <div>
                  <div className="text-base font-bold text-amber-300">
                    {guestPreview.worldSummary.litCities}
                  </div>
                  <div className="text-[10px] text-slate-400">点亮城市</div>
                </div>
                <div>
                  <div className="text-base font-bold text-sky-300">
                    {guestPreview.worldSummary.visitedCount}
                  </div>
                  <div className="text-[10px] text-slate-400">足迹地点</div>
                </div>
                <div>
                  <div className="text-base font-bold text-indigo-300">
                    {guestPreview.worldSummary.wishlistCount}
                  </div>
                  <div className="text-[10px] text-slate-400">想去愿望</div>
                </div>
              </div>
            )}

            <button
              onClick={() =>
                setQuickJoinState({
                  hint: `1 秒生成星空身份，自动向 ${guestPreview?.owner?.nickname} 发送好友申请，通过后即可进入 TA 的主世界 ✨`,
                  afterAuth: async () => {
                    if (guestPreview?.owner?.uid) {
                      try {
                        await api.sendFriendRequest(guestPreview.owner.uid);
                        showToast(`已向 ${guestPreview.owner.nickname} 发送好友申请 ✨`);
                      } catch {
                        // ignore
                      }
                    }
                  },
                })
              }
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 py-3 text-sm font-semibold text-white shadow-star hover:brightness-110"
            >
              <UserPlus className="h-4 w-4" />
              1 秒轻加入并申请加好友
            </button>

            <button
              onClick={() => setShowFullLoginModal(true)}
              className="mt-3 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-200"
            >
              <LogIn className="h-3.5 w-3.5" />
              已有账号/UID？直接登录查看
            </button>
          </div>
        </div>
      ) : !user && !isGuestMode ? (
        <AuthView onSuccess={handleAuthSuccess} />
      ) : showFullLoginModal && !user ? (
        <div className="relative z-20 h-full w-full">
          <button
            onClick={() => setShowFullLoginModal(false)}
            className="glass-pill fixed left-4 top-4 z-30 rounded-full px-3 py-1.5 text-xs text-sky-200 hover:text-white"
          >
            ← 返回预览地图
          </button>
          <AuthView onSuccess={handleAuthSuccess} />
        </div>
      ) : (
        <>
          {/* Tab 1A: Home Card Plaza Feed (Default Logged-In Home) */}
          {activeTab === 'home' && !isGuestMode && homeViewMode === 'plaza' && user && (
            <HomePlazaView
              currentUser={user}
              myMainWorld={myMainWorld}
              customWorlds={customWorlds}
              refreshKey={plazaRefreshKey}
              onEnterMainWorld={handleEnterMainWorldFromPlaza}
              onEnterPlazaWorld={handleEnterPlazaWorld}
              onOpenShareWorld={(world, initialTab) =>
                setShareWorldModal({ open: true, world, initialTab })
              }
              onOpenCreateWorld={() => setShowCreateWorldModal(true)}
              onJoinByCode={handleJoinWorldByCodeFromPlaza}
              onToast={showToast}
            />
          )}

          {/* Tab 1B: Interactive Starry World Map (Main World / Custom World / Guest Preview) */}
          {((activeTab === 'home' && homeViewMode === 'map') || isGuestMode) && (
            <div className="relative z-10 h-full w-full">
              {!isImmersiveMode &&
                (isGuestMode && activeWorld ? (
                  /* Zero-Login Guest Preview Top Invite Banner */
                  <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col items-center px-3 pt-3">
                    <div className="glass-panel pointer-events-auto flex w-full max-w-xl items-center justify-between gap-2 rounded-2xl border border-amber-300/35 px-3.5 py-2.5 shadow-2xl">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span className="truncate">
                            {activeWorld.owner?.nickname || '好友'}邀请你探索《{activeWorld.name}》
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-sky-200/85">
                          已点亮 {activeWorld.litCities} 城 · 点击地图光点可直接看回忆、点「我也去过」或举手约伴
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() =>
                            setQuickJoinState({
                              hint: `1 秒取个昵称即可加入《${activeWorld.name}》，解锁「我也去过」、举手约伴与一起补点 ✨`,
                            })
                          }
                          className="rounded-full bg-gradient-to-r from-amber-500 to-indigo-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-gold hover:brightness-110"
                        >
                          1 秒加入
                        </button>
                        <button
                          onClick={() => setShowFullLoginModal(true)}
                          className="rounded-full bg-white/10 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/20"
                        >
                          登录
                        </button>
                      </div>
                    </div>
                    <div className="pointer-events-auto mt-2 flex w-full max-w-xl items-center justify-start">
                      <div className="glass-pill flex items-center rounded-full p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleChangeMapRegion('china')}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition ${
                            mapRegion === 'china'
                              ? 'bg-gradient-to-r from-sky-500/45 to-indigo-500/45 text-white ring-1 ring-sky-300/55'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <MapPin className="h-3 w-3 text-sky-300" />
                          国内
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChangeMapRegion('world')}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition ${
                            mapRegion === 'world'
                              ? 'bg-gradient-to-r from-amber-500/40 to-sky-500/45 text-amber-100 ring-1 ring-amber-300/55'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Globe2 className="h-3 w-3 text-amber-300" />
                          国际
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  user && (
                    <TopWorldSwitcher
                      currentUser={user}
                      activeWorld={activeWorld}
                      myMainWorld={myMainWorld}
                      customWorlds={customWorlds}
                      mapRegion={mapRegion}
                      onChangeMapRegion={handleChangeMapRegion}
                      onBackToPlaza={() => {
                        setIsReplaying(false);
                        setSelectedMarker(null);
                        setHomeViewMode('plaza');
                        setPlazaRefreshKey((k) => k + 1);
                      }}
                      onOpenCreateWorld={() => setShowCreateWorldModal(true)}
                      onOpenShareWorld={(w, tab) =>
                        setShareWorldModal({ open: true, world: w, initialTab: tab })
                      }
                      onSelectWorld={(w) => {
                        setIsReplaying(false);
                        setActiveWorld(w);
                      }}
                      onWorldsChanged={(newW) => {
                        loadWorlds(newW);
                        setPlazaRefreshKey((k) => k + 1);
                      }}
                      onOpenCardModal={() => setPosterModal({ city: null })}
                      onToast={showToast}
                    />
                  )
                ))}

              {/* Collapsible Star-Map Explore Dock + User Marker Filter (stays clear of right-side controls on all screen widths) */}
              {activeWorld && !selectedMarker && !isImmersiveMode && (
                <div className="pointer-events-none fixed left-3 top-[7.8rem] z-20 flex flex-col items-start gap-2 sm:left-5 sm:top-[7.2rem] xl:top-20">
                  <div className="pointer-events-auto flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserFilter(false);
                        setShowExploreDock((v) => !v);
                      }}
                      aria-expanded={showExploreDock}
                      aria-label="展开或收起星图玩法菜单"
                      className={`glass-pill celestial-transition flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                        showExploreDock
                          ? 'border-sky-300/55 bg-sky-500/20 text-white'
                          : 'text-slate-100 hover:border-sky-300/45 hover:text-white'
                      }`}
                    >
                      <Sparkles className="h-4 w-4 text-amber-300" />
                      <span>星图玩法</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-slate-300 transition-transform duration-200 ${
                          showExploreDock ? 'rotate-180 text-sky-200' : ''
                        }`}
                      />
                    </button>

                    {/* Home User Marker Filter Button */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowExploreDock(false);
                          setShowUserFilter((v) => !v);
                        }}
                        aria-expanded={showUserFilter}
                        aria-label="按用户搜索筛选地图标记"
                        className={`glass-pill celestial-transition flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold ${
                          showUserFilter || selectedFilterUserIds.length > 0
                            ? 'border-sky-300/60 bg-sky-500/25 text-white shadow-star'
                            : 'text-slate-100 hover:border-sky-300/45 hover:text-white'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5 text-sky-300" />
                        {selectedFilterUsers.length > 0 ? (
                          <span className="flex items-center gap-1.5">
                            <span className="flex -space-x-1">
                              {selectedFilterUsers.slice(0, 3).map((u) => {
                                const b = resolveUserBadge(u);
                                return (
                                  <span
                                    key={u.id}
                                    className="h-2.5 w-2.5 rounded-full ring-1 ring-cosmos-950"
                                    style={{ backgroundColor: b.markerColor }}
                                  />
                                );
                              })}
                            </span>
                            <span className="max-w-[78px] truncate">
                              {selectedFilterUsers.length === 1
                                ? selectedFilterUsers[0].nickname
                                : `已选 ${selectedFilterUsers.length} 人`}
                            </span>
                            <span className="rounded-full bg-white/15 px-1.5 text-[10px]">
                              {displayedMarkers.length}
                            </span>
                          </span>
                        ) : (
                          <span>筛用户</span>
                        )}
                      </button>
                      {selectedFilterUserIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedFilterUserIds([])}
                          title="清除用户筛选，显示全部标记"
                          aria-label="清除用户筛选"
                          className="glass-pill celestial-transition flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:border-sky-300/50 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {showOverlapButton && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowExploreDock(false);
                          setShowUserFilter(false);
                          setShowOverlapModal(true);
                        }}
                        className="glass-pill celestial-transition flex items-center gap-1.5 rounded-full border-amber-300/40 px-3 py-2 text-xs font-semibold text-amber-100 hover:border-amber-300/70"
                      >
                        <HeartHandshake className="h-3.5 w-3.5 text-amber-300" />
                        测重合度
                      </button>
                    )}
                  </div>

                  {showUserFilter && (
                    <UserMarkerFilterPopover
                      markers={markers}
                      currentUser={user}
                      selectedUserIds={selectedFilterUserIds}
                      onChangeSelectedUserIds={setSelectedFilterUserIds}
                      onFocusUserMarkers={handleFocusUserMarkers}
                      onVisitUserWorld={user ? handleVisitUserMainWorld : undefined}
                      onClose={() => setShowUserFilter(false)}
                    />
                  )}

                  {showExploreDock && (
                    <div className="glass-panel pointer-events-auto w-60 overflow-hidden rounded-2xl divide-y divide-white/[0.06] sm:w-64">
                      {markers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            setPreviewLocation(null);
                            setSelectedMarker(null);
                            setIsReplaying(true);
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Play className="h-4 w-4 shrink-0 fill-amber-300 text-amber-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">足迹星轨回放</div>
                            <div className="truncate text-[11px] text-slate-400">按时间串联流星轨迹动画</div>
                          </div>
                        </button>
                      )}
                      {markers.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            setPreviewLocation(null);
                            setSelectedMarker(null);
                            setConstellationConfig((prev) => ({
                              ...prev,
                              active: true,
                              name:
                                prev.name && prev.name !== '星河漫游座'
                                  ? prev.name
                                  : `${(activeWorld.name || '星河').slice(0, 4)}座`,
                            }));
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">专属星座模式</div>
                            <div className="truncate text-[11px] text-slate-400">将点亮城市连成专属星图</div>
                          </div>
                        </button>
                      )}
                      {markers.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            setPreviewLocation(null);
                            setSelectedMarker(null);
                            setShowGeoQuizModal(true);
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Compass className="h-4 w-4 shrink-0 text-sky-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">猜猜这是哪儿</div>
                            <div className="truncate text-[11px] text-slate-400">看回忆线索竞猜城市坐标</div>
                          </div>
                        </button>
                      )}
                      {((user && canEditActive) || isGuestMode) && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            setPreviewLocation(null);
                            setSelectedMarker(null);
                            if (!user) {
                              setQuickJoinState({
                                hint: '1 秒取个昵称即可用「相册 EXIF 一键点亮」批量导入你的旅行照片，10 秒生成专属世界星空地图 ✨',
                                afterAuth: () => setShowExifBatchModal(true),
                              });
                            } else {
                              setShowExifBatchModal(true);
                            }
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Camera className="h-4 w-4 shrink-0 text-emerald-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">相册一键点亮</div>
                            <div className="truncate text-[11px] text-slate-400">自动识别照片坐标批量标点</div>
                          </div>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowExploreDock(false);
                          setPreviewLocation(null);
                          setSelectedMarker(null);
                          setShowWheelModal(true);
                        }}
                        className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                      >
                        <Dices className="h-4 w-4 shrink-0 text-sky-300" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">下一站转盘</div>
                          <div className="truncate text-[11px] text-slate-400">从想去清单随机抽取目的地</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowExploreDock(false);
                          setPreviewLocation(null);
                          setSelectedMarker(null);
                          setCapsuleModalState({ open: true, focusedId: null });
                        }}
                        className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                      >
                        <Hourglass className="h-4 w-4 shrink-0 text-violet-300" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white">
                            时光胶囊{capsules.length > 0 ? ` (${capsules.length})` : ''}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">埋下约定日期或心愿解封信</div>
                        </div>
                      </button>
                      {showHelpDropStarButton && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            if (!user) {
                              setQuickJoinState({
                                hint: `1 秒取个昵称加入《${activeWorld.name}》，马上就能在地图上帮 TA 补一颗星 ✨`,
                                afterAuth: () => {
                                  showToast('✨ 加入成功！点右上角“选点”或下方搜索具体村镇街道即可补一颗星');
                                },
                              });
                            } else {
                              showToast('✨ 点击右侧“选点”按钮或在下方搜索任意村镇/街道，即可帮 TA 补一颗星！');
                            }
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Star className="h-4 w-4 shrink-0 text-amber-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">帮 TA 补一颗星</div>
                            <div className="truncate text-[11px] text-slate-400">在地图上为好友点亮共同回忆</div>
                          </div>
                        </button>
                      )}
                      {isGuestMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowExploreDock(false);
                            setPosterModal({ city: null });
                          }}
                          className="celestial-transition flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-sky-400/10"
                        >
                          <Share2 className="h-4 w-4 shrink-0 text-indigo-300" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">生成分享海报</div>
                            <div className="truncate text-[11px] text-slate-400">保存星图明信片分享给好友</div>
                          </div>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              <ChinaStarMap
                mapRegion={mapRegion}
                onRequestRegionChange={setMapRegion}
                markers={displayedMarkers}
                cityGlow={displayedCityGlow}
                capsules={capsules}
                selectedMarkerId={selectedMarker?.id || null}
                canEdit={canEditActive && !isImmersiveMode}
                focusTarget={focusTarget}
                previewLocation={previewLocation}
                replayState={replayRenderState}
                constellationConfig={constellationConfig}
                hideControls={isImmersiveMode}
                onClearPreviewLocation={() => setPreviewLocation(null)}
                onMarkPreviewLocation={(loc) => {
                  setPreviewLocation(null);
                  setPendingLocation({
                    province: loc.province,
                    city: loc.city,
                    district: loc.district || '',
                    town: loc.town,
                    address: loc.address || '',
                    landmark: loc.landmark,
                    lng: loc.lng,
                    lat: loc.lat,
                  });
                }}
                onSelectMarker={(m) => {
                  if (outOfChina(m.lng, m.lat) && mapRegion === 'china') {
                    setMapRegion('world');
                  }
                  setPreviewLocation(null);
                  setSelectedMarker(m);
                  setFocusTarget({
                    lng: m.lng,
                    lat: m.lat,
                    zoom: m.town ? 13 : 10,
                    ts: Date.now(),
                  });
                }}
                onSelectCapsule={(cap) => {
                  setPreviewLocation(null);
                  setSelectedMarker(null);
                  setCapsuleModalState({ open: true, focusedId: cap.id });
                }}
                onMapPickLocation={handleMapPickLocation}
                onLocateToast={showToast}
              />

              {/* Meteor Shower Sky Overlay above Leaflet map */}
              {meteorIntensity !== 'none' && (
                <MeteorShowerOverlay intensity={meteorIntensity} />
              )}

              {/* Combination C: Exclusive Astronomical Constellation Mode HUD */}
              {constellationConfig.active && activeWorld && (
                <ConstellationOverlay
                  world={activeWorld}
                  currentUser={user}
                  markers={markers}
                  config={constellationConfig}
                  meteorShowerOn={meteorShowerOn}
                  onChangeConfig={setConstellationConfig}
                  onToggleMeteorShower={() => setMeteorShowerOn((v) => !v)}
                  onClose={() =>
                    setConstellationConfig((prev) => ({ ...prev, active: false }))
                  }
                  onToast={showToast}
                />
              )}

              {/* P2 Cinematic Star-Trail Journey Replay Overlay */}
              {isReplaying && activeWorld && (
                <JourneyReplayOverlay
                  world={activeWorld}
                  markers={markers}
                  onRenderStateChange={setReplayRenderState}
                  onOpenPoster={() => setPosterModal({ city: null, template: 'persona' })}
                  onClose={() => {
                    setIsReplaying(false);
                    setReplayRenderState(null);
                  }}
                  onToast={showToast}
                />
              )}

              {/* Bottom Search Bar (Logged-in) OR Guest Bottom CTA Bar */}
              {!selectedMarker &&
                !isImmersiveMode &&
                (user ? (
                  <BottomSearchBar
                    canEdit={canEditActive}
                    mapRegion={mapRegion}
                    onSelectLocation={handleSearchSelectLocation}
                    onSelectWorld={(w) => {
                      loadWorlds(w);
                    }}
                    onVisitUserMainWorld={handleVisitUserMainWorld}
                    onToast={showToast}
                  />
                ) : (
                  isGuestMode &&
                  activeWorld && (
                    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
                      <div className="glass-panel pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-2xl border border-sky-300/30 p-3 shadow-2xl">
                        <div className="min-w-0 text-xs text-slate-200">
                          <div className="font-semibold text-white">想回应或共建这片星空？</div>
                          <div className="truncate text-[11px] text-slate-400">
                            免密码 1 秒取昵称，立即点亮「我也去过」或测重合度
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setQuickJoinState({
                              hint: `1 秒取个昵称即可加入《${activeWorld.name}》并拥有你自己的世界星空主世界 ✨`,
                            })
                          }
                          className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 via-sky-500 to-indigo-500 px-3.5 py-2 text-xs font-semibold text-white shadow-star hover:brightness-110"
                        >
                          我也来点亮 ✨
                        </button>
                      </div>
                    </div>
                  )
                ))}

              {selectedMarker && (
                <MarkerDetailSheet
                  marker={selectedMarker}
                  currentUser={user}
                  canEdit={canEditActive}
                  shareCode={activeWorld?.type === 'custom' ? activeWorld.code : undefined}
                  onClose={() => setSelectedMarker(null)}
                  onMarkerUpdated={handleRefreshAfterMarkerChange}
                  onMarkerDeleted={() => {
                    setSelectedMarker(null);
                    handleRefreshAfterMarkerChange();
                  }}
                  onReactionsUpdated={handleReactionsUpdated}
                  onOpenPoster={(opts) => setPosterModal(opts)}
                  onRequireAuth={(hint, afterAuth) => setQuickJoinState({ hint, afterAuth })}
                  onToast={showToast}
                />
              )}
            </div>
          )}

          {/* Logged-in Only Tabs & Bottom Navigation */}
          {user && (
            <>
              {activeTab === 'friends' && (
                <FriendsTab
                  currentUser={user}
                  onVisitMainWorld={handleVisitUserMainWorld}
                  onStartDm={(peer) => {
                    setInitialDmPeer(peer);
                    setActiveTab('messages');
                  }}
                  onFriendCountChanged={async () => {
                    await refreshBadges();
                    const me = await api.me();
                    setStats(me.stats);
                  }}
                  onToast={showToast}
                />
              )}

              {activeTab === 'messages' && (
                <MessagesTab
                  currentUser={user}
                  initialDmPeer={initialDmPeer}
                  realtimeTick={realtimeTick}
                  onJumpToWorld={handleJumpToWorld}
                  onUnreadChanged={refreshBadges}
                  onToast={showToast}
                />
              )}

              {activeTab === 'profile' && (
                <ProfileTab
                  user={user}
                  stats={stats}
                  onUserUpdated={(u) => {
                    setUser(u);
                    loadWorlds();
                    if (activeWorld) {
                      loadActiveWorldMarkers(activeWorld.id);
                    }
                  }}
                  onLogout={handleLogout}
                  onToast={showToast}
                />
              )}

              {!isImmersiveMode && (
                <BottomNavBar
                  activeTab={activeTab}
                  unreadMessages={unreadMessages}
                  pendingRequests={pendingRequests}
                  onChange={(t) => {
                    if (t !== 'messages') setInitialDmPeer(null);
                    if (t === 'home' && activeTab === 'home' && homeViewMode === 'map') {
                      setIsReplaying(false);
                      setSelectedMarker(null);
                      setHomeViewMode('plaza');
                      setPlazaRefreshKey((k) => k + 1);
                      return;
                    }
                    setActiveTab(t);
                  }}
                />
              )}
            </>
          )}

          {/* Create Custom World Modal (with Plaza Publish Toggle) */}
          {showCreateWorldModal && user && (
            <CreateCustomWorldModal
              onClose={() => setShowCreateWorldModal(false)}
              onCreated={async (createdWorld) => {
                setShowCreateWorldModal(false);
                await loadWorlds(createdWorld);
                setActiveWorld(createdWorld);
                setActiveTab('home');
                setHomeViewMode('map');
                setPlazaRefreshKey((k) => k + 1);
              }}
              onToast={showToast}
            />
          )}

          {/* Share Custom World to Plaza / Friends Modal */}
          {shareWorldModal.open && user && (
            <ShareWorldModal
              currentUser={user}
              initialWorld={shareWorldModal.world}
              myCustomWorlds={customWorlds}
              initialTab={shareWorldModal.initialTab}
              onClose={() => setShareWorldModal({ open: false, world: null })}
              onWorldUpdated={(updatedWorld) => {
                loadWorlds(activeWorld?.id === updatedWorld.id ? updatedWorld : undefined);
                setPlazaRefreshKey((k) => k + 1);
              }}
              onOpenCreateWorld={() => setShowCreateWorldModal(true)}
              onOpenPosterModal={(targetWorld) => {
                setActiveWorld(targetWorld);
                setPosterModal({ city: null });
              }}
              onToast={showToast}
            />
          )}

          {/* Add Marker Modal */}
          {pendingLocation && activeWorld && user && (
            <AddMarkerModal
              worldId={activeWorld.id}
              worldName={activeWorld.name}
              currentUser={user}
              location={pendingLocation}
              onClose={() => setPendingLocation(null)}
              onCreated={(created) => {
                setPendingLocation(null);
                setSelectedMarker(created);
                handleRefreshAfterMarkerChange();
              }}
              onToast={showToast}
            />
          )}

          {/* 4-Template WeChat Share Poster Modal */}
          {posterModal && activeWorld && (
            <CityMemoryCardModal
              world={activeWorld}
              currentUser={user}
              markers={markers}
              cityGlow={cityGlow}
              initialCity={posterModal.city}
              initialMarkerId={posterModal.markerId}
              initialTemplate={posterModal.template}
              onClose={() => setPosterModal(null)}
              onToast={showToast}
            />
          )}

          {/* Dual-Person Footprint Overlap Compare Modal */}
          {showOverlapModal && activeWorld && (
            <OverlapCompareModal
              world={activeWorld}
              markers={markers}
              currentUser={user}
              myVisitedCities={myMainVisitedCities}
              onClose={() => setShowOverlapModal(false)}
              onToast={showToast}
            />
          )}

          {/* Combination A: GeoGuessr Quiz Challenge & Leaderboard Modal */}
          {showGeoQuizModal && activeWorld && (
            <GeoQuizModal
              world={activeWorld}
              currentUser={user}
              mapRegion={mapRegion}
              shareCode={activeWorld.type === 'custom' ? activeWorld.code : undefined}
              onClose={() => setShowGeoQuizModal(false)}
              onRequireAuth={(hint) => {
                setShowGeoQuizModal(false);
                setQuickJoinState({ hint });
              }}
              onToast={showToast}
            />
          )}

          {/* Combination B: EXIF Album Batch Light-Up Modal */}
          {showExifBatchModal && activeWorld && user && (
            <ExifBatchLightModal
              world={activeWorld}
              onClose={() => setShowExifBatchModal(false)}
              onImported={handleRefreshAfterMarkerChange}
              onStartReplay={() => {
                setSelectedMarker(null);
                setPreviewLocation(null);
                setIsReplaying(true);
              }}
              onOpenPoster={() => setPosterModal({ city: null, template: 'persona' })}
              onToast={showToast}
            />
          )}

          {/* Combination D1: Wishlist Fortune Wheel, Group Vote & Midpoint Meetup Modal */}
          {showWheelModal && activeWorld && (
            <WishlistWheelModal
              world={activeWorld}
              markers={markers}
              currentUser={user}
              canEdit={canEditActive}
              shareCode={activeWorld.type === 'custom' ? activeWorld.code : undefined}
              onClose={() => setShowWheelModal(false)}
              onFlyTo={(lng, lat, zoom = 11) => {
                if (outOfChina(lng, lat) && mapRegion === 'china') {
                  setMapRegion('world');
                }
                setFocusTarget({ lng, lat, zoom, ts: Date.now() });
              }}
              onMarkerCreated={handleRefreshAfterMarkerChange}
              onRequireAuth={(hint) => {
                setShowWheelModal(false);
                setQuickJoinState({ hint });
              }}
              onToast={showToast}
            />
          )}

          {/* Combination D2: Time Capsules Modal */}
          {capsuleModalState.open && activeWorld && (
            <TimeCapsuleModal
              world={activeWorld}
              capsules={capsules}
              focusedCapsuleId={capsuleModalState.focusedId}
              currentUser={user}
              canEdit={canEditActive}
              onClose={() => setCapsuleModalState({ open: false, focusedId: null })}
              onCapsulesChanged={async () => {
                await loadActiveWorldCapsules(
                  activeWorld.id,
                  activeWorld.type === 'custom' ? activeWorld.code : undefined
                );
              }}
              onFlyTo={(lng, lat, zoom = 12) =>
                setFocusTarget({ lng, lat, zoom, ts: Date.now() })
              }
              onRequireAuth={(hint) => {
                setCapsuleModalState({ open: false, focusedId: null });
                setQuickJoinState({ hint });
              }}
              onToast={showToast}
            />
          )}
        </>
      )}

      {/* 1-Second Passwordless Quick Join Modal */}
      {quickJoinState && (
        <QuickJoinModal
          worldName={activeWorld?.name || guestPreview?.worldSummary?.name}
          actionHint={quickJoinState.hint}
          onClose={() => setQuickJoinState(null)}
          onSuccess={handleAuthSuccess}
          onSwitchToFullLogin={() => {
            setQuickJoinState(null);
            setShowFullLoginModal(true);
          }}
        />
      )}

      {/* Global Starry Toast */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-[7.5rem] z-[90] max-w-[90vw] -translate-x-1/2 rounded-full border border-sky-300/35 bg-cosmos-900/95 px-4 py-2 text-center text-xs font-medium text-sky-100 shadow-star backdrop-blur-md sm:top-[6.8rem]">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
