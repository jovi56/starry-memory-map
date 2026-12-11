export type PrivacyLevel = 'public' | 'friends' | 'private';
export type MainWorldPrivacy = 'public' | 'friends' | 'mutual_friends' | 'private';
export type CustomWorldPrivacy =
  | 'public'
  | 'friends'
  | 'mutual_friends'
  | 'selected_friends'
  | 'private';
export type MarkerVisibility =
  | 'public'
  | 'friends'
  | 'selected_friends'
  | 'exclude_friends'
  | 'private';
export type MarkerIconKey =
  | 'star4'
  | 'moon'
  | 'compass'
  | 'diamond'
  | 'spark'
  | 'orbit'
  | 'crystal'
  | 'crown'
  | 'star5'
  | 'flame'
  | 'heart'
  | 'feather';
export type MarkerStatus = 'visited' | 'wishlist';
export type TabKey = 'home' | 'friends' | 'messages' | 'profile';
export type WorldTemplateKey = 'default' | 'graduation' | 'treasure' | 'couple' | 'wishlist_pool';

export interface User {
  id: number;
  uid: string;
  username: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  coverUrl?: string;
  markerIcon?: MarkerIconKey;
  markerColor?: string;
  bio: string;
  mainWorldPrivacy: MainWorldPrivacy;
  isGuestQuick?: boolean;
  createdAt?: string;
}

export interface UserStats {
  litCities: number;
  visitedCount: number;
  wishlistCount: number;
  customWorldCount: number;
  friendCount: number;
}

export interface WorldMember {
  id: number;
  uid: string;
  nickname: string;
  avatarColor: string;
  role: string;
}

export interface World {
  id: number;
  code: string;
  type: 'main' | 'custom';
  name: string;
  description: string;
  coverTheme: string;
  template?: WorldTemplateKey;
  privacy?: CustomWorldPrivacy;
  allowedUserIds?: number[];
  allowedCount?: number;
  shareToPlaza?: boolean;
  plazaPublishedAt?: string;
  plazaTagline?: string;
  plazaCoverUrl?: string;
  likeCount?: number;
  likedByMe?: boolean;
  ownerId: number;
  owner: User | null;
  memberCount: number;
  members: WorldMember[];
  visitedCount: number;
  wishlistCount: number;
  litCities: number;
  canEdit: boolean;
  joined?: boolean;
  createdAt?: string;
}

export interface PlazaPreviewCity {
  id: number;
  city: string;
  town: string;
  placeName: string;
  status: MarkerStatus;
  note: string;
}

export interface PlazaWorldCard extends World {
  friendStatus: 'self' | 'accepted' | 'outgoing' | 'incoming' | 'none';
  isFriend: boolean;
  isSelf: boolean;
  isMember: boolean;
  memoryCount: number;
  previewPhotos: string[];
  previewCities: PlazaPreviewCity[];
  latestMemory: {
    content: string;
    authorNickname: string;
    createdAt: string;
  } | null;
  activityTime: string;
}

export interface MarkerReactionUser {
  id: number;
  nickname: string;
  avatarColor: string;
  timing?: string;
}

export interface MarkerStickerStat {
  label: string;
  count: number;
  reactedByMe: boolean;
}

export interface MarkerReactions {
  beenHereCount: number;
  beenHereByMe: boolean;
  beenHereUsers: MarkerReactionUser[];
  joinWishCount: number;
  joinWishByMe: boolean;
  myJoinTiming: string;
  joinWishUsers: MarkerReactionUser[];
  stickers: MarkerStickerStat[];
}

export interface Marker {
  id: number;
  worldId: number;
  creatorId: number;
  creator: {
    id: number;
    uid: string;
    nickname: string;
    avatarColor: string;
    avatarUrl?: string;
    markerIcon?: MarkerIconKey;
    markerColor?: string;
  };
  province: string;
  city: string;
  town: string;
  placeName: string;
  lng: number;
  lat: number;
  status: MarkerStatus;
  visibility?: MarkerVisibility;
  visibilityUserIds?: number[];
  visibilityTargetCount?: number;
  visitedAt: string;
  note: string;
  memoryCount: number;
  coverImage?: string | null;
  highlightQuote?: string;
  highlightAuthor?: string;
  reactions?: MarkerReactions;
  createdAt: string;
}

export interface ReplayRenderState {
  active: boolean;
  stops: Marker[];
  currentIndex: number;
  segmentProgress: number; // 0..1
  completed: boolean;
}

export interface SharePreviewResponse {
  locked: boolean;
  isGuestPreview: boolean;
  privacy?: PrivacyLevel;
  reason?: string;
  owner?: User;
  worldSummary?: {
    id: number;
    name: string;
    visitedCount: number;
    wishlistCount: number;
    litCities: number;
  };
  world?: World;
  markers?: Marker[];
  cityGlow?: CityGlow[];
  canEdit?: boolean;
  focusMarkerId?: number | null;
}

export interface CityGlow {
  city: string;
  province: string;
  lng: number;
  lat: number;
  spotCount: number;
  peopleCount: number;
  brightness: number; // 1..5
  markerIds: number[];
}

export interface MemoryItem {
  id: number;
  markerId: number;
  worldId: number;
  parentId: number | null;
  author: {
    id: number;
    uid: string;
    nickname: string;
    avatarColor: string;
  };
  replyToUserId: number | null;
  replyToNickname: string | null;
  content: string;
  images: string[];
  tags: string[];
  visitDate: string;
  visibility: PrivacyLevel;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
  replies: MemoryItem[];
}

export interface LocationCandidate {
  type: 'city' | 'district' | 'town' | 'village' | 'street' | 'poi';
  province: string;
  city: string;
  district?: string;
  town: string;
  address?: string;
  placeName: string;
  landmark: string;
  lng: number;
  lat: number;
  source?: string;
}

export interface FriendItem extends User {
  mainWorldId: number | null;
  litCities: number;
  visitedCount: number;
  wishlistCount?: number;
  mutualFriendCount?: number;
  blockedFromMyMainWorld?: boolean;
  canVisitTheirMainWorld?: boolean;
  visitDenyReason?: string;
}

export interface MutualFriendBrief {
  id: number;
  uid: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
}

export interface FriendProfileDetail {
  user: User;
  isFriend: boolean;
  friendStatus: 'self' | 'accepted' | 'outgoing' | 'incoming' | 'none';
  mainWorldId: number | null;
  blockedFromMyMainWorld: boolean;
  canVisitTheirMainWorld: boolean;
  visitDenyReason: string;
  stats: {
    litCities: number;
    visitedCount: number;
    wishlistCount: number;
    memoryCount: number;
  };
  recentCities: string[];
  mutualFriends: MutualFriendBrief[];
  mutualFriendCount: number;
  sharedWorlds: { id: number; name: string; code: string }[];
}

export interface PrivacyBlockFriendItem extends User {
  mutualFriendCount: number;
  blockedFromMyMainWorld: boolean;
}

export interface FriendRequestItem {
  requestId: number;
  requestedAt: string;
  user: User;
}

export interface SearchUserResult extends User {
  friendStatus: 'none' | 'accepted' | 'outgoing' | 'incoming';
}

export interface WorldChannel {
  worldId: number;
  code: string;
  type: 'main' | 'custom';
  name: string;
  memberCount: number;
  lastMessage: string;
  lastTime: string;
}

export interface WorldChatMessage {
  id: number;
  worldId: number;
  sender: {
    id: number;
    uid: string;
    nickname: string;
    avatarColor: string;
  };
  content: string;
  createdAt: string;
}

export interface DmConversation {
  peer: User;
  lastMessage: string;
  lastTime: string;
  unreadCount: number;
}

export interface PrivateMessage {
  id: number;
  senderId: number;
  receiverId: number;
  sender: {
    id: number;
    uid: string;
    nickname: string;
    avatarColor: string;
  };
  content: string;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  worldId: number | null;
  worldName: string;
  markerId: number | null;
  isRead: boolean;
  actorNickname: string;
  actorAvatarColor: string;
  createdAt: string;
}

export interface QuizQuestion {
  roundIndex: number;
  markerId: number;
  status: MarkerStatus;
  photoUrl: string | null;
  redactedQuote: string;
  authorNickname: string;
  tags: string[];
  monthHint: string;
  hintText: string;
  hasTownDetail: boolean;
}

export interface QuizRoundAnswer {
  lng: number;
  lat: number;
  province: string;
  city: string;
  town: string;
  placeName: string;
  quote: string;
  photoUrl: string | null;
  authorNickname: string;
}

export interface QuizRoundCheckResult {
  markerId: number;
  distanceKm: number;
  score: number;
  usedHint: boolean;
  answer: QuizRoundAnswer;
}

export interface QuizLeaderboardEntry {
  id: number;
  rank: number;
  worldId: number;
  playerUserId: number | null;
  playerName: string;
  avatarColor: string;
  score: number;
  maxScore: number;
  avgDistanceKm: number;
  roundsCount: number;
  title: string;
  createdAt: string;
}

export interface QuizSessionResponse {
  worldId: number;
  worldName: string;
  totalRounds: number;
  maxScore: number;
  questions: QuizQuestion[];
  leaderboard: QuizLeaderboardEntry[];
}

export interface ReverseBatchResultItem {
  id: string | number;
  province?: string;
  city?: string;
  district?: string;
  town?: string;
  address?: string;
  landmark?: string;
  placeName?: string;
  lng?: number;
  lat?: number;
  error?: string;
}

export interface ConstellationConfig {
  active: boolean;
  name: string;
  linkStyle: 'mst' | 'chrono';
}

export interface TimeCapsuleWishUser {
  id: number;
  nickname: string;
  avatarColor: string;
  wishNote: string;
}

export interface TimeCapsuleItem {
  id: number;
  worldId: number;
  creatorId: number;
  creator: {
    id: number;
    uid: string;
    nickname: string;
    avatarColor: string;
  };
  province: string;
  city: string;
  town: string;
  placeName: string;
  lng: number;
  lat: number;
  title: string;
  secretMessage: string | null;
  unlockType: 'date' | 'wishes';
  unlockAt: string;
  requiredWishes: number;
  wishCount: number;
  wishedByMe: boolean;
  wishUsers: TimeCapsuleWishUser[];
  unlocked: boolean;
  canForceOpen: boolean;
  createdAt: string;
}

export interface WishlistVoteEntry {
  count: number;
  voters: { id: number; nickname: string; avatarColor: string }[];
}

export interface WishlistVotesResponse {
  byMarker: Record<string, WishlistVoteEntry>;
  myVotedMarkerIds: number[];
  maxVotesPerUser: number;
}
