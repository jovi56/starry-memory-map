import type {
  CityGlow,
  CustomWorldPrivacy,
  DmConversation,
  FriendItem,
  FriendProfileDetail,
  FriendRequestItem,
  LocationCandidate,
  MainWorldPrivacy,
  Marker,
  MarkerIconKey,
  MarkerReactions,
  MarkerStatus,
  MarkerVisibility,
  MemoryItem,
  NotificationItem,
  PrivacyBlockFriendItem,
  PrivacyLevel,
  PlazaWorldCard,
  PrivateMessage,
  QuizLeaderboardEntry,
  QuizRoundCheckResult,
  QuizSessionResponse,
  ReverseBatchResultItem,
  SearchUserResult,
  SharePreviewResponse,
  TimeCapsuleItem,
  User,
  UserStats,
  WishlistVotesResponse,
  World,
  WorldChannel,
  WorldChatMessage,
  WorldTemplateKey,
} from '../types';

const TOKEN_KEY = 'starry_map_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (body: { password: string; nickname?: string }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { account: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  quickJoin: (body: { nickname: string; avatarColor?: string }) =>
    request<{ token: string; user: User }>('/api/auth/quick-join', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  upgradeAccount: (body: { password: string }) =>
    request<{ user: User }>('/api/auth/upgrade', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () =>
    request<{ user: User; mainWorldId: number | null; stats: UserStats }>('/api/auth/me'),
  updateProfile: (
    body: Partial<{
      nickname: string;
      bio: string;
      mainWorldPrivacy: MainWorldPrivacy;
      avatarColor: string;
      avatarUrl: string;
      coverUrl: string;
      markerIcon: MarkerIconKey;
      markerColor: string;
    }>
  ) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  uploadAvatar: (file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    return request<{ avatarUrl: string; user: User }>('/api/auth/avatar', {
      method: 'POST',
      body: fd,
    });
  },
  uploadCover: (file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    return request<{ coverUrl: string; user: User }>('/api/auth/cover', {
      method: 'POST',
      body: fd,
    });
  },
  changePassword: (body: { currentPassword?: string; newPassword: string }) =>
    request<{ ok: boolean; user: User }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getPrivacyBlocks: () =>
    request<{ blockedUserIds: number[]; friends: PrivacyBlockFriendItem[] }>('/api/auth/privacy-blocks'),
  updatePrivacyBlocks: (blockedUserIds: number[]) =>
    request<{ ok: boolean; blockedUserIds: number[] }>('/api/auth/privacy-blocks', {
      method: 'PUT',
      body: JSON.stringify({ blockedUserIds }),
    }),

  // Zero-login Share Preview
  getSharePreview: (params: { world?: string; uid?: string; marker?: string | number | null }) => {
    const sp = new URLSearchParams();
    if (params.world) sp.set('world', params.world);
    if (params.uid) sp.set('uid', params.uid);
    if (params.marker) sp.set('marker', String(params.marker));
    return request<SharePreviewResponse>(`/api/share/preview?${sp.toString()}`);
  },

  // Worlds & Plaza
  getMyWorlds: () =>
    request<{ mainWorld: World | null; customWorlds: World[] }>('/api/worlds/mine'),
  getPlazaWorlds: (params?: { tab?: 'all' | 'friends' | 'mine'; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.tab) sp.set('tab', params.tab);
    if (params?.q && params.q.trim()) sp.set('q', params.q.trim());
    const qs = sp.toString();
    return request<{ myMainCard: PlazaWorldCard | null; worlds: PlazaWorldCard[] }>(
      `/api/worlds/plaza${qs ? `?${qs}` : ''}`
    );
  },
  createCustomWorld: (body: {
    name: string;
    description?: string;
    coverTheme?: string;
    template?: WorldTemplateKey;
    privacy?: CustomWorldPrivacy;
    allowedUserIds?: number[];
    shareToPlaza?: boolean;
    plazaTagline?: string;
  }) =>
    request<{ world: World }>('/api/worlds/custom', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCustomWorldPrivacy: (
    worldId: number,
    body: { privacy: CustomWorldPrivacy; allowedUserIds?: number[] }
  ) =>
    request<{ world: World }>(`/api/worlds/${worldId}/privacy`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  updateWorldPlaza: (
    worldId: number,
    body: { shareToPlaza: boolean; plazaTagline?: string; plazaCoverUrl?: string }
  ) =>
    request<{ world: World; card: PlazaWorldCard }>(`/api/worlds/${worldId}/plaza`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  toggleWorldLike: (worldId: number) =>
    request<{ liked: boolean; likeCount: number }>(`/api/worlds/${worldId}/like`, {
      method: 'POST',
    }),
  shareWorldToFriends: (worldId: number, body: { friendIds: number[]; note?: string }) =>
    request<{ ok: boolean; sharedCount: number }>(`/api/worlds/${worldId}/share-friend`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  joinCustomWorld: (code: string) =>
    request<{ world: World; alreadyMember: boolean }>('/api/worlds/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  searchWorlds: (q: string) =>
    request<{ worlds: World[] }>(`/api/worlds/search?q=${encodeURIComponent(q)}`),
  visitUserMainWorld: (uid: string) =>
    request<{ world: World }>(`/api/worlds/user/${encodeURIComponent(uid)}/main`),
  getWorld: (id: number) => request<{ world: World }>(`/api/worlds/${id}`),

  // Markers & Locations
  searchLocations: (q: string) =>
    request<{ locations: LocationCandidate[] }>(`/api/markers/locations/search?q=${encodeURIComponent(q)}`),
  getNearestCity: (lng: number, lat: number) =>
    request<{
      province: string;
      city: string;
      district?: string;
      town?: string;
      address?: string;
      landmark: string;
      lng: number;
      lat: number;
      towns: { name: string; lng: number; lat: number }[];
      source?: string;
    }>(`/api/markers/locations/nearest?lng=${lng}&lat=${lat}`),
  getWorldMarkers: (worldId: number) =>
    request<{ markers: Marker[]; cityGlow: CityGlow[]; canEdit: boolean }>(`/api/markers/world/${worldId}`),
  createMarker: (
    worldId: number,
    body: {
      province: string;
      city: string;
      town?: string;
      placeName: string;
      lng: number;
      lat: number;
      status: MarkerStatus;
      visitedAt?: string;
      note?: string;
      visibility?: MarkerVisibility;
      visibilityUserIds?: number[];
    }
  ) =>
    request<{ marker: Marker }>(`/api/markers/world/${worldId}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMarker: (
    markerId: number,
    body: Partial<{
      status: MarkerStatus;
      note: string;
      visitedAt: string;
      visibility: MarkerVisibility;
      visibilityUserIds: number[];
    }>
  ) =>
    request<{
      ok: boolean;
      status?: MarkerStatus;
      note?: string;
      visitedAt?: string;
      visibility?: MarkerVisibility;
      visibilityUserIds?: number[];
      visibilityTargetCount?: number;
    }>(`/api/markers/${markerId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteMarker: (markerId: number) =>
    request<{ ok: boolean }>(`/api/markers/${markerId}`, { method: 'DELETE' }),
  reverseGeocodeBatch: (points: { id: string; lng: number; lat: number }[]) =>
    request<{ results: ReverseBatchResultItem[] }>('/api/markers/locations/reverse-batch', {
      method: 'POST',
      body: JSON.stringify({ points }),
    }),
  batchCreateMarkers: (
    worldId: number,
    items: {
      province: string;
      city: string;
      town?: string;
      placeName: string;
      lng: number;
      lat: number;
      visitedAt?: string;
      note?: string;
      images?: string[];
      tags?: string[];
      visibility?: PrivacyLevel;
    }[]
  ) =>
    request<{
      createdCount: number;
      litCitiesAdded: string[];
      markers: Marker[];
      cityGlow: CityGlow[];
    }>(`/api/markers/world/${worldId}/batch`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  toggleMarkerReaction: (
    markerId: number,
    body: { type: 'been_here' | 'join_wish' | 'sticker'; meta?: string }
  ) =>
    request<{ active: boolean; reactions: MarkerReactions; cityGlow: CityGlow[] }>(
      `/api/markers/${markerId}/react`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  // Memories & Comments
  uploadImages: (files: File[]) => {
    const fd = new FormData();
    files.slice(0, 9).forEach((f) => fd.append('images', f));
    return request<{ urls: string[] }>('/api/memories/upload', {
      method: 'POST',
      body: fd,
    });
  },
  getMarkerMemories: (markerId: number, shareCode?: string) => {
    const q = shareCode ? `?shareCode=${encodeURIComponent(shareCode)}` : '';
    return request<{ memories: MemoryItem[] }>(`/api/memories/marker/${markerId}${q}`);
  },
  createMemory: (
    markerId: number,
    body: {
      content: string;
      images?: string[];
      tags?: string[];
      visitDate?: string;
      visibility?: PrivacyLevel;
      parentId?: number | null;
      replyToUserId?: number | null;
    }
  ) =>
    request<{ id: number }>(`/api/memories/marker/${markerId}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  toggleLikeMemory: (memoryId: number) =>
    request<{ liked: boolean }>(`/api/memories/${memoryId}/like`, { method: 'POST' }),
  deleteMemory: (memoryId: number) =>
    request<{ ok: boolean }>(`/api/memories/${memoryId}`, { method: 'DELETE' }),

  // Friends
  searchUsers: (q: string) =>
    request<{ users: SearchUserResult[] }>(`/api/friends/search?q=${encodeURIComponent(q)}`),
  getFriends: () =>
    request<{ friends: FriendItem[]; incomingRequests: FriendRequestItem[] }>('/api/friends'),
  getFriendProfile: (uid: string) =>
    request<{ profile: FriendProfileDetail }>(`/api/friends/${encodeURIComponent(uid)}/profile`),
  setFriendMainWorldBlock: (userId: number, blocked: boolean) =>
    request<{ ok: boolean; userId: number; blocked: boolean; blockedUserIds: number[] }>(
      `/api/friends/${userId}/block-main-world`,
      {
        method: 'PUT',
        body: JSON.stringify({ blocked }),
      }
    ),
  sendFriendRequest: (uid: string) =>
    request<{ status: string; message: string }>('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ uid }),
    }),
  respondFriendRequest: (requestId: number, action: 'accept' | 'reject') =>
    request<{ ok: boolean }>(`/api/friends/requests/${requestId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  // Messages & Notifications
  getUnreadCounts: () =>
    request<{ unreadNotifications: number; unreadDms: number; total: number }>('/api/messages/unread'),
  getNotifications: () =>
    request<{ notifications: NotificationItem[] }>('/api/messages/notifications'),
  readAllNotifications: () =>
    request<{ ok: boolean }>('/api/messages/notifications/read-all', { method: 'POST' }),
  getWorldChannels: () =>
    request<{ channels: WorldChannel[] }>('/api/messages/worlds'),
  getWorldMessages: (worldId: number) =>
    request<{ messages: WorldChatMessage[] }>(`/api/messages/worlds/${worldId}`),
  sendWorldMessage: (worldId: number, content: string) =>
    request<{ message: WorldChatMessage }>(`/api/messages/worlds/${worldId}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  getDmConversations: () =>
    request<{ conversations: DmConversation[] }>('/api/messages/dm/conversations'),
  getDmMessages: (peerId: number) =>
    request<{ messages: PrivateMessage[] }>(`/api/messages/dm/${peerId}`),
  sendDmMessage: (peerId: number, content: string) =>
    request<{ message: PrivateMessage }>(`/api/messages/dm/${peerId}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  // GeoGuessr Quiz Challenge & Leaderboard
  startWorldQuiz: (worldId: number, shareCode?: string, rounds = 5) => {
    const sp = new URLSearchParams({ rounds: String(rounds) });
    if (shareCode) sp.set('shareCode', shareCode);
    return request<QuizSessionResponse>(`/api/quiz/world/${worldId}?${sp.toString()}`);
  },
  checkQuizRound: (
    worldId: number,
    body: {
      markerId: number;
      guessLng: number;
      guessLat: number;
      usedHint?: boolean;
      shareCode?: string;
    }
  ) =>
    request<QuizRoundCheckResult>(`/api/quiz/world/${worldId}/check`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  submitQuizAttempt: (
    worldId: number,
    body: {
      playerName?: string;
      avatarColor?: string;
      shareCode?: string;
      guesses: { markerId: number; guessLng: number; guessLat: number; usedHint?: boolean }[];
    }
  ) =>
    request<{
      attempt: QuizLeaderboardEntry & {
        totalPlayers: number;
        details: {
          markerId: number;
          placeName: string;
          distanceKm: number;
          score: number;
          usedHint: boolean;
        }[];
      };
      leaderboard: QuizLeaderboardEntry[];
    }>(`/api/quiz/world/${worldId}/submit`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Time Capsules & Wishlist Group Votes (Combination D)
  getWorldCapsules: (worldId: number, shareCode?: string) => {
    const q = shareCode ? `?shareCode=${encodeURIComponent(shareCode)}` : '';
    return request<{ capsules: TimeCapsuleItem[] }>(`/api/fun/world/${worldId}/capsules${q}`);
  },
  createTimeCapsule: (
    worldId: number,
    body: {
      province: string;
      city: string;
      town?: string;
      placeName: string;
      lng: number;
      lat: number;
      title: string;
      secretMessage: string;
      unlockType: 'date' | 'wishes';
      unlockAt?: string;
      requiredWishes?: number;
    }
  ) =>
    request<{ capsule: TimeCapsuleItem }>(`/api/fun/world/${worldId}/capsules`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  wishTimeCapsule: (capsuleId: number, wishNote?: string) =>
    request<{ capsule: TimeCapsuleItem; justUnlocked: boolean }>(
      `/api/fun/capsules/${capsuleId}/wish`,
      {
        method: 'POST',
        body: JSON.stringify({ wishNote }),
      }
    ),
  forceOpenTimeCapsule: (capsuleId: number) =>
    request<{ capsule: TimeCapsuleItem; justUnlocked: boolean }>(
      `/api/fun/capsules/${capsuleId}/open`,
      { method: 'POST' }
    ),
  getWorldWishlistVotes: (worldId: number, shareCode?: string) => {
    const q = shareCode ? `?shareCode=${encodeURIComponent(shareCode)}` : '';
    return request<WishlistVotesResponse>(`/api/fun/world/${worldId}/votes${q}`);
  },
  toggleWishlistVote: (worldId: number, markerId: number) =>
    request<{ voted: boolean } & WishlistVotesResponse>(
      `/api/fun/world/${worldId}/votes/${markerId}`,
      { method: 'POST' }
    ),
};

export function createRealtimeSocket(onEvent: (event: Record<string, unknown>) => void) {
  const token = getToken();
  if (!token) return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`);
  ws.onmessage = (evt) => {
    try {
      const data = JSON.parse(evt.data);
      onEvent(data);
    } catch {
      // ignore malformed
    }
  };
  return ws;
}
