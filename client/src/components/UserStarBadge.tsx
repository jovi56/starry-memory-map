import React from 'react';
import { buildMarkerIconSvgString, hexToRgba, resolveUserBadge } from '../utils/userBadge';

interface UserStarBadgeProps {
  user?: {
    id?: number;
    uid?: string;
    markerIcon?: string;
    markerColor?: string;
  } | null;
  markerIcon?: string;
  markerColor?: string;
  variant?: 'visited' | 'wishlist';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  title?: string;
}

const SIZE_MAP = {
  xs: { box: 18, svg: 10 },
  sm: { box: 22, svg: 12 },
  md: { box: 28, svg: 15 },
  lg: { box: 36, svg: 20 },
};

export function UserStarBadge({
  user,
  markerIcon,
  markerColor,
  variant = 'visited',
  size = 'sm',
  className = '',
  title,
}: UserStarBadgeProps) {
  const badge = resolveUserBadge({
    id: user?.id,
    uid: user?.uid,
    markerIcon: markerIcon ?? user?.markerIcon,
    markerColor: markerColor ?? user?.markerColor,
  });
  const dim = SIZE_MAP[size];
  const isVisited = variant === 'visited';
  const svgHtml = buildMarkerIconSvgString(
    badge.markerIcon,
    isVisited ? '#ffffff' : badge.markerColor,
    dim.svg
  );

  return (
    <span
      title={title || `专属星标：${badge.iconLabel}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{
        width: dim.box,
        height: dim.box,
        background: isVisited
          ? `radial-gradient(circle at 32% 30%, ${badge.markerColor} 0%, ${hexToRgba(badge.markerColor, 0.72)} 68%, rgba(6, 12, 31, 0.95) 100%)`
          : 'rgba(6, 12, 31, 0.88)',
        border: isVisited
          ? `1.5px solid ${hexToRgba('#ffffff', 0.82)}`
          : `1.5px dashed ${badge.markerColor}`,
        boxShadow: isVisited
          ? `0 0 10px ${hexToRgba(badge.markerColor, 0.78)}, 0 0 3px rgba(255,255,255,0.45)`
          : `0 0 8px ${hexToRgba(badge.markerColor, 0.55)}`,
      }}
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}
