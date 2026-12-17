export type MediaType = "movie" | "series" | "anime";
export type WatchStatus = "planned" | "watching" | "completed" | "paused" | "dropped";
export type BroadcastStatus = "unknown" | "airing" | "completed" | "hiatus";
export type EpisodeStatus = "unwatched" | "watching" | "watched";
export type ViewName = "home" | "library" | "schedule" | "videos" | "sources" | "analytics" | "settings";

export interface WeeklyAiring {
  enabled: boolean;
  weekday: number; // 0 = Saturday in this app's Persian calendar UI
  time: string;
  leadMinutes: number;
}

export interface TitleItem {
  id: string;
  name: string;
  originalName?: string;
  type: MediaType;
  year?: number;
  genres: string[];
  description: string;
  caution: string;
  rating?: number;
  status: WatchStatus;
  broadcast: BroadcastStatus;
  cover?: Blob;
  coverPosition?: string;
  accent: string;
  favorite: boolean;
  weekly: WeeklyAiring;
  createdAt: number;
  updatedAt: number;
  seeded?: boolean;
}

export interface Season {
  id: string;
  titleId: string;
  number: number;
  name: string;
}

export interface Episode {
  id: string;
  titleId: string;
  seasonId?: string;
  number: number;
  name: string;
  durationSec: number;
  watchedSec: number;
  status: EpisodeStatus;
  rating?: number;
  notes: string;
  airDate?: string;
  videoId?: string;
  watchedAt?: number;
}

export interface TitleNote {
  id: string;
  titleId: string;
  body: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DownloadSource {
  id: string;
  name: string;
  url: string;
  category: string;
  notes: string;
  titleId?: string;
  favorite: boolean;
  createdAt: number;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  format: "srt" | "vtt";
  content: string;
  offsetMs: number;
}

export interface VideoBookmark {
  id: string;
  timeSec: number;
  label: string;
  createdAt: number;
}

export interface VideoFile {
  id: string;
  name: string;
  titleId?: string;
  episodeId?: string;
  path: string;
  mime: string;
  size: number;
  durationSec: number;
  positionSec: number;
  lastPlayedAt?: number;
  createdAt: number;
  thumbnail?: Blob;
  blob?: Blob;
  externalUri?: string;
  subtitles: SubtitleTrack[];
  bookmarks: VideoBookmark[];
}

export interface WatchHistory {
  id: string;
  videoId: string;
  titleId?: string;
  episodeId?: string;
  name: string;
  positionSec: number;
  durationSec: number;
  deltaSec: number;
  playedAt: number;
  event: "progress" | "opened" | "completed" | "bookmark";
}

export interface Playlist {
  id: string;
  name: string;
  videoIds: string[];
  createdAt: number;
}

export interface SubtitleSettings {
  fontSize: number;
  color: string;
  background: string;
  fontFamily: "vazir" | "system" | "serif";
  bottom: number;
  bold: boolean;
  offsetMs: number;
}

export interface AppSettings {
  id: "settings";
  theme: "dark" | "light";
  seekSeconds: number;
  defaultPlayer: "internal" | "external";
  resumePlayback: boolean;
  autoplayNext: boolean;
  notifications: boolean;
  reminderLead: number;
  orientation: import("./orientation").PlayerOrientation;
  subtitles: SubtitleSettings;
  onboardingSeeded: boolean;
}

export type BackupTitle = Omit<TitleItem, "cover"> & { coverData?: string };
export type BackupVideo = Omit<VideoFile, "blob" | "thumbnail"> & { thumbnailData?: string };

export interface AppBackup {
  format: "cineriva-backup";
  version: 1;
  exportedAt: string;
  titles: BackupTitle[];
  seasons: Season[];
  episodes: Episode[];
  notes: TitleNote[];
  sources: DownloadSource[];
  videos: BackupVideo[];
  history: WatchHistory[];
  playlists: Playlist[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: "settings",
  theme: "dark",
  seekSeconds: 5,
  defaultPlayer: "internal",
  resumePlayback: true,
  autoplayNext: true,
  notifications: true,
  reminderLead: 15,
  orientation: "auto",
  subtitles: {
    fontSize: 24,
    color: "#ffffff",
    background: "rgba(0,0,0,.64)",
    fontFamily: "vazir",
    bottom: 10,
    bold: false,
    offsetMs: 0,
  },
  onboardingSeeded: false,
};
