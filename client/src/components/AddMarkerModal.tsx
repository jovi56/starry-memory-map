import React, { useState } from 'react';
import { MapPin, Sparkles, Star, X } from 'lucide-react';
import { api } from '../api/client';
import type { Marker, MarkerStatus } from '../types';

export interface PendingLocation {
  province: string;
  city: string;
  district?: string;
  town: string;
  address?: string;
  landmark: string;
  lng: number;
  lat: number;
  suggestedTowns?: { name: string; lng: number; lat: number }[];
}

interface AddMarkerModalProps {
  worldId: number;
  worldName: string;
  location: PendingLocation;
  onClose: () => void;
  onCreated: (marker: Marker) => void;
  onToast: (msg: string) => void;
}

export function AddMarkerModal({
  worldId,
  worldName,
  location,
  onClose,
  onCreated,
  onToast,
}: AddMarkerModalProps) {
  const [status, setStatus] = useState<MarkerStatus>('visited');
  const [town, setTown] = useState(location.town || '');
  const [lng, setLng] = useState(location.lng);
  const [lat, setLat] = useState(location.lat);
  const [visitedAt, setVisitedAt] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectivePlaceName = town.trim()
    ? `${location.city}·${town.trim()}`
    : `${location.city}·${location.landmark || '市级地标'}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { marker } = await api.createMarker(worldId, {
        province: location.province,
        city: location.city,
        town: town.trim(),
        placeName: effectivePlaceName,
        lng,
        lat,
        status,
        visitedAt: status === 'visited' ? visitedAt : '',
        note: note.trim(),
      });
      onToast(
        status === 'visited'
          ? `已在「${worldName}」点亮 ${effectivePlaceName} ✨`
          : `已将 ${effectivePlaceName} 加入「想去」星标`
      );
      onCreated(marker);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '标记失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="glass-panel w-full max-w-md rounded-t-3xl p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-amber-300" />
            <div>
              <h3 className="text-base font-semibold text-white">添加地图标记</h3>
              <p className="text-[11px] text-slate-400">
                当前世界：{worldName} · {location.province} {location.city}
                {location.district ? ` ${location.district}` : ''}
              </p>
              {location.address && (
                <p className="mt-0.5 max-w-[280px] truncate text-[10px] text-sky-300/85">
                  解析地址：{location.address}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Status Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStatus('visited')}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-sm font-medium transition ${
                status === 'visited'
                  ? 'border-amber-300/60 bg-amber-400/20 text-amber-100 shadow-gold'
                  : 'border-sky-400/15 bg-cosmos-950/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              已到访（点亮微光）
            </button>
            <button
              type="button"
              onClick={() => setStatus('wishlist')}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-sm font-medium transition ${
                status === 'wishlist'
                  ? 'border-sky-300/60 bg-sky-400/20 text-sky-100 shadow-star'
                  : 'border-sky-400/15 bg-cosmos-950/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Star className="h-4 w-4 text-sky-300" />
              想去（旅行规划）
            </button>
          </div>

          {/* Town / District input (optional -> defaults to city landmark) */}
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              具体镇/乡/村/街区（留空则自动点亮城市地标：{location.landmark || location.city}）
            </label>
            <input
              type="text"
              value={town}
              onChange={(e) => setTown(e.target.value)}
              placeholder={`例如：龙井村 / 涩谷 / 蒙马特，留空点亮「${location.landmark || location.city}」`}
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60"
            />
            {location.suggestedTowns && location.suggestedTowns.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {location.suggestedTowns.map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => {
                      setTown(t.name);
                      setLng(t.lng);
                      setLat(t.lat);
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] transition ${
                      town === t.name
                        ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/50'
                        : 'bg-cosmos-800/80 text-slate-300 hover:bg-sky-500/20'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {status === 'visited' && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">到访日期</label>
              <input
                type="date"
                value={visitedAt}
                onChange={(e) => setVisitedAt(e.target.value)}
                className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white outline-none focus:border-sky-400/60"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              {status === 'visited' ? '一句话足迹寄语' : '出行邀约/愿望备忘'}
            </label>
            <textarea
              rows={2}
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                status === 'visited'
                  ? '记下此刻的微风、同行的人或难忘瞬间...'
                  : '计划什么时候和谁一起出发？'
              }
              className="w-full rounded-xl border border-sky-400/20 bg-cosmos-950/80 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/60"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50 ${
              status === 'visited'
                ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-indigo-500 shadow-gold'
                : 'bg-gradient-to-r from-sky-500 to-indigo-500 shadow-star'
            }`}
          >
            {submitting
              ? '正在写入星图...'
              : status === 'visited'
                ? `点亮 ${effectivePlaceName}`
                : `收藏 ${effectivePlaceName}`}
          </button>
        </form>
      </div>
    </div>
  );
}
