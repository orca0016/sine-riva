import Dexie, { type Table } from "dexie";
import type { AppSettings, DownloadSource, Episode, Playlist, Season, TitleItem, TitleNote, VideoFile, WatchHistory } from "./types";
import { DEFAULT_SETTINGS } from "./types";
import { seedEpisodes, seedSeasons, seedSources, seedTitles } from "./seed";

export class CinerivaDB extends Dexie {
  titles!: Table<TitleItem, string>;
  seasons!: Table<Season, string>;
  episodes!: Table<Episode, string>;
  notes!: Table<TitleNote, string>;
  sources!: Table<DownloadSource, string>;
  videos!: Table<VideoFile, string>;
  history!: Table<WatchHistory, string>;
  playlists!: Table<Playlist, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super("cineriva-offline-v1");
    this.version(1).stores({
      titles: "id, name, type, status, broadcast, favorite, updatedAt",
      seasons: "id, titleId, number",
      episodes: "id, titleId, seasonId, number, status, airDate, videoId",
      notes: "id, titleId, updatedAt",
      sources: "id, name, titleId, category, favorite",
      videos: "id, name, titleId, episodeId, lastPlayedAt, createdAt",
      history: "id, videoId, titleId, episodeId, playedAt",
      playlists: "id, name, createdAt",
      settings: "id",
    });
  }
}

export const localDb = new CinerivaDB();

export async function ensureLocalData() {
  const existing = await localDb.settings.get("settings");
  if (existing) return;
  await localDb.transaction("rw", [localDb.settings, localDb.titles, localDb.seasons, localDb.episodes, localDb.sources], async () => {
    const current = await localDb.settings.get("settings");
    if (current) return;
    await localDb.settings.put({ ...DEFAULT_SETTINGS, onboardingSeeded: true });
    await localDb.titles.bulkPut(seedTitles);
    await localDb.seasons.bulkPut(seedSeasons);
    await localDb.episodes.bulkPut(seedEpisodes);
    await localDb.sources.bulkPut(seedSources);
  });
}

export async function clearStarterContent() {
  const starterIds = seedTitles.map((title) => title.id);
  await localDb.transaction("rw", [localDb.titles, localDb.seasons, localDb.episodes, localDb.notes, localDb.sources], async () => {
    await localDb.titles.bulkDelete(starterIds);
    await localDb.seasons.where("titleId").anyOf(starterIds).delete();
    await localDb.episodes.where("titleId").anyOf(starterIds).delete();
    await localDb.notes.where("titleId").anyOf(starterIds).delete();
    await localDb.sources.where("titleId").anyOf(starterIds).delete();
  });
}
