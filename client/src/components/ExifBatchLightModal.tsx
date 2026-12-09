import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  Play,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { LocationCandidate, PrivacyLevel, World } from '../types';
import {
  compressImageFile,
  generateDemoExifTravelPhotos,
  haversineKmClient,
  parseExifFromFile,
} from '../utils/exifParser';

interface ExifBatchLightModalProps {
  world: World;
  onClose: () => void;
  onImported: () => Promise<void>;
  onStartReplay: () => void;
  onOpenPoster: () => void;
  onToast: (msg: string) => void;
}

interface ScannedPhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  lng: number | null;
  lat: number | null;
  takenDate: string;
  cameraModel: string;
  hasGps: boolean;
  province: string;
  city: string;
  town: string;
  placeName: string;
}

interface EditableSpotGroup {
  id: string;
  selected: boolean;
  photos: ScannedPhotoItem[];
  lng: number;
  lat: number;
  province: string;
  city: string;
  town: string;
  placeName: string;
  visitedAt: string;
  note: string;
}

type WizardStep = 'select' | 'scanning' | 'preview' | 'importing' | 'done';

function buildGroupsFromPhotos(
  photos: ScannedPhotoItem[],
  clusterNearby: boolean
): EditableSpotGroup[] {
  const withGps = photos
    .filter((p) => p.hasGps && p.lng !== null && p.lat !== null)
    .sort((a, b) => (a.takenDate || '9999').localeCompare(b.takenDate || '9999'));

  const groups: EditableSpotGroup[] = [];

  for (const photo of withGps) {
    let targetGroup: EditableSpotGroup | undefined;
    if (clusterNearby) {
      targetGroup = groups.find(
        (g) => haversineKmClient(g.lng, g.lat, photo.lng!, photo.lat!) <= 1.5
      );
    }

    if (targetGroup) {
      targetGroup.photos.push(photo);
      if (photo.takenDate && (!targetGroup.visitedAt || photo.takenDate < targetGroup.visitedAt)) {
        targetGroup.visitedAt = photo.takenDate;
      }
    } else {
      groups.push({
        id: `grp-${photo.id}`,
        selected: true,
        photos: [photo],
        lng: photo.lng!,
        lat: photo.lat!,
        province: photo.province || '世界',
        city: photo.city || '旅途足迹',
        town: photo.town || '',
        placeName: photo.placeName || photo.city || '星空足迹',
        visitedAt: photo.takenDate || new Date().toISOString().slice(0, 10),
        note: `相册点亮了 ${photo.placeName || photo.city} 的独家回忆 ✨`,
      });
    }
  }

  return groups;
}

export function ExifBatchLightModal({
  world,
  onClose,
  onImported,
  onStartReplay,
  onOpenPoster,
  onToast,
}: ExifBatchLightModalProps) {
  const [step, setStep] = useState<WizardStep>('select');
  const [scanStatus, setScanStatus] = useState('');
  const [allPhotos, setAllPhotos] = useState<ScannedPhotoItem[]>([]);
  const [clusterNearby, setClusterNearby] = useState(true);
  const [groups, setGroups] = useState<EditableSpotGroup[]>([]);
  const [visibility, setVisibility] = useState<PrivacyLevel>('public');

  // Manual location search for no-GPS photos
  const [assigningPhotoId, setAssigningPhotoId] = useState<string | null>(null);
  const [manualQuery, setManualQuery] = useState('');
  const [manualSearching, setManualSearching] = useState(false);
  const [manualCandidates, setManualCandidates] = useState<LocationCandidate[]>([]);

  // Import progress & summary
  const [importProgress, setImportProgress] = useState('');
  const [resultSummary, setResultSummary] = useState<{
    createdCount: number;
    litCitiesAdded: string[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const urlsToRevokeRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      for (const u of urlsToRevokeRef.current) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const noGpsPhotos = useMemo(() => allPhotos.filter((p) => !p.hasGps), [allPhotos]);
  const selectedGroups = useMemo(() => groups.filter((g) => g.selected), [groups]);

  const processSelectedFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/')).slice(0, 24);
    if (valid.length === 0) {
      onToast('请选择 JPG/PNG/WebP 格式的旅行照片');
      return;
    }

    setStep('scanning');
    setScanStatus(`正在本地解析 ${valid.length} 张照片的 EXIF GPS 与拍摄时间...`);

    const parsedList: ScannedPhotoItem[] = [];
    for (let i = 0; i < valid.length; i++) {
      const f = valid[i];
      const previewUrl = URL.createObjectURL(f);
      urlsToRevokeRef.current.push(previewUrl);
      const exif = await parseExifFromFile(f);
      parsedList.push({
        id: `ph-${Date.now()}-${i}`,
        file: f,
        previewUrl,
        lng: exif.lng,
        lat: exif.lat,
        takenDate: exif.takenDate,
        cameraModel: exif.cameraModel,
        hasGps: exif.hasGps,
        province: '',
        city: '',
        town: '',
        placeName: '',
      });
    }

    const gpsItems = parsedList.filter((p) => p.hasGps && p.lng !== null && p.lat !== null);
    if (gpsItems.length > 0) {
      setScanStatus(`识别到 ${gpsItems.length} 张带定位照片，正在反查真实省市区与乡镇街道...`);
      try {
        const res = await api.reverseGeocodeBatch(
          gpsItems.map((p) => ({ id: p.id, lng: p.lng!, lat: p.lat! }))
        );
        const byId = new Map(res.results.map((r) => [String(r.id), r]));
        for (const p of parsedList) {
          const matched = byId.get(p.id);
          if (matched && !matched.error) {
            p.province = matched.province || '世界';
            p.city = matched.city || '旅途足迹';
            p.town = matched.town || '';
            p.placeName = matched.placeName || p.city;
          }
        }
      } catch {
        for (const p of gpsItems) {
          p.province = '世界';
          p.city = '旅途足迹';
          p.placeName = '星空足迹';
        }
      }
    }

    setAllPhotos(parsedList);
    setGroups(buildGroupsFromPhotos(parsedList, clusterNearby));
    setStep('preview');
  };

  const handleLoadDemoPack = async () => {
    setStep('scanning');
    setScanStatus('正在生成 6 张内置真实 GPS EXIF 的中国旅行样片...');
    try {
      const demoFiles = await generateDemoExifTravelPhotos();
      await processSelectedFiles(demoFiles);
    } catch {
      setStep('select');
      onToast('生成样片失败，请重试');
    }
  };

  const handleToggleCluster = (next: boolean) => {
    setClusterNearby(next);
    setGroups(buildGroupsFromPhotos(allPhotos, next));
  };

  const handleManualSearch = async () => {
    if (!manualQuery.trim()) return;
    setManualSearching(true);
    try {
      const res = await api.searchLocations(manualQuery.trim());
      setManualCandidates(res.locations.slice(0, 6));
    } catch {
      setManualCandidates([]);
    } finally {
      setManualSearching(false);
    }
  };

  const handleAssignLocationToPhoto = (photoId: string, loc: LocationCandidate) => {
    const updated = allPhotos.map((p) =>
      p.id === photoId
        ? {
            ...p,
            lng: loc.lng,
            lat: loc.lat,
            hasGps: true,
            province: loc.province,
            city: loc.city,
            town: loc.town,
            placeName: loc.placeName,
          }
        : p
    );
    setAllPhotos(updated);
    setGroups(buildGroupsFromPhotos(updated, clusterNearby));
    setAssigningPhotoId(null);
    setManualQuery('');
    setManualCandidates([]);
    onToast(`✨ 已补全坐标：${loc.placeName}`);
  };

  const handleExecuteImport = async () => {
    if (selectedGroups.length === 0) {
      onToast('请至少勾选 1 个地点');
      return;
    }

    setStep('importing');
    try {
      // 1. Compress & upload images in batches of 6 so mobile uploads never stall
      const uploadedByPhotoId = new Map<string, string>();
      const photosToUpload = selectedGroups.flatMap((g) => g.photos.slice(0, 4));
      const chunkSize = 6;

      for (let i = 0; i < photosToUpload.length; i += chunkSize) {
        const chunk = photosToUpload.slice(i, i + chunkSize);
        setImportProgress(
          `正在压缩并上传回忆照片 (${Math.min(i + chunk.length, photosToUpload.length)}/${photosToUpload.length})...`
        );
        const compressed = await Promise.all(chunk.map((p) => compressImageFile(p.file)));
        const uploadRes = await api.uploadImages(compressed);
        chunk.forEach((p, idx) => {
          if (uploadRes.urls[idx]) {
            uploadedByPhotoId.set(p.id, uploadRes.urls[idx]);
          }
        });
      }

      // 2. Batch create markers + photo memories on the server
      setImportProgress(`正在点亮 ${selectedGroups.length} 颗星空坐标并写入回忆...`);
      const payload = selectedGroups.map((g) => ({
        province: g.province,
        city: g.city,
        town: g.town,
        placeName: g.placeName.trim() || g.city,
        lng: g.lng,
        lat: g.lat,
        visitedAt: g.visitedAt,
        note: g.note.trim() || `相册点亮了 ${g.placeName}`,
        images: g.photos
          .map((p) => uploadedByPhotoId.get(p.id))
          .filter((u): u is string => Boolean(u)),
        tags: ['相册一键点亮'],
        visibility,
      }));

      const batchRes = await api.batchCreateMarkers(world.id, payload);
      await onImported();
      setResultSummary({
        createdCount: batchRes.createdCount,
        litCitiesAdded: batchRes.litCitiesAdded,
      });
      setStep('done');
      onToast(`✨ 成功点亮 ${batchRes.createdCount} 处星标！`);
    } catch (err) {
      setStep('preview');
      onToast(err instanceof Error ? err.message : '批量点亮失败，请重试');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cosmos-950/85 p-3 backdrop-blur-md sm:p-4">
      <div className="glass-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-amber-300/30 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-sky-300/15 bg-cosmos-950/75 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-sky-500 text-cosmos-950 shadow-gold">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">相册 EXIF 一键批量点亮地图</div>
              <div className="text-[11px] text-sky-200/75">
                导入到《{world.name}》· 本地提取照片拍摄地与时间，10 秒连成星轨
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1: File Selector / Dropzone */}
        {step === 'select' && (
          <div className="flex-1 overflow-y-auto p-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = Array.from(e.dataTransfer.files || []);
                if (dropped.length > 0) processSelectedFiles(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="group cursor-pointer rounded-3xl border-2 border-dashed border-sky-300/35 bg-gradient-to-b from-indigo-950/60 to-cosmos-950/80 p-8 text-center transition hover:border-amber-300/70 hover:bg-indigo-950/80"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  if (picked.length > 0) processSelectedFiles(picked);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-400/15 text-sky-300 ring-1 ring-sky-300/30 transition group-hover:scale-105 group-hover:text-amber-300">
                <ImagePlus className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-white">
                点击选择或拖入 1~24 张旅行原图
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                自动读取手机原图 EXIF 中的 <span className="text-amber-200">GPS 坐标与拍摄日期</span>，
                <br />
                自动按时间排序并合并同一景点的多张照片，无需手动搜地名！
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-sky-100">
                <Upload className="h-3.5 w-3.5" />
                从相册/本地选择照片
              </div>
            </div>

            {/* Instant Demo Pack CTA */}
            <div className="mt-4 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                    <Wand2 className="h-3.5 w-3.5" />
                    手头没有带定位的原图？（微信传图通常会抹除 GPS）
                  </div>
                  <p className="mt-1 text-[11px] text-amber-100/80">
                    一键加载 6 张内置真实 EXIF 坐标的中国旅行样片（桂林/青岛/西安/敦煌/苏州/三亚），马上体验自动识别与连环点亮！
                  </p>
                </div>
                <button
                  onClick={handleLoadDemoPack}
                  className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-cosmos-950 shadow-gold hover:brightness-110"
                >
                  ✨ 试玩 6 张旅行样片
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-semibold text-sky-200">🔒 本地隐私解析</div>
                <div className="mt-0.5 text-[10px]">勾选确认后才上传图片</div>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-semibold text-amber-200">🧭 精准乡镇街道</div>
                <div className="mt-0.5 text-[10px]">自动匹配全球真实地名</div>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-semibold text-indigo-200">✨ 无缝星轨回放</div>
                <div className="mt-0.5 text-[10px]">导入后立刻播放旅途星轨</div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2 / Step 4: Scanning or Importing Progress */}
        {(step === 'scanning' || step === 'importing') && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-10 text-center">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/15 ring-1 ring-amber-300/40">
              <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
            </div>
            <div className="text-sm font-bold text-white">
              {step === 'scanning' ? '正在扫描相册星空坐标...' : '正在点亮你的世界星图...'}
            </div>
            <div className="max-w-sm text-xs text-sky-200/80">
              {step === 'scanning' ? scanStatus : importProgress}
            </div>
          </div>
        )}

        {/* Step 3: Preview & Edit Parsed Spots */}
        {step === 'preview' && (
          <>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sky-300/15 bg-cosmos-900/60 px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sky-400/15 px-2.5 py-0.5 font-medium text-sky-200">
                  共 {allPhotos.length} 张照片
                </span>
                <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 font-semibold text-amber-200">
                  识别 {groups.length} 处足迹
                </span>
                {noGpsPhotos.length > 0 && (
                  <span className="rounded-full bg-rose-400/15 px-2.5 py-0.5 text-rose-200">
                    {noGpsPhotos.length} 张无 GPS（可手动补坐标）
                  </span>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={clusterNearby}
                  onChange={(e) => handleToggleCluster(e.target.checked)}
                  className="accent-amber-400"
                />
                自动合并 1.5km 内同地点照片
              </label>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {groups.length === 0 && (
                <div className="rounded-2xl bg-amber-500/10 p-4 text-center text-xs text-amber-200 ring-1 ring-amber-300/25">
                  这批照片均未检测到 EXIF GPS 定位信息（微信/QQ传输后的图片会被自动清除 GPS）。
                  你可以在下方点击「手动补坐标」搜地名补全，或试试「6 张旅行样片」！
                </div>
              )}

              {/* Recognized GPS Spot Groups */}
              {groups.map((grp, idx) => (
                <div
                  key={grp.id}
                  className={`rounded-2xl border p-3 transition ${
                    grp.selected
                      ? 'border-amber-300/35 bg-cosmos-900/80'
                      : 'border-white/10 bg-cosmos-950/50 opacity-55'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() =>
                        setGroups((prev) =>
                          prev.map((g) =>
                            g.id === grp.id ? { ...g, selected: !g.selected } : g
                          )
                        )
                      }
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        grp.selected
                          ? 'border-amber-300 bg-amber-400 text-cosmos-950'
                          : 'border-slate-500 bg-transparent text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    {/* Photo Thumbnails */}
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-sky-300/25">
                      <img
                        src={grp.photos[0].previewUrl}
                        alt={grp.placeName}
                        className="h-full w-full object-cover"
                      />
                      {grp.photos.length > 1 && (
                        <span className="absolute bottom-1 right-1 rounded-full bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {grp.photos.length}张
                        </span>
                      )}
                    </div>

                    {/* Editable Fields */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-sky-200/80">
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-bold text-amber-200">
                          #{idx + 1}
                        </span>
                        <span>
                          {grp.province} · {grp.city}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ({grp.lng.toFixed(3)}°E, {grp.lat.toFixed(3)}°N)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-5">
                        <input
                          value={grp.placeName}
                          onChange={(e) =>
                            setGroups((prev) =>
                              prev.map((g) =>
                                g.id === grp.id ? { ...g, placeName: e.target.value } : g
                              )
                            )
                          }
                          placeholder="地点名称"
                          className="rounded-lg bg-cosmos-950/90 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-sky-300/20 focus:outline-none focus:ring-amber-300 sm:col-span-3"
                        />
                        <input
                          type="date"
                          value={grp.visitedAt}
                          onChange={(e) =>
                            setGroups((prev) =>
                              prev.map((g) =>
                                g.id === grp.id ? { ...g, visitedAt: e.target.value } : g
                              )
                            )
                          }
                          className="rounded-lg bg-cosmos-950/90 px-2 py-1.5 text-xs text-sky-100 ring-1 ring-sky-300/20 focus:outline-none focus:ring-amber-300 sm:col-span-2"
                        />
                      </div>

                      <input
                        value={grp.note}
                        onChange={(e) =>
                          setGroups((prev) =>
                            prev.map((g) => (g.id === grp.id ? { ...g, note: e.target.value } : g))
                          )
                        }
                        placeholder="写一句这一站的旅行回忆..."
                        className="w-full rounded-lg bg-cosmos-950/75 px-2.5 py-1 text-[11px] text-slate-200 placeholder-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-sky-300/50"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* Photos Without EXIF GPS (Manual Location Patching) */}
              {noGpsPhotos.length > 0 && (
                <div className="rounded-2xl border border-rose-300/20 bg-rose-950/20 p-3.5">
                  <div className="mb-2 text-xs font-semibold text-rose-200">
                    以下 {noGpsPhotos.length} 张照片不含 GPS 定位（可搜地名手动补全，或直接忽略）
                  </div>
                  <div className="space-y-2">
                    {noGpsPhotos.map((p) => (
                      <div key={p.id} className="rounded-xl bg-cosmos-950/75 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <img
                              src={p.previewUrl}
                              alt={p.file.name}
                              className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs text-slate-200">{p.file.name}</div>
                              <div className="text-[10px] text-slate-400">
                                拍摄日期：{p.takenDate || '未知'}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              onClick={() => {
                                setAssigningPhotoId(assigningPhotoId === p.id ? null : p.id);
                                setManualQuery('');
                                setManualCandidates([]);
                              }}
                              className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 ring-1 ring-sky-300/30 hover:bg-sky-500/30"
                            >
                              <MapPin className="mr-1 inline h-3 w-3" />
                              手动补坐标
                            </button>
                            <button
                              onClick={() =>
                                setAllPhotos((prev) => prev.filter((item) => item.id !== p.id))
                              }
                              className="rounded-lg bg-white/5 p-1 text-slate-400 hover:text-rose-300"
                              title="移除"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {assigningPhotoId === p.id && (
                          <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2">
                            <div className="flex gap-1.5">
                              <input
                                value={manualQuery}
                                onChange={(e) => setManualQuery(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleManualSearch();
                                }}
                                placeholder="搜索具体城镇/景点/街道（如 阳朔、西湖、鼓浪屿）"
                                className="flex-1 rounded-lg bg-cosmos-900 px-2.5 py-1.5 text-xs text-white ring-1 ring-sky-300/25 focus:outline-none focus:ring-amber-300"
                              />
                              <button
                                onClick={handleManualSearch}
                                disabled={manualSearching}
                                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400"
                              >
                                {manualSearching ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Search className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            {manualCandidates.length > 0 && (
                              <div className="space-y-1">
                                {manualCandidates.map((c, ci) => (
                                  <button
                                    key={`${c.placeName}-${ci}`}
                                    onClick={() => handleAssignLocationToPhoto(p.id, c)}
                                    className="flex w-full items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-amber-400/15 hover:text-amber-100"
                                  >
                                    <span className="truncate font-medium">{c.placeName}</span>
                                    <span className="ml-2 shrink-0 text-[10px] text-slate-400">
                                      {c.province}·{c.city}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-sky-300/15 bg-cosmos-950/85 px-4 py-3">
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span>回忆可见性：</span>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as PrivacyLevel)}
                  className="rounded-lg bg-cosmos-900 px-2 py-1 text-xs text-sky-100 ring-1 ring-sky-300/25 focus:outline-none"
                >
                  <option value="public">所有人可见</option>
                  <option value="friends">仅好友可见</option>
                  <option value="private">仅自己可见</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setStep('select')}
                  className="rounded-xl bg-white/10 px-3 py-2 text-xs text-slate-200 hover:bg-white/15"
                >
                  重选照片
                </button>
                <button
                  disabled={selectedGroups.length === 0}
                  onClick={handleExecuteImport}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-500 px-5 py-2 text-xs font-bold text-white shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  一键点亮这 {selectedGroups.length} 颗星
                </button>
              </div>
            </div>
          </>
        )}

        {/* Step 5: Celebration + Instant Star-Trail Replay & Poster CTA */}
        {step === 'done' && resultSummary && (
          <div className="flex-1 overflow-y-auto p-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300 ring-2 ring-emerald-300/45 shadow-star">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="mt-4 text-xl font-bold text-white">
              ✨ 成功点亮 {resultSummary.createdCount} 处星空足迹！
            </h3>
            <p className="mt-1.5 text-xs text-sky-200/85">
              照片已按拍摄时间写入回忆墙，城市星云亮度已实时升级
            </p>

            {resultSummary.litCitiesAdded.length > 0 && (
              <div className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-1.5">
                {resultSummary.litCitiesAdded.map((city) => (
                  <span
                    key={city}
                    className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/35"
                  >
                    ✦ {city}
                  </span>
                ))}
              </div>
            )}

            <div className="mx-auto mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row">
              <button
                onClick={() => {
                  onClose();
                  onStartReplay();
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-500 py-3 text-sm font-bold text-white shadow-gold hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-white" />
                立刻播放足迹星轨回放
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenPoster();
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-sky-500/20 py-3 text-sm font-semibold text-sky-100 ring-1 ring-sky-300/35 hover:bg-sky-500/30"
              >
                <Share2 className="h-4 w-4" />
                生成炫耀海报
              </button>
            </div>

            <button
              onClick={onClose}
              className="mt-4 text-xs text-slate-400 hover:text-sky-200"
            >
              返回星图继续探索
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
