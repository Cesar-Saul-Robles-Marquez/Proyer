// YouTube and local storage services for the Music Player

export interface PlaylistItem {
  id: string; // Playlist ID (e.g. PL...)
  name: string; // Custom or fetched name
  url: string; // Original URL
  videoIds: string[]; // List of video IDs in the playlist
}

export interface FavoriteTrack {
  id: string; // Video ID
  title: string;
  author: string;
}

export interface TrackMetadata {
  title: string;
  author: string;
}

// Local Storage Keys
const PLAYLISTS_KEY = 'proyer_playlists';
const FAVORITES_KEY = 'proyer_favorites';
const CACHE_KEY = 'proyer_track_cache';

// Regex parsers
export const extractPlaylistId = (url: string): string | null => {
  const reg = /[?&]list=([^#\&\?]+)/;
  const match = url.match(reg);
  return match ? match[1] : null;
};

export const extractVideoId = (url: string): string | null => {
  // Matches v=VIDEO_ID or youtu.be/VIDEO_ID
  const reg = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(reg);
  return match ? match[1] : null;
};

// --- IPC Native Storage Methods ---
// Fallback to memory if window.electronAPI is missing (development browser fallback)
let memStore: any = {};

const storeGet = async (key: string): Promise<any> => {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.store?.get) {
    return await (window as any).electronAPI.store.get(key);
  }
  return memStore[key];
};

const storeSet = async (key: string, val: any): Promise<void> => {
  if (typeof window !== 'undefined' && (window as any).electronAPI?.store?.set) {
    await (window as any).electronAPI.store.set(key, val);
  } else {
    memStore[key] = val;
  }
};
// ----------------------------------

// Playlists Persistence
export const getPlaylists = async (): Promise<PlaylistItem[]> => {
  try {
    const data = await storeGet(PLAYLISTS_KEY);
    return data || [];
  } catch (e) {
    console.error('Failed to get playlists', e);
    return [];
  }
};

export const savePlaylists = async (playlists: PlaylistItem[]): Promise<void> => {
  try {
    await storeSet(PLAYLISTS_KEY, playlists);
  } catch (e) {
    console.error('Failed to save playlists', e);
  }
};

// Favorites Persistence
export const getFavorites = async (): Promise<FavoriteTrack[]> => {
  try {
    const data = await storeGet(FAVORITES_KEY);
    return data || [];
  } catch (e) {
    console.error('Failed to get favorites', e);
    return [];
  }
};

export const saveFavorites = async (favorites: FavoriteTrack[]): Promise<void> => {
  try {
    await storeSet(FAVORITES_KEY, favorites);
  } catch (e) {
    console.error('Failed to save favorites', e);
  }
};

let memoryCache: Record<string, TrackMetadata> | null = null;

// Track Metadata Cache
export const getTrackCache = async (): Promise<Record<string, TrackMetadata>> => {
  if (memoryCache) return memoryCache;
  try {
    const data = await storeGet(CACHE_KEY);
    memoryCache = data || {};
    return memoryCache!;
  } catch (e) {
    console.error('Failed to get track cache', e);
    return {};
  }
};

export const saveTrackCache = async (cache: Record<string, TrackMetadata>): Promise<void> => {
  memoryCache = cache;
  try {
    await storeSet(CACHE_KEY, cache);
  } catch (e) {
    console.error('Failed to save track cache', e);
  }
};

// Fetch Track metadata via oEmbed (no API key required)
export const fetchTrackMetadata = async (videoId: string): Promise<TrackMetadata> => {
  // Check cache first
  const cache = await getTrackCache();
  if (cache[videoId]) {
    return cache[videoId];
  }

  try {
    const url = `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`;
    const res = await fetch(url);
    const data = await res.json();
    
    if (data && data.title) {
      const metadata = {
        title: data.title,
        author: data.author_name || 'Desconocido',
      };
      
      // Save to cache
      cache[videoId] = metadata;
      await saveTrackCache(cache);
      return metadata;
    }
  } catch (e) {
    console.warn(`Could not fetch metadata for video ${videoId}`, e);
  }

  // Fallback metadata
  return {
    title: `Pista ${videoId}`,
    author: 'YouTube Audio',
  };
};
