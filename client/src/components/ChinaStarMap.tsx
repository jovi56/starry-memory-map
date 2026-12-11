import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Crosshair,
  Layers,
  MapPinPlus,
  Minus,
  Palette,
  Plus,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  CityGlow,
  ConstellationConfig,
  LocationCandidate,
  Marker,
  MarkerStatus,
  ReplayRenderState,
  TimeCapsuleItem,
} from '../types';
import { gcj02ToWgs84, outOfChina, wgs84ToGcj02 } from '../utils/coordTransform';
import { buildMarkerIconSvgString, hexToRgba, resolveUserBadge } from '../utils/userBadge';
import { useAppTheme } from '../utils/theme';
import { ThemeSwitcher, getThemeToastMessage } from './ThemeSwitcher';

export type MapRegionMode = 'china' | 'world';
type MapStyleId = 'starry' | 'standard' | 'satellite';

interface MapStyleMeta {
  id: MapStyleId;
  label: string;
  desc: string;
}

const CHINA_STYLES: MapStyleMeta[] = [
  { id: 'starry', label: '星夜蓝图', desc: '星空深蓝·中文城镇街道' },
  { id: 'standard', label: '标准地图', desc: '日间高清·中文乡村道路' },
  { id: 'satellite', label: '卫星实景', desc: '高清航拍·中文地名路网' },
];

const WORLD_STYLES: MapStyleMeta[] = [
  { id: 'starry', label: '星夜世界', desc: '星空深蓝·全球街道城镇' },
  { id: 'standard', label: '标准世界', desc: '日间高清·全球道路地名' },
  { id: 'satellite', label: '全球卫星', desc: '高清航拍·全球地名叠加' },
];

const CHINA_CENTER: [number, number] = [35.4, 104.2];
const CHINA_ZOOM = 5;
const WORLD_CENTER: [number, number] = [24, 105];
const WORLD_ZOOM = 2;

const INTL_COUNTRY_LABELS: { name: string; lat: number; lng: number; ocean?: boolean }[] = [
  { name: '中国', lat: 35.5, lng: 104.0 },
  { name: '俄罗斯', lat: 61.5, lng: 96.0 },
  { name: '日本', lat: 36.5, lng: 138.5 },
  { name: '韩国', lat: 36.2, lng: 127.8 },
  { name: '泰国', lat: 15.2, lng: 101.0 },
  { name: '印度', lat: 21.5, lng: 79.0 },
  { name: '印度尼西亚', lat: -2.0, lng: 117.0 },
  { name: '澳大利亚', lat: -25.0, lng: 134.0 },
  { name: '新西兰', lat: -42.5, lng: 172.0 },
  { name: '法国', lat: 46.6, lng: 2.4 },
  { name: '英国', lat: 54.0, lng: -2.0 },
  { name: '德国', lat: 51.2, lng: 10.4 },
  { name: '意大利', lat: 42.6, lng: 12.6 },
  { name: '西班牙', lat: 40.2, lng: -3.7 },
  { name: '瑞士', lat: 46.8, lng: 8.2 },
  { name: '冰岛', lat: 64.9, lng: -18.8 },
  { name: '土耳其', lat: 39.0, lng: 35.2 },
  { name: '阿联酋', lat: 24.2, lng: 54.4 },
  { name: '埃及', lat: 26.8, lng: 30.8 },
  { name: '南非', lat: -29.0, lng: 24.0 },
  { name: '美国', lat: 39.5, lng: -98.5 },
  { name: '加拿大', lat: 56.5, lng: -106.0 },
  { name: '墨西哥', lat: 23.6, lng: -102.5 },
  { name: '巴西', lat: -14.2, lng: -51.9 },
  { name: '阿根廷', lat: -36.5, lng: -64.0 },
  { name: '太平洋', lat: 8.0, lng: 165.0, ocean: true },
  { name: '太平洋', lat: 8.0, lng: -155.0, ocean: true },
  { name: '大西洋', lat: 22.0, lng: -40.0, ocean: true },
  { name: '印度洋', lat: -16.0, lng: 78.0, ocean: true },
];

const INTL_CITY_LABELS: { name: string; lat: number; lng: number }[] = [
  { name: '东京', lat: 35.68, lng: 139.75 },
  { name: '京都', lat: 35.01, lng: 135.77 },
  { name: '首尔', lat: 37.56, lng: 126.98 },
  { name: '曼谷', lat: 13.75, lng: 100.5 },
  { name: '新加坡', lat: 1.35, lng: 103.82 },
  { name: '巴黎', lat: 48.86, lng: 2.35 },
  { name: '伦敦', lat: 51.51, lng: -0.13 },
  { name: '罗马', lat: 41.9, lng: 12.5 },
  { name: '苏黎世', lat: 47.37, lng: 8.54 },
  { name: '巴塞罗那', lat: 41.39, lng: 2.17 },
  { name: '阿姆斯特丹', lat: 52.37, lng: 4.9 },
  { name: '雷克雅未克', lat: 64.14, lng: -21.93 },
  { name: '莫斯科', lat: 55.75, lng: 37.62 },
  { name: '伊斯坦布尔', lat: 41.01, lng: 28.98 },
  { name: '迪拜', lat: 25.2, lng: 55.27 },
  { name: '开罗', lat: 30.04, lng: 31.24 },
  { name: '纽约', lat: 40.71, lng: -74.01 },
  { name: '旧金山', lat: 37.77, lng: -122.42 },
  { name: '洛杉矶', lat: 34.05, lng: -118.24 },
  { name: '温哥华', lat: 49.28, lng: -123.12 },
  { name: '悉尼', lat: -33.87, lng: 151.21 },
  { name: '皇后镇', lat: -45.03, lng: 168.66 },
  { name: '里约热内卢', lat: -22.91, lng: -43.17 },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getZoomScaleLabel(zoom: number, region: MapRegionMode): string {
  if (region === 'china') {
    if (zoom <= 5) return '全国星图';
    if (zoom <= 8) return '省市视图';
    if (zoom <= 11) return '城市/区县级';
    if (zoom <= 14) return '乡镇/片区级';
    return '街道/村落级';
  }
  if (zoom <= 2) return '全球星图';
  if (zoom <= 4) return '大洲/国家视图';
  if (zoom <= 7) return '国家/省州视图';
  if (zoom <= 11) return '城市/区县级';
  if (zoom <= 14) return '乡镇/片区级';
  return '街道/村落级';
}

function toDisplayLatLng(lng: number, lat: number, coordSys: 'gcj02' | 'wgs84'): [number, number] {
  if (coordSys === 'gcj02') {
    const [gLng, gLat] = wgs84ToGcj02(lng, lat);
    return [gLat, gLng];
  }
  return [lat, lng];
}

function fromDisplayLatLng(lat: number, lng: number, coordSys: 'gcj02' | 'wgs84'): [number, number] {
  if (coordSys === 'gcj02') {
    return gcj02ToWgs84(lng, lat);
  }
  return [lng, lat];
}

// Compute a graceful quadratic Bézier arc between two map coordinates for the star-trail comet
function computeStarArcPoints(
  a: [number, number],
  b: [number, number],
  steps = 36
): [number, number][] {
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const dist = Math.hypot(dLat, dLng);
  if (dist < 0.0001) return [a, b];

  // Bow gently northward / perpendicular so global constellation arcs look poetic
  const curveAmp = Math.min(12, dist * 0.2);
  let perpLat = -dLng / dist;
  let perpLng = dLat / dist;
  if (perpLat < 0) {
    perpLat = -perpLat;
    perpLng = -perpLng;
  }
  const ctrlLat = midLat + perpLat * curveAmp;
  const ctrlLng = midLng + perpLng * curveAmp;

  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const oneMinus = 1 - t;
    const lat = oneMinus * oneMinus * lat1 + 2 * oneMinus * t * ctrlLat + t * t * lat2;
    const lng = oneMinus * oneMinus * lng1 + 2 * oneMinus * t * ctrlLng + t * t * lng2;
    pts.push([lat, lng]);
  }
  return pts;
}

interface ChinaStarMapProps {
  mapRegion?: MapRegionMode;
  onRequestRegionChange?: (region: MapRegionMode) => void;
  markers: Marker[];
  cityGlow: CityGlow[];
  capsules?: TimeCapsuleItem[];
  selectedMarkerId: number | null;
  canEdit: boolean;
  focusTarget: { lng: number; lat: number; zoom?: number; ts: number } | null;
  previewLocation?: LocationCandidate | null;
  replayState?: ReplayRenderState | null;
  constellationConfig?: ConstellationConfig | null;
  hideControls?: boolean;
  onClearPreviewLocation?: () => void;
  onMarkPreviewLocation?: (loc: LocationCandidate) => void;
  onSelectMarker: (marker: Marker) => void;
  onSelectCapsule?: (capsule: TimeCapsuleItem) => void;
  onMapPickLocation: (lng: number, lat: number) => void;
  onLocateToast: (msg: string) => void;
}

export function ChinaStarMap({
  mapRegion = 'china',
  onRequestRegionChange,
  markers,
  cityGlow,
  capsules = [],
  selectedMarkerId,
  canEdit,
  focusTarget,
  previewLocation,
  replayState,
  constellationConfig,
  hideControls = false,
  onClearPreviewLocation,
  onMarkPreviewLocation,
  onSelectMarker,
  onSelectCapsule,
  onMapPickLocation,
  onLocateToast,
}: ChinaStarMapProps) {
  const { theme } = useAppTheme();
  const [mapStyle, setMapStyle] = useState<MapStyleId>('starry');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | MarkerStatus>('all');
  const [pickMode, setPickMode] = useState(false);
  const [locating, setLocating] = useState(false);
  const [zoom, setZoom] = useState(mapRegion === 'china' ? CHINA_ZOOM : WORLD_ZOOM);
  const [userPos, setUserPos] = useState<{ lng: number; lat: number } | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const intlLabelLayerRef = useRef<L.LayerGroup | null>(null);
  const glowLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const userPosLayerRef = useRef<L.LayerGroup | null>(null);
  const previewLayerRef = useRef<L.LayerGroup | null>(null);
  const replayLayerRef = useRef<L.LayerGroup | null>(null);
  const constellationLayerRef = useRef<L.LayerGroup | null>(null);
  const capsuleLayerRef = useRef<L.LayerGroup | null>(null);
  const lastReplayCameraKeyRef = useRef<string>('');
  const prevRegionRef = useRef<MapRegionMode>(mapRegion);
  const focusTargetRef = useRef(focusTarget);
  focusTargetRef.current = focusTarget;
  const onSelectCapsuleRef = useRef(onSelectCapsule);
  onSelectCapsuleRef.current = onSelectCapsule;

  const pickModeRef = useRef(pickMode);
  const canEditRef = useRef(canEdit);
  const activeCoordSys: 'gcj02' | 'wgs84' = mapRegion === 'china' ? 'gcj02' : 'wgs84';
  const coordSysRef = useRef<'gcj02' | 'wgs84'>(activeCoordSys);
  const onMapPickLocationRef = useRef(onMapPickLocation);
  const onSelectMarkerRef = useRef(onSelectMarker);

  const styleOptions = useMemo<MapStyleMeta[]>(() => {
    const base = mapRegion === 'china' ? CHINA_STYLES : WORLD_STYLES;
    return base.map((item) =>
      item.id === 'starry'
        ? {
            ...item,
            label: theme.mapStyleLabel,
            desc: theme.mapStyleDesc,
          }
        : item
    );
  }, [mapRegion, theme.mapStyleLabel, theme.mapStyleDesc]);

  pickModeRef.current = pickMode;
  canEditRef.current = canEdit;
  coordSysRef.current = activeCoordSys;
  onMapPickLocationRef.current = onMapPickLocation;
  onSelectMarkerRef.current = onSelectMarker;

  const visibleMarkers = useMemo(() => {
    if (filter === 'all') return markers;
    return markers.filter((m) => m.status === filter);
  }, [markers, filter]);

  // 1. Initialize Leaflet Map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: mapRegion === 'china' ? CHINA_CENTER : WORLD_CENTER,
      zoom: mapRegion === 'china' ? CHINA_ZOOM : WORLD_ZOOM,
      minZoom: mapRegion === 'china' ? 4 : 2,
      maxZoom: 18,
      maxBounds: L.latLngBounds(
        [-85, -1800],
        [85, 1800]
      ),
      maxBoundsViscosity: 0.75,
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: true,
      preferCanvas: true,
    });

    // Dedicated non-interactive pane for golden city nebula glow
    const glowPane = map.createPane('cityGlowPane');
    glowPane.style.zIndex = '360';
    glowPane.style.pointerEvents = 'none';

    // Dedicated non-interactive pane for Chinese labels on International world map
    const intlLabelPane = map.createPane('intlLabelPane');
    intlLabelPane.style.zIndex = '380';
    intlLabelPane.style.pointerEvents = 'none';

    // Dedicated non-interactive pane for P2 Star-Trail Replay meteor arcs
    const replayPane = map.createPane('replayPane');
    replayPane.style.zIndex = '415';
    replayPane.style.pointerEvents = 'none';

    // Dedicated non-interactive pane for Exclusive Constellation Mode geometry
    const constPane = map.createPane('constellationPane');
    constPane.style.zIndex = '412';
    constPane.style.pointerEvents = 'none';

    tileLayerGroupRef.current = L.layerGroup().addTo(map);
    intlLabelLayerRef.current = L.layerGroup().addTo(map);
    glowLayerRef.current = L.layerGroup().addTo(map);
    userPosLayerRef.current = L.layerGroup().addTo(map);
    previewLayerRef.current = L.layerGroup().addTo(map);
    constellationLayerRef.current = L.layerGroup().addTo(map);
    replayLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    capsuleLayerRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setZoom(map.getZoom());
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!pickModeRef.current || !canEditRef.current) return;
      const wrapped = e.latlng.wrap();
      const [lng, lat] = fromDisplayLatLng(wrapped.lat, wrapped.lng, coordSysRef.current);
      setPickMode(false);
      onMapPickLocationRef.current(Number(lng.toFixed(6)), Number(lat.toFixed(6)));
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 2. Switch real map tiles whenever mapRegion or mapStyle changes
  useEffect(() => {
    const group = tileLayerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    map.setMinZoom(mapRegion === 'china' ? 4 : 2);

    if (mapRegion === 'china') {
      if (mapStyle === 'starry' || mapStyle === 'standard') {
        L.tileLayer(
          'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',
          {
            subdomains: ['1', '2', '3', '4'],
            maxZoom: 18,
            maxNativeZoom: 18,
            attribution: '© 高德地图 · 星屿中国星图',
          }
        ).addTo(group);
      } else {
        L.tileLayer(
          'https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}',
          {
            subdomains: ['1', '2', '3', '4'],
            maxZoom: 18,
            maxNativeZoom: 18,
            attribution: '© 高德卫星影像',
          }
        ).addTo(group);
        L.tileLayer(
          'https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}',
          {
            subdomains: ['1', '2', '3', '4'],
            maxZoom: 18,
            maxNativeZoom: 18,
            opacity: 0.92,
          }
        ).addTo(group);
      }
    } else if (mapStyle === 'starry' || mapStyle === 'standard') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          maxNativeZoom: 18,
          attribution: '© Esri World Street Map · 星屿国际星图',
        }
      ).addTo(group);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          maxNativeZoom: 18,
          attribution: '© Esri World Imagery',
        }
      ).addTo(group);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          maxNativeZoom: 18,
          opacity: 0.9,
        }
      ).addTo(group);
    }
  }, [mapRegion, mapStyle]);

  // 2b. Smoothly adjust camera when user switches between 国内 (China) and 国际 (International)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (prevRegionRef.current === mapRegion) return;
    prevRegionRef.current = mapRegion;

    // If a fresh search/marker focus triggered this switch, let focusTarget handle the flight
    const recentFocus = focusTargetRef.current && Date.now() - focusTargetRef.current.ts < 600;
    if (recentFocus) return;

    if (mapRegion === 'china') {
      map.flyTo(CHINA_CENTER, CHINA_ZOOM, { duration: 0.85 });
    } else {
      map.flyTo(WORLD_CENTER, WORLD_ZOOM, { duration: 0.85 });
    }
  }, [mapRegion]);

  // 2c. Render Chinese country/ocean/city labels on International map so global view stays Chinese-first
  useEffect(() => {
    const layer = intlLabelLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (mapRegion !== 'world' || constellationConfig?.active || zoom >= 10) return;

    if (zoom <= 5) {
      for (const item of INTL_COUNTRY_LABELS) {
        const icon = L.divIcon({
          className: 'leaflet-div-icon',
          html: `<div class="intl-zh-label ${item.ocean ? 'ocean' : 'country'}">${item.name}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([item.lat, item.lng], {
          icon,
          pane: 'intlLabelPane',
          interactive: false,
          keyboard: false,
        }).addTo(layer);
      }
    }

    if (zoom >= 4 && zoom <= 9) {
      for (const c of INTL_CITY_LABELS) {
        const icon = L.divIcon({
          className: 'leaflet-div-icon',
          html: `<div class="intl-zh-label city">· ${c.name}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([c.lat, c.lng], {
          icon,
          pane: 'intlLabelPane',
          interactive: false,
          keyboard: false,
        }).addTo(layer);
      }
    }
  }, [mapRegion, zoom, constellationConfig?.active]);

  // 3. Fly to focused target (from search, marker select, etc.)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    const [lat, lng] = toDisplayLatLng(focusTarget.lng, focusTarget.lat, activeCoordSys);
    const minZ = mapRegion === 'china' ? 4 : 2;
    const targetZoom = Math.min(18, Math.max(minZ, focusTarget.zoom ?? 12));
    map.flyTo([lat, lng], targetZoom, { duration: 0.9 });
  }, [focusTarget, activeCoordSys, mapRegion]);

  // 4. Render City Starlight Glow layer (zoom-calibrated + neighbor-density dampened so adjacent cities never occlude each other)
  useEffect(() => {
    const layer = glowLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (filter === 'wishlist' || cityGlow.length === 0) return;

    // Project cities to screen pixels so we can dampen halo size where neighboring cities sit close together
    const projected = cityGlow.map((c) => {
      const [lat, lng] = toDisplayLatLng(c.lng, c.lat, activeCoordSys);
      const pt = map.latLngToContainerPoint([lat, lng]);
      return { city: c, lat, lng, x: pt.x, y: pt.y };
    });

    // Zoom-adaptive base radius & opacity: crisp astronomical pinpoints at global/national scale, subtle whisper at street level
    const zoomProfile =
      zoom <= 3
        ? { base: 20, step: 4.5, maxD: 42, opScale: 0.72 }
        : zoom <= 5
          ? { base: 26, step: 7.5, maxD: 64, opScale: 0.78 }
          : zoom <= 8
            ? { base: 34, step: 9.5, maxD: 82, opScale: 0.72 }
            : zoom <= 11
              ? { base: 42, step: 11, maxD: 94, opScale: 0.56 }
              : zoom <= 14
                ? { base: 46, step: 11, maxD: 100, opScale: 0.34 }
                : { base: 48, step: 10, maxD: 98, opScale: 0.2 };

    for (let i = 0; i < projected.length; i++) {
      const curr = projected[i];
      const c = curr.city;

      // Measure pixel distance to nearest other lit city to prevent muddy overlapping blobs
      let nearestDist = Infinity;
      for (let j = 0; j < projected.length; j++) {
        if (i === j) continue;
        const d = Math.hypot(curr.x - projected[j].x, curr.y - projected[j].y);
        if (d < nearestDist) nearestDist = d;
      }

      const b = Math.max(1, Math.min(5, c.brightness));
      const idealDiameter = Math.min(zoomProfile.maxD, zoomProfile.base + b * zoomProfile.step);
      // Cap diameter cleanly relative to neighbor spacing so adjacent cities stay distinctly separated
      const densityCap =
        nearestDist < Infinity ? Math.max(22, Math.min(idealDiameter, nearestDist * 0.88)) : idealDiameter;
      const diameter = Math.round(densityCap);

      // Keep opacity restrained so map coastlines, city names, and adjacent halos stay crystal clear
      const densityFade = nearestDist < 42 ? 0.76 : nearestDist < 70 ? 0.88 : 1;
      const baseOpacity = (0.34 + b * 0.085) * zoomProfile.opScale * densityFade;
      const opacity = Number(Math.min(0.68, Math.max(0.14, baseOpacity)).toFixed(2));

      // Express higher brightness via warmer core radiance + delicate inner star-ring rather than bloated radius
      const gradient =
        b >= 4
          ? 'radial-gradient(circle, rgba(255,252,235,0.88) 0%, rgba(252,211,77,0.52) 24%, rgba(56,189,248,0.16) 54%, rgba(56,189,248,0) 76%)'
          : b >= 2
            ? 'radial-gradient(circle, rgba(254,243,199,0.78) 0%, rgba(251,191,36,0.36) 28%, rgba(56,189,248,0.1) 56%, rgba(56,189,248,0) 76%)'
            : 'radial-gradient(circle, rgba(253,230,138,0.68) 0%, rgba(245,158,11,0.22) 34%, rgba(245,158,11,0) 72%)';

      const ringHtml =
        b >= 3 && diameter >= 36 && zoom <= 11
          ? `<span class="city-glow-ring" style="width:${Math.round(diameter * 0.56)}px;height:${Math.round(diameter * 0.56)}px;"></span>`
          : '';

      const icon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `<div class="city-glow-orb" style="width:${diameter}px;height:${diameter}px;background:${gradient};opacity:${opacity};">${ringHtml}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker([curr.lat, curr.lng], {
        icon,
        pane: 'cityGlowPane',
        interactive: false,
        keyboard: false,
      }).addTo(layer);
    }
  }, [cityGlow, filter, zoom, activeCoordSys]);

  // 5. Render Individual Spot Markers with Smart Screen-Space Label Collision Avoidance
  useEffect(() => {
    const layer = markerLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    // Sort by visual priority so selected & rich visited cities win label placement when dense
    const prioritized = [...visibleMarkers].sort((a, b) => {
      if (a.id === selectedMarkerId) return -1;
      if (b.id === selectedMarkerId) return 1;
      if (a.status !== b.status) return a.status === 'visited' ? -1 : 1;
      return (b.memoryCount || 0) - (a.memoryCount || 0);
    });

    // Track occupied label rectangles in screen space to guarantee zero overlapping pills
    const placedBoxes: { left: number; right: number; top: number; bottom: number }[] = [];
    const labelVisibleIds = new Set<number>();
    const padX = zoom <= 5 ? 8 : 5;
    const padY = zoom <= 5 ? 6 : 4;

    for (const m of prioritized) {
      const [lat, lng] = toDisplayLatLng(m.lng, m.lat, activeCoordSys);
      const pt = map.latLngToContainerPoint([lat, lng]);
      const rawText = m.town || m.city.replace(/市|地区|自治州/g, '');
      const estW = Math.min(168, Math.max(54, rawText.length * 13 + 32));
      const estH = 26;
      const box = {
        left: pt.x - estW / 2 - padX,
        right: pt.x + estW / 2 + padX,
        top: pt.y - 16 - estH - padY,
        bottom: pt.y - 10 + padY,
      };

      const isSelected = m.id === selectedMarkerId;
      const collides = placedBoxes.some(
        (b) => !(box.right < b.left || box.left > b.right || box.bottom < b.top || box.top > b.bottom)
      );

      if (isSelected || !collides) {
        labelVisibleIds.add(m.id);
        placedBoxes.push(box);
      }
    }

    const distinctCreatorCount = new Set(visibleMarkers.map((m) => m.creatorId)).size;

    for (const m of visibleMarkers) {
      const [lat, lng] = toDisplayLatLng(m.lng, m.lat, activeCoordSys);
      const isSelected = m.id === selectedMarkerId;
      const isVisited = m.status === 'visited';
      const badge = resolveUserBadge(m.creator);
      const shortLabel = escapeHtml(m.town || m.city.replace(/市|地区|自治州/g, ''));
      const creatorTag =
        distinctCreatorCount > 1 || isSelected
          ? `<span class="star-marker-creator-name">${escapeHtml(m.creator.nickname.slice(0, 6))}</span>`
          : '';
      const privateLock =
        m.visibility && m.visibility !== 'public'
          ? '<span style="font-size:10px;opacity:0.85;margin-left:1px;" title="已设隐私权限">🔒</span>'
          : '';
      const showLabelAtRest = labelVisibleIds.has(m.id) || isSelected;

      // Hidden-at-rest labels smoothly reveal on pointer hover so zero information is lost
      const labelHtml = `<div class="star-marker-label ${isVisited ? 'visited' : 'wishlist'} ${
        isSelected ? 'selected' : ''
      } ${showLabelAtRest ? '' : 'hover-only'}" style="border-color:${
        isSelected ? 'rgba(255,255,255,0.88)' : hexToRgba(badge.markerColor, 0.52)
      };"><span class="star-marker-creator-dot" style="background:${
        badge.markerColor
      };box-shadow:0 0 6px ${hexToRgba(badge.markerColor, 0.9)};"></span><span>${shortLabel}</span>${creatorTag}${privateLock}</div>`;

      const medallionSize = isSelected ? 28 : isVisited ? 22 : 20;
      const iconPx = isSelected ? 15 : isVisited ? 12 : 11;
      const emblemSvg = buildMarkerIconSvgString(
        badge.markerIcon,
        isVisited ? '#ffffff' : badge.markerColor,
        iconPx
      );

      const coreHtml = isVisited
        ? `
          <div title="${escapeHtml(m.creator.nickname)} · ${escapeHtml(
            m.placeName
          )}（${escapeHtml(badge.iconLabel)}）" style="position:relative;width:${medallionSize}px;height:${medallionSize}px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:${isSelected ? -6 : -4}px;border-radius:9999px;background:${hexToRgba(
              badge.markerColor,
              isSelected ? 0.38 : 0.22
            )};${isSelected ? 'animation:pulseRing 2.2s infinite;' : ''}"></span>
            <span style="position:relative;width:${medallionSize}px;height:${medallionSize}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 30% 28%, ${
              badge.markerColor
            } 0%, ${hexToRgba(badge.markerColor, 0.78)} 68%, rgba(6,12,31,0.96) 100%);border:${
              isSelected ? '2px solid #ffffff' : '1.5px solid rgba(255,255,255,0.85)'
            };box-shadow:0 0 ${isSelected ? 16 : 11}px ${hexToRgba(
              badge.markerColor,
              0.92
            )},0 0 4px rgba(255,255,255,0.55);">${emblemSvg}</span>
          </div>`
        : `
          <div title="${escapeHtml(m.creator.nickname)} · 想去 ${escapeHtml(
            m.placeName
          )}（${escapeHtml(badge.iconLabel)}）" style="position:relative;width:${medallionSize}px;height:${medallionSize}px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:-4px;border-radius:9999px;border:1.5px dashed ${hexToRgba(
              badge.markerColor,
              0.85
            )};${isSelected ? 'animation:pulseRing 2.2s infinite;' : ''}"></span>
            <span style="position:relative;width:${medallionSize}px;height:${medallionSize}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:rgba(6,12,31,0.9);border:1.5px solid ${
              isSelected ? '#ffffff' : hexToRgba(badge.markerColor, 0.85)
            };box-shadow:0 0 10px ${hexToRgba(badge.markerColor, 0.7)};">${emblemSvg}</span>
          </div>`;

      const icon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `<div class="star-marker-wrap">${labelHtml}${coreHtml}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const lm = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : showLabelAtRest ? (isVisited ? 380 : 260) : isVisited ? 300 : 200,
      });

      lm.on('click', (evt) => {
        L.DomEvent.stopPropagation(evt);
        onSelectMarkerRef.current(m);
      });

      lm.addTo(layer);
    }
  }, [visibleMarkers, selectedMarkerId, zoom, activeCoordSys]);

  // 6. Render Current User GPS Position Marker
  useEffect(() => {
    const layer = userPosLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!userPos) return;

    const [lat, lng] = toDisplayLatLng(userPos.lng, userPos.lat, activeCoordSys);
    const icon = L.divIcon({
      className: 'leaflet-div-icon',
      html: `
        <div style="position:relative;transform:translate(-50%,-50%);width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:-10px;border-radius:9999px;background:rgba(56,189,248,0.28);animation:pulseRing 2.4s infinite;"></span>
          <span style="position:relative;width:12px;height:12px;border-radius:9999px;background:#38bdf8;border:2.5px solid #ffffff;box-shadow:0 0 12px rgba(56,189,248,0.95);"></span>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([lat, lng], { icon, interactive: false, zIndexOffset: 800 }).addTo(layer);
  }, [userPos, activeCoordSys]);

  // 7. Render Search Preview Pin (when user searches a town/village/street and flies to inspect it)
  useEffect(() => {
    const layer = previewLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!previewLocation) return;

    const [lat, lng] = toDisplayLatLng(
      previewLocation.lng,
      previewLocation.lat,
      activeCoordSys
    );
    const title = escapeHtml(previewLocation.town || previewLocation.placeName);
    const icon = L.divIcon({
      className: 'leaflet-div-icon',
      html: `
        <div class="star-marker-wrap" style="pointer-events:none;">
          <div style="position:absolute;bottom:calc(100% + 8px);white-space:nowrap;padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:600;background:rgba(14,165,233,0.92);color:#ffffff;border:1px solid rgba(224,242,254,0.85);box-shadow:0 4px 14px rgba(14,165,233,0.55);">
            📍 ${title}
          </div>
          <div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:-8px;border-radius:9999px;border:2px solid #38bdf8;animation:pulseRing 2s infinite;"></span>
            <span style="position:relative;width:12px;height:12px;border-radius:9999px;background:#ffffff;border:3px solid #0284c7;box-shadow:0 0 14px rgba(56,189,248,1);"></span>
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([lat, lng], { icon, interactive: false, zIndexOffset: 900 }).addTo(layer);
  }, [previewLocation, activeCoordSys]);

  // 8. Render P2 Star-Trail Journey Replay (glowing Bézier meteor arcs + comet head + camera choreography)
  useEffect(() => {
    const layer = replayLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    if (!replayState || !replayState.active || replayState.stops.length === 0) {
      lastReplayCameraKeyRef.current = '';
      return;
    }

    const { stops, currentIndex, segmentProgress, completed } = replayState;
    const coords = stops.map((s) => toDisplayLatLng(s.lng, s.lat, activeCoordSys));

    // Camera choreography: trigger smooth transitions only when stop index or finale state changes
    const camKey = completed ? `done-${stops.length}` : `stop-${currentIndex}-${stops.length}`;
    if (lastReplayCameraKeyRef.current !== camKey) {
      lastReplayCameraKeyRef.current = camKey;
      if (completed) {
        if (coords.length >= 2) {
          map.fitBounds(L.latLngBounds(coords), {
            paddingTopLeft: [48, 100],
            paddingBottomRight: [48, 220],
            maxZoom: 8,
            animate: true,
            duration: 1.0,
          });
        } else {
          map.flyTo(coords[0], 9, { duration: 0.9 });
        }
      } else if (currentIndex === 0) {
        map.flyTo(coords[0], stops.length === 1 ? 10 : 7, { duration: 0.8 });
      } else {
        const prev = coords[currentIndex - 1];
        const curr = coords[currentIndex];
        const distDeg = Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
        if (distDeg > 1.2) {
          map.fitBounds(L.latLngBounds([prev, curr]), {
            paddingTopLeft: [56, 110],
            paddingBottomRight: [56, 210],
            maxZoom: 8,
            animate: true,
            duration: 0.85,
          });
        } else {
          map.flyTo(curr, Math.min(11, Math.max(8, map.getZoom())), { duration: 0.85 });
        }
      }
    }

    // Draw completed star-trail arcs
    const completedSegCount = completed ? stops.length - 1 : Math.max(0, currentIndex - 1);
    for (let i = 0; i < completedSegCount; i++) {
      const arcPts = computeStarArcPoints(coords[i], coords[i + 1], 36);
      L.polyline(arcPts, {
        pane: 'replayPane',
        color: '#f59e0b',
        weight: 8,
        opacity: 0.24,
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
      L.polyline(arcPts, {
        pane: 'replayPane',
        color: '#fde68a',
        weight: 2.6,
        opacity: 0.92,
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
    }

    // Draw active in-flight meteor segment + blazing comet head
    if (!completed && currentIndex > 0) {
      const fullArc = computeStarArcPoints(coords[currentIndex - 1], coords[currentIndex], 40);
      const exactIdx = Math.max(0, Math.min(fullArc.length - 1, segmentProgress * (fullArc.length - 1)));
      const wholeIdx = Math.floor(exactIdx);
      const frac = exactIdx - wholeIdx;
      const headPt: [number, number] =
        wholeIdx < fullArc.length - 1
          ? [
              fullArc[wholeIdx][0] + (fullArc[wholeIdx + 1][0] - fullArc[wholeIdx][0]) * frac,
              fullArc[wholeIdx][1] + (fullArc[wholeIdx + 1][1] - fullArc[wholeIdx][1]) * frac,
            ]
          : fullArc[fullArc.length - 1];

      const activeSlice = [...fullArc.slice(0, wholeIdx + 1), headPt];
      if (activeSlice.length >= 2) {
        L.polyline(activeSlice, {
          pane: 'replayPane',
          color: '#38bdf8',
          weight: 9,
          opacity: 0.28,
          lineCap: 'round',
          interactive: false,
        }).addTo(layer);
        L.polyline(activeSlice, {
          pane: 'replayPane',
          color: '#fef08a',
          weight: 3,
          opacity: 0.98,
          lineCap: 'round',
          interactive: false,
        }).addTo(layer);
      }

      if (segmentProgress < 0.98) {
        const cometIcon = L.divIcon({
          className: 'leaflet-div-icon',
          html: '<div class="replay-comet-core"></div>',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker(headPt, {
          icon: cometIcon,
          pane: 'replayPane',
          interactive: false,
          zIndexOffset: 1200,
        }).addTo(layer);
      }
    }

    // Draw numbered lit station badges & nova burst on active stop
    const litLimit = completed ? stops.length - 1 : currentIndex;
    for (let i = 0; i <= litLimit; i++) {
      const isCurrentArrival = !completed && i === currentIndex && segmentProgress >= 0.85;
      if (i === currentIndex && !completed && segmentProgress < 0.85 && i > 0) continue;

      const badgeHtml = `
        <div style="position:relative;transform:translate(-50%,-50%);pointer-events:none;">
          ${isCurrentArrival ? '<div class="replay-nova-ring"></div>' : ''}
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:${
            isCurrentArrival ? 26 : 20
          }px;height:${
            isCurrentArrival ? 26 : 20
          }px;border-radius:9999px;background:linear-gradient(135deg,#fde047,#38bdf8);color:#060c1f;font-size:10px;font-weight:800;border:2px solid #ffffff;box-shadow:0 0 16px rgba(253,224,71,0.95);">
            ${i + 1}
          </div>
        </div>
      `;
      L.marker(coords[i], {
        icon: L.divIcon({
          className: 'leaflet-div-icon',
          html: badgeHtml,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        pane: 'replayPane',
        interactive: false,
        zIndexOffset: isCurrentArrival ? 1150 : 1050,
      }).addTo(layer);
    }
  }, [replayState, activeCoordSys]);

  // 9. Render Exclusive Constellation Mode (MST or Chronological Astronomical Star Lines + Title)
  useEffect(() => {
    const layer = constellationLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    if (!constellationConfig?.active) return;

    const visited = markers.filter((m) => m.status === 'visited');
    const source = visited.length >= 2 ? visited : markers;
    if (source.length === 0) return;

    const sorted = [...source].sort((a, b) =>
      (a.visitedAt || a.createdAt).localeCompare(b.visitedAt || b.createdAt)
    );
    const coords = sorted.map((m) => toDisplayLatLng(m.lng, m.lat, activeCoordSys));

    // Compute edges (Prim MST for geometric constellation shape OR chronological chain)
    const edges: [number, number][] = [];
    if (constellationConfig.linkStyle === 'mst' && coords.length >= 2) {
      const n = coords.length;
      const inTree = new Array(n).fill(false);
      inTree[0] = true;
      for (let step = 0; step < n - 1; step++) {
        let bestU = -1;
        let bestV = -1;
        let bestD = Infinity;
        for (let u = 0; u < n; u++) {
          if (!inTree[u]) continue;
          for (let v = 0; v < n; v++) {
            if (inTree[v]) continue;
            const d = Math.hypot(coords[u][0] - coords[v][0], coords[u][1] - coords[v][1]);
            if (d < bestD) {
              bestD = d;
              bestU = u;
              bestV = v;
            }
          }
        }
        if (bestU !== -1 && bestV !== -1) {
          inTree[bestV] = true;
          edges.push([bestU, bestV]);
        }
      }
    } else {
      for (let i = 0; i < coords.length - 1; i++) {
        edges.push([i, i + 1]);
      }
    }

    for (const [u, v] of edges) {
      L.polyline([coords[u], coords[v]], {
        pane: 'constellationPane',
        color: '#38bdf8',
        weight: 8,
        opacity: 0.22,
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
      L.polyline([coords[u], coords[v]], {
        pane: 'constellationPane',
        color: '#fef08a',
        weight: 2.2,
        dashArray: constellationConfig.linkStyle === 'mst' ? '6 4' : undefined,
        opacity: 0.92,
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
    }

    // Bright 4-point star sparkles on each constellation node
    for (const pt of coords) {
      const sparkIcon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `<div style="transform:translate(-50%,-50%);color:#fef9c3;font-size:18px;text-shadow:0 0 14px rgba(253,224,71,1),0 0 28px rgba(56,189,248,0.9);pointer-events:none;">✦</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker(pt, { icon: sparkIcon, pane: 'constellationPane', interactive: false }).addTo(layer);
    }

    // Center floating astronomical title over the constellation centroid
    const avgLat = coords.reduce((s, p) => s + p[0], 0) / coords.length;
    const avgLng = coords.reduce((s, p) => s + p[1], 0) / coords.length;
    const safeName = escapeHtml(constellationConfig.name || '星河漫游座');
    const titleIcon = L.divIcon({
      className: 'leaflet-div-icon',
      html: `
        <div style="transform:translate(-50%,-50%);white-space:nowrap;pointer-events:none;text-align:center;">
          <div style="font-size:18px;font-weight:900;letter-spacing:0.18em;color:#fef3c7;text-shadow:0 0 22px rgba(251,191,36,0.95),0 2px 8px rgba(2,6,23,0.95);">
            ✦ ${safeName} ✦
          </div>
          <div style="margin-top:2px;font-size:9px;letter-spacing:0.28em;color:rgba(186,230,253,0.85);text-transform:uppercase;">
            CONSTELLATION · ${coords.length} STARS
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([avgLat, avgLng], {
      icon: titleIcon,
      pane: 'constellationPane',
      interactive: false,
    }).addTo(layer);

    if (coords.length >= 2) {
      map.fitBounds(L.latLngBounds(coords), {
        paddingTopLeft: [54, 110],
        paddingBottomRight: [54, 120],
        maxZoom: 7,
        animate: true,
        duration: 0.9,
      });
    } else {
      map.flyTo(coords[0], 7, { duration: 0.8 });
    }
  }, [constellationConfig, markers, activeCoordSys]);

  // 10. Render Time Capsules (Sealed pulsing amethyst orbs / Unlocked golden letters)
  useEffect(() => {
    const layer = capsuleLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (constellationConfig?.active || replayState?.active) return;

    for (const c of capsules) {
      const [lat, lng] = toDisplayLatLng(c.lng, c.lat, activeCoordSys);
      const safeTitle = escapeHtml(c.title.slice(0, 10));
      const badge = c.unlocked ? '💌' : '⏳';
      const ringColor = c.unlocked ? 'rgba(251,191,36,0.45)' : 'rgba(192,132,252,0.48)';
      const bgGrad = c.unlocked
        ? 'linear-gradient(135deg,#f59e0b,#ec4899)'
        : 'linear-gradient(135deg,#a855f7,#6366f1)';
      const icon = L.divIcon({
        className: 'leaflet-div-icon',
        html: `
          <div class="star-marker-wrap" style="cursor:pointer;">
            <div style="position:absolute;bottom:calc(100% + 6px);white-space:nowrap;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;background:${
              c.unlocked ? 'rgba(245,158,11,0.92)' : 'rgba(126,34,206,0.9)'
            };color:#ffffff;border:1px solid rgba(255,255,255,0.45);box-shadow:0 4px 12px rgba(88,28,135,0.55);">
              ${badge} ${safeTitle}
            </div>
            <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
              <span style="position:absolute;inset:-7px;border-radius:9999px;background:${ringColor};animation:pulseRing 2.4s infinite;"></span>
              <span style="position:relative;display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:9999px;background:${bgGrad};border:2px solid #ffffff;font-size:10px;box-shadow:0 0 16px ${ringColor};">
                ${badge}
              </span>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const lm = L.marker([lat, lng], { icon, zIndexOffset: 650 });
      lm.on('click', (evt) => {
        L.DomEvent.stopPropagation(evt);
        onSelectCapsuleRef.current?.(c);
      });
      lm.addTo(layer);
    }
  }, [capsules, constellationConfig?.active, replayState?.active, activeCoordSys]);

  const zoomIn = () => mapRef.current?.zoomIn();
  const zoomOut = () => mapRef.current?.zoomOut();
  const resetView = () => {
    if (mapRegion === 'china') {
      mapRef.current?.flyTo(CHINA_CENTER, CHINA_ZOOM, { duration: 0.8 });
    } else {
      mapRef.current?.flyTo(WORLD_CENTER, WORLD_ZOOM, { duration: 0.8 });
    }
  };

  const handleLocateMe = () => {
    setLocating(true);
    const flyToPos = (lng: number, lat: number, msg: string) => {
      const outside = outOfChina(lng, lat);
      const effectiveCoordSys: 'gcj02' | 'wgs84' = outside ? 'wgs84' : activeCoordSys;
      if (outside && mapRegion === 'china') {
        onRequestRegionChange?.('world');
      }
      setUserPos({ lng, lat });
      const [dLat, dLng] = toDisplayLatLng(lng, lat, effectiveCoordSys);
      mapRef.current?.flyTo([dLat, dLng], 14, { duration: 1.0 });
      onLocateToast(msg);
    };

    if (!navigator.geolocation) {
      setLocating(false);
      flyToPos(120.1551, 30.2741, '当前浏览器不支持 GPS，已定位至默认位置（杭州西湖）');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lng = pos.coords.longitude;
        const lat = pos.coords.latitude;
        flyToPos(lng, lat, '已定位到你的真实位置 ✨');
      },
      () => {
        setLocating(false);
        flyToPos(120.1551, 30.2741, '未获取定位权限，已定位至默认位置（杭州西湖）');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div
      className={`relative isolate z-0 h-full w-full select-none overflow-hidden map-theme-${mapStyle} ${
        constellationConfig?.active ? 'constellation-deep-space' : ''
      } ${pickMode ? 'pick-mode-active' : ''}`}
    >
      {/* Real Leaflet Street/Village/Town Map Container (keep className static so React never wipes Leaflet's .leaflet-container classes) */}
      <div
        ref={mapContainerRef}
        className="starry-leaflet-container h-full w-full"
      />

      {/* Subtle theme-matched radial vignette in theme-adaptive map mode */}
      {mapStyle === 'starry' && (
        <div
          className="pointer-events-none absolute inset-0 z-[400]"
          style={{
            background: theme.vignette,
          }}
        />
      )}

      {/* Pick-Mode Banner */}
      {pickMode && (
        <div className="pointer-events-auto absolute left-1/2 top-[7.5rem] z-[450] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border border-amber-300/45 bg-cosmos-900/95 px-4 py-1.5 text-center text-xs font-medium text-amber-200 shadow-gold backdrop-blur-md sm:top-[7.1rem]">
          <span>✨ 点击世界地图任意城市、城镇、乡村或街道即可自动解析地址并标点（可滚轮放大至街道级）</span>
          <button
            type="button"
            onClick={() => setPickMode(false)}
            className="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-slate-200 transition hover:bg-white/20 hover:text-white"
          >
            取消
          </button>
        </div>
      )}

      {/* Floating Search Preview Action Banner */}
      {!hideControls && previewLocation && !pickMode && (
        <div className="glass-panel absolute left-1/2 top-[10.2rem] z-[450] flex w-[min(92vw,440px)] -translate-x-1/2 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 sm:top-[9.8rem] xl:top-[6.8rem]">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-white">
              📍 {previewLocation.placeName}
            </div>
            <div className="truncate text-[11px] text-slate-300">
              {previewLocation.address || `${previewLocation.province}${previewLocation.city}${previewLocation.town}`}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canEdit && onMarkPreviewLocation && (
              <button
                onClick={() => onMarkPreviewLocation(previewLocation)}
                className="flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-sky-500 px-3 py-1 text-[11px] font-semibold text-white shadow-gold hover:brightness-110"
              >
                <Sparkles className="h-3 w-3" />
                在此标记
              </button>
            )}
            {onClearPreviewLocation && (
              <button
                onClick={onClearPreviewLocation}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top-Right Filter Pill + Floating Tencent-Map-style Controls */}
      {!hideControls && (
      <div className="absolute right-3 top-[7.8rem] z-[450] flex flex-col items-end gap-2 sm:right-5 sm:top-[7.2rem] xl:top-20">
        <div className="glass-pill flex items-center gap-1 rounded-full p-1 text-xs">
          {(
            [
              { key: 'all', label: '全部' },
              { key: 'visited', label: '已到访' },
              { key: 'wishlist', label: '想去' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setFilter(item.key)}
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                filter === item.key
                  ? item.key === 'visited'
                    ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/50'
                    : item.key === 'wishlist'
                      ? 'bg-sky-400/25 text-sky-200 ring-1 ring-sky-300/50'
                      : 'bg-indigo-500/35 text-white ring-1 ring-sky-300/40'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative flex items-start gap-2">
          {/* Style Theme Switcher Popover (portaled above all floating map controls with click-away dismiss) */}
          {themeMenuOpen &&
            createPortal(
              <div
                className="fixed inset-0 z-[58]"
                onClick={() => setThemeMenuOpen(false)}
              >
                <div
                  className="fixed right-[4.15rem] top-[10.8rem] sm:right-[4.65rem] sm:top-[10.2rem] xl:top-[7.8rem]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ThemeSwitcher
                    variant="popover"
                    onSelect={(opt) => {
                      setMapStyle('starry');
                      onLocateToast(getThemeToastMessage(opt.key));
                    }}
                    onClose={() => setThemeMenuOpen(false)}
                  />
                </div>
              </div>,
              document.body
            )}

          {/* Layer Switcher Popover */}
          {layerMenuOpen && (
            <div className="glass-panel w-44 rounded-2xl p-1.5 text-xs">
              {styleOptions.map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setMapStyle(st.id);
                    setLayerMenuOpen(false);
                  }}
                  className={`flex w-full flex-col rounded-xl px-2.5 py-1.5 text-left transition ${
                    mapStyle === st.id
                      ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/45'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="font-medium">{st.label}</span>
                  <span className="text-[10px] text-slate-400">{st.desc}</span>
                </button>
              ))}
            </div>
          )}

          {/* Vertical Control Pill */}
          <div className="glass-pill flex flex-col overflow-hidden rounded-2xl">
            {canEdit && (
              <button
                onClick={() => {
                  setLayerMenuOpen(false);
                  setThemeMenuOpen(false);
                  setPickMode((v) => !v);
                }}
                title="点击地图选点（自动解析乡镇/村落/街道）"
                className={`flex h-11 w-11 items-center justify-center border-b border-sky-300/15 transition ${
                  pickMode ? 'bg-amber-400/30 text-amber-200' : 'text-sky-200 hover:bg-sky-400/15'
                }`}
              >
                <MapPinPlus className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setLayerMenuOpen(false);
                setThemeMenuOpen((v) => !v);
              }}
              aria-label="切换应用与地图主题风格"
              title={`切换风格（当前：${theme.label}）`}
              className={`flex h-11 w-11 items-center justify-center border-b border-sky-300/15 transition ${
                themeMenuOpen ? 'bg-sky-400/30 text-white' : 'text-amber-300 hover:bg-sky-400/15'
              }`}
            >
              <Palette className="h-5 w-5" />
            </button>
            <button
              onClick={() => {
                setThemeMenuOpen(false);
                setLayerMenuOpen((v) => !v);
              }}
              title="切换地图图层（跟随主题/标准/卫星）"
              className={`flex h-11 w-11 items-center justify-center border-b border-sky-300/15 transition ${
                layerMenuOpen ? 'bg-sky-400/30 text-white' : 'text-sky-200 hover:bg-sky-400/15'
              }`}
            >
              <Layers className="h-5 w-5" />
            </button>
            <button
              onClick={handleLocateMe}
              title="定位我的真实位置"
              className="flex h-11 w-11 items-center justify-center border-b border-sky-300/15 text-sky-200 transition hover:bg-sky-400/15"
            >
              <Crosshair className={`h-5 w-5 ${locating ? 'animate-spin text-amber-300' : ''}`} />
            </button>
            <button
              onClick={zoomIn}
              title="放大（可放大至村落街道）"
              className="flex h-11 w-11 items-center justify-center border-b border-sky-300/15 text-slate-200 transition hover:bg-sky-400/15"
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              onClick={zoomOut}
              title="缩小"
              className="flex h-11 w-11 items-center justify-center border-b border-sky-300/15 text-slate-200 transition hover:bg-sky-400/15"
            >
              <Minus className="h-5 w-5" />
            </button>
            <button
              onClick={resetView}
              title={mapRegion === 'china' ? '重置全国视角' : '重置全球视角'}
              className="flex h-11 w-11 items-center justify-center text-slate-200 transition hover:bg-sky-400/15"
            >
              <Compass className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Bottom-Left Zoom Level + Legend Pill */}
      {!hideControls && (
      <div className="pointer-events-none absolute bottom-[9.4rem] left-3 z-[420] hidden items-center gap-3 rounded-full bg-cosmos-950/80 px-3.5 py-1.5 text-xs text-slate-300 ring-1 ring-sky-400/20 backdrop-blur-md sm:flex">
        <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-medium text-sky-200">
          Z{zoom} · {getZoomScaleLabel(zoom, mapRegion)}
        </span>
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          已到访（每人专属星标）
        </span>
        <span className="flex items-center gap-1.5">
          <Star className="h-3.5 w-3.5 text-sky-400" />
          想去（虚线星环）
        </span>
      </div>
      )}
    </div>
  );
}
