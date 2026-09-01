import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, SkipForward, SkipBack, Heart, Music, Plus, Trash2, Shuffle, Volume2, Dices, MoreVertical, ListVideo, X } from 'lucide-react';

import { 
  extractPlaylistId, 
  getPlaylists, 
  savePlaylists, 
  getFavorites, 
  saveFavorites,
  saveTrackCache,
  fetchTrackMetadata 
} from '../services/youtubeService';
import type { 
  PlaylistItem, 
  FavoriteTrack, 
  TrackMetadata 
} from '../services/youtubeService';

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: any;
  }
}

const QueueItem = ({ videoId, index, isPlaying, onClick, onRemove, onDragStart, onDragOver, onDrop, onDragEnter, onDragEnd }: any) => {
  const [meta, setMeta] = useState({ title: 'Cargando...', author: '' });
  useEffect(() => {
     let mounted = true;
     fetchTrackMetadata(videoId).then(m => {
       if (mounted) setMeta(m);
     });
     return () => { mounted = false; };
  }, [videoId]);

  return (
    <div 
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop(e, index)}
      onDragEnter={(e) => onDragEnter(e, index)}
      onDragEnd={onDragEnd}
      onClick={() => onClick(index)}
      className={`p-2 aero-glass rounded-lg mb-2 flex items-center justify-between cursor-pointer transition-colors ${isPlaying ? 'border border-[#00b4d8] bg-white/60 shadow-[0_0_10px_rgba(0,180,216,0.3)]' : 'hover:bg-white/40 border border-white/20'}`}
    >
      <div className="w-6 text-center text-xs text-[#415a77] font-bold opacity-50 select-none mr-1">{index + 1}</div>
      <div className="flex-1 min-w-0 mr-2 pointer-events-none">
        <div className={`font-bold text-[13px] truncate ${isPlaying ? 'text-[#0090a8]' : 'text-[#0d1b2a]'}`}>{meta.title}</div>
        <div className="text-[10px] uppercase tracking-wider font-semibold opacity-70 truncate text-[#415a77]">{meta.author}</div>
      </div>
      <button 
        onClick={(e) => { e.stopPropagation(); onRemove(index); }} 
        className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/20 text-red-500/50 hover:text-red-600 transition-colors"
        title="Quitar de la fila"
      >
        <X className="w-4 h-4" strokeWidth={3} />
      </button>
    </div>
  );
};

const AudioVisualizer = ({ isPlaying }: { isPlaying: boolean }) => {
  return (
    <div className="flex items-end gap-[4px] h-10 mt-2 z-10">
      {[...Array(12)].map((_, i) => (
        <div 
          key={i} 
          className={isPlaying ? "eq-bar" : "w-[10px] bg-white/40 border border-white/60 h-2 rounded-full shadow-sm transition-all duration-300"} 
          style={isPlaying ? { animationDuration: `${0.3 + Math.random() * 0.5}s`, animationDelay: `${Math.random() * 0.5}s` } : {}}
        />
      ))}
    </div>
  );
};

const MarqueeTitle = ({ title, isQueueOpen }: { title: string, isQueueOpen: boolean }) => {
  const [isOverflowing, setIsOverflowing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setIsOverflowing(false);
    const timer = setTimeout(() => {
      if (containerRef.current && textRef.current) {
        setIsOverflowing(textRef.current.offsetWidth > containerRef.current.offsetWidth);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [title, isQueueOpen]);

  const textSizeClass = isQueueOpen ? 'text-sm font-bold' : 'text-xl font-extrabold';

  return (
    <div ref={containerRef} className={`w-full overflow-hidden whitespace-nowrap mb-0.5 relative z-10 ${isOverflowing ? 'mask-edges' : 'text-center'}`}>
      <div 
         className={`text-[#00b4d8] transition-all flex w-max ${isOverflowing ? 'marquee-animation' : 'mx-auto'} ${textSizeClass}`} 
         style={{ textShadow: '0 2px 4px rgba(255,255,255,0.9)' }}
      >
        <span ref={textRef} className={isOverflowing ? 'pl-4 pr-12' : ''}>{title}</span>
        {isOverflowing && <span className="pl-4 pr-12">{title}</span>}
      </div>
    </div>
  );
};



export const MusicPlayer: React.FC<{ sidebarPosition?: 'left' | 'right', sidebarMode?: 'full' | 'tab' }> = ({ sidebarPosition = 'left', sidebarMode = 'full' }) => {
  // Persistence States
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteTrack[]>([]);
  const [trackCache, setTrackCache] = useState<Record<string, TrackMetadata>>({});

  // Queue UI States
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Input fields
  const [playlistUrlInput, setPlaylistUrlInput] = useState<string>('');
  const [showAddSection, setShowAddSection] = useState<boolean>(false);

  // Player Queue & State
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [activeQueue, setActiveQueue] = useState<string[]>([]);
  const [currentQueueIndex, setCurrentQueueIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(75);
  const [currentTrackInfo, setCurrentTrackInfo] = useState<TrackMetadata & { id: string }>({
    id: '',
    title: 'Ninguna pista',
    author: 'Selecciona una playlist'
  });

  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{ visible: boolean, x: number, y: number, playlistId: string | null }>({ visible: false, x: 0, y: 0, playlistId: null });
  
  // Animation States
  const [isRevealing, setIsRevealing] = useState(false);
  const [displayedTrackInfo, setDisplayedTrackInfo] = useState(currentTrackInfo);
  
  useEffect(() => {
    if (currentTrackInfo.id !== displayedTrackInfo.id) {
      if (!isLoadingTrack) {
        setIsRevealing(true);
        setDisplayedTrackInfo(currentTrackInfo);
        const timer = setTimeout(() => setIsRevealing(false), 450);
        return () => clearTimeout(timer);
      }
    }
  }, [currentTrackInfo, isLoadingTrack, displayedTrackInfo.id]);
  
  const playerRef = useRef<any>(null);
  const progressIntervalRef = useRef<any>(null);
  const onStateChangeRef = useRef<any>(null);

  useEffect(() => {
    const loadInitialData = async () => {
      const pl = await getPlaylists();
      const favs = await getFavorites();
      setPlaylists(pl);
      setFavorites(favs);
    };
    loadInitialData();

    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
        initializePlaceholderPlayer();
      };
    } else {
      initializePlaceholderPlayer();
    }

    const handleClickOutside = () => setContextMenu({ visible: false, x: 0, y: 0, playlistId: null });
    document.addEventListener('click', handleClickOutside);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      document.removeEventListener('click', handleClickOutside);
    };
  }, []);

  const initializePlaceholderPlayer = () => {
    if (playerRef.current) return;
    try {
      playerRef.current = new window.YT.Player('yt-player-element', {
        height: '100%',
        width: '100%',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          showinfo: 0,
          modestbranding: 1
        },
        events: {
          onReady: (event: any) => {
            event.target.setVolume(volume);
          },
          onStateChange: (event: any) => {
            if (onStateChangeRef.current) onStateChangeRef.current(event);
          }
        }
      });
    } catch (e) {
      console.error('Failed to initialize YouTube Player', e);
    }
  };

  useEffect(() => {
    if (playerRef.current && typeof playerRef.current.setVolume === 'function') {
      playerRef.current.setVolume(volume);
    }
  }, [volume]);

  useEffect(() => {
    if (isPlaying) {
      progressIntervalRef.current = setInterval(() => {
        if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
          const curTime = playerRef.current.getCurrentTime();
          const dur = playerRef.current.getDuration();
          setCurrentTime(curTime || 0);
          setDuration(dur || 0);
          
          const data = playerRef.current.getVideoData();
          if (data && data.video_id && data.video_id !== currentTrackInfo.id) {
            updateActiveTrackMetadata(data.video_id, data.title, data.author);
          }
        }
      }, 500);
    } else {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    }
    return () => clearInterval(progressIntervalRef.current);
  }, [isPlaying, currentTrackInfo.id]);

  const handlePlayerStateChange = (event: any) => {
    const state = event.data;
    if (state === 1) { // Playing
      setIsPlaying(true);
      setIsLoadingTrack(false);
      setIsRevealing(true);
      setTimeout(() => setIsRevealing(false), 450);
      const data = playerRef.current.getVideoData();
      if (data) {
        updateActiveTrackMetadata(data.video_id, data.title, data.author);
      }
    } else if (state === 3 || state === -1) { // Buffering or Unstarted
      setIsLoadingTrack(true);
    } else if (state === 2) { // Paused
      setIsPlaying(false);
      setIsLoadingTrack(false);
      setIsRevealing(false);
    } else if (state === 0) { // Ended
      setIsLoadingTrack(true);
      handleNext();
    }
  };
  onStateChangeRef.current = handlePlayerStateChange;

  const updateActiveTrackMetadata = (id: string, rawTitle: string, rawAuthor: string) => {
    const title = rawTitle || 'Cargando...';
    const author = rawAuthor || 'YouTube';
    setCurrentTrackInfo({ id, title, author });
    
    setTrackCache(prev => {
      if (prev[id]) return prev;
      const updated = { ...prev, [id]: { title, author } };
      saveTrackCache(updated);
      return updated;
    });
  };

  const handleAddPlaylist = async () => {
    if (!playlistUrlInput) return;
    const playlistId = extractPlaylistId(playlistUrlInput);
    if (!playlistId) {
      alert('Enlace inválido. Usa un enlace de lista de YouTube.');
      return;
    }
    const name = `P#${playlists.length + 1}`; // Nombres cortos para las pestañas
    const newPlaylist: PlaylistItem = {
      id: playlistId,
      name,
      url: playlistUrlInput,
      videoIds: []
    };
    const updated = [...playlists, newPlaylist];
    setPlaylists(updated);
    savePlaylists(updated);
    setPlaylistUrlInput('');
    setShowAddSection(false);
    loadPlaylistData(playlistId, true);
  };

  const handleDeletePlaylist = (id: string) => {
    if (confirm('¿Eliminar playlist?')) {
      const updated = playlists.filter(p => p.id !== id);
      setPlaylists(updated);
      savePlaylists(updated);
      if (activePlaylistId === id) {
        setActivePlaylistId(null);
        setActiveQueue([]);
      }
    }
  };

  const loadPlaylistData = (playlistId: string, autoplay: boolean = true) => {
    if (!playerRef.current) return;
    setActivePlaylistId(playlistId);
    setCurrentQueueIndex(0);
    setIsPlaying(false);
    setIsLoadingTrack(autoplay);
    
    // Use cuePlaylist to load the playlist internally and get its ids
    playerRef.current.cuePlaylist({ listType: 'playlist', list: playlistId });
    
    const checkPlaylistLoaded = (attempts = 0) => {
      if (playerRef.current && typeof playerRef.current.getPlaylist === 'function') {
        const ids = playerRef.current.getPlaylist();
        if (ids && ids.length > 0) {
          setActiveQueue(ids);
          setPlaylists(prev => {
            const updated = prev.map(p => p.id === playlistId ? { ...p, videoIds: ids } : p);
            savePlaylists(updated);
            return updated;
          });
          
          if (autoplay) {
            setIsLoadingTrack(true);
            playerRef.current.loadVideoById(ids[0]);
          } else {
            playerRef.current.cueVideoById(ids[0]);
          }
          return;
        }
      }
      if (attempts < 50) { // Max 5 seconds
        setTimeout(() => checkPlaylistLoaded(attempts + 1), 100);
      }
    };
    
    setTimeout(() => checkPlaylistLoaded(0), 100);
  };

  const handlePlayPause = () => {
    if (!playerRef.current || activeQueue.length === 0) return;
    if (isPlaying || isLoadingTrack) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
      setIsLoadingTrack(false);
    } else {
      setIsLoadingTrack(true);
      playerRef.current.playVideo();
    }
  };

  const handleNext = () => {
    if (!playerRef.current || activeQueue.length === 0) return;
    setIsLoadingTrack(true);
    const nextIdx = (currentQueueIndex + 1) % activeQueue.length;
    setCurrentQueueIndex(nextIdx);
    const nextId = activeQueue[nextIdx];
    if (nextId) {
      if (trackCache[nextId]) {
        setCurrentTrackInfo({ id: nextId, title: trackCache[nextId].title, author: trackCache[nextId].author });
      } else {
        setCurrentTrackInfo(prev => ({ id: nextId, title: 'Cargando pista...', author: prev.author }));
      }
      playerRef.current.loadVideoById(nextId);
    }
  };

  const handleForcePrev = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!playerRef.current || activeQueue.length === 0) return;
    setIsLoadingTrack(true);
    const prevIdx = currentQueueIndex - 1 >= 0 ? currentQueueIndex - 1 : activeQueue.length - 1;
    setCurrentQueueIndex(prevIdx);
    const prevId = activeQueue[prevIdx];
    if (prevId) {
      if (trackCache[prevId]) {
        setCurrentTrackInfo({ id: prevId, title: trackCache[prevId].title, author: trackCache[prevId].author });
      } else {
        setCurrentTrackInfo(prev => ({ id: prevId, title: 'Cargando pista...', author: prev.author }));
      }
      playerRef.current.loadVideoById(prevId);
    }
  };

  const handlePrev = () => {
    if (!playerRef.current || activeQueue.length === 0) return;
    if (currentTime > 3) {
      playerRef.current.seekTo(0, true);
    } else {
      handleForcePrev();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!playerRef.current) return;
    const seconds = parseFloat(e.target.value);
    setCurrentTime(seconds);
    playerRef.current.seekTo(seconds, true);
  };

  const toggleFavorite = () => {
    const currentId = currentTrackInfo.id;
    if (!currentId) return;
    const isFav = favorites.some(f => f.id === currentId);
    const updated = isFav ? favorites.filter(f => f.id !== currentId) : [...favorites, { id: currentId, title: currentTrackInfo.title, author: currentTrackInfo.author }];
    setFavorites(updated);
    saveFavorites(updated);
  };

  const shuffleArray = <T,>(array: T[]): T[] => {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const handleMixMode = (mode: 'mezclar_lista' | 'randomizar' | 'randomizar_favoritos', playlistId?: string) => {
    if (!playerRef.current) return;
    setIsLoadingTrack(true);

    if (mode === 'randomizar_favoritos') {
      if (favorites.length === 0) {
        setIsLoadingTrack(false);
        alert('Agrega canciones a favoritos para usar esta opción.');
        return;
      }
      const shuffledFavs = shuffleArray(favorites.map(f => f.id));
      setActivePlaylistId('favorites-mix');
      setActiveQueue(shuffledFavs);
      setCurrentQueueIndex(0);
      playerRef.current.loadVideoById(shuffledFavs[0]);
      return;
    }

    if (playlistId) {
      setActivePlaylistId(playlistId);
      playerRef.current.cuePlaylist({ listType: 'playlist', list: playlistId });
      setTimeout(() => {
        const ids = playerRef.current.getPlaylist();
        if (ids && ids.length > 0) {
          const newQueue = mode === 'randomizar' ? shuffleArray(ids) : ids;
          setActiveQueue(newQueue);
          setCurrentQueueIndex(0);
          playerRef.current.loadVideoById(newQueue[0]);
        }
      }, 1000);
    } else {
      if (activeQueue.length === 0) {
        setIsLoadingTrack(false);
        return;
      }
      if (mode === 'mezclar_lista') {
        const played = activeQueue.slice(0, currentQueueIndex + 1);
        const remaining = activeQueue.slice(currentQueueIndex + 1);
        const newQueue = [...played, ...shuffleArray(remaining)];
        setActiveQueue(newQueue);
        setIsLoadingTrack(false);
        // Do not reload video if we just reordered the future tracks
      } else if (mode === 'randomizar') {
        const shuffled = shuffleArray(activeQueue);
        setActiveQueue(shuffled);
        setCurrentQueueIndex(0);
        playerRef.current.loadVideoById(shuffled[0]);
      }
    }
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  const currentFav = currentTrackInfo.id && favorites.some(f => f.id === currentTrackInfo.id);

  const handleContextMenu = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      playlistId: id
    });
  };

  // --- Queue Handlers ---
  const handleQueueRemove = (idx: number) => {
    const newQueue = [...activeQueue];
    newQueue.splice(idx, 1);
    setActiveQueue(newQueue);
    
    if (idx < currentQueueIndex) {
      setCurrentQueueIndex(currentQueueIndex - 1);
    } else if (idx === currentQueueIndex) {
      if (newQueue.length === 0) {
        playerRef.current?.pauseVideo();
        setCurrentTrackInfo({ id: null, title: 'Ninguna pista', author: 'SELECCIONA UNA PLAYLIST' });
      } else {
        const nextToPlay = newQueue[idx] ? idx : idx - 1;
        setCurrentQueueIndex(nextToPlay);
        playerRef.current?.loadVideoById(newQueue[nextToPlay]);
      }
    }
  };

  const handleQueueDragStart = (e: React.DragEvent, idx: number) => {
    setDraggedIndex(idx);
    e.dataTransfer.effectAllowed = "move";
  };
  
  const handleQueueDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  
  const handleQueueDragEnter = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    setDragOverIndex(idx);
  };
  
  const handleQueueDrop = (e: React.DragEvent, dropIdx: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIdx) {
      setDragOverIndex(null);
      setDraggedIndex(null);
      return;
    }
    
    const newQueue = [...activeQueue];
    const draggedItem = newQueue[draggedIndex];
    newQueue.splice(draggedIndex, 1);
    newQueue.splice(dropIdx, 0, draggedItem);
    
    if (currentQueueIndex === draggedIndex) {
      setCurrentQueueIndex(dropIdx);
    } else if (draggedIndex < currentQueueIndex && dropIdx >= currentQueueIndex) {
      setCurrentQueueIndex(currentQueueIndex - 1);
    } else if (draggedIndex > currentQueueIndex && dropIdx <= currentQueueIndex) {
      setCurrentQueueIndex(currentQueueIndex + 1);
    }
    
    setActiveQueue(newQueue);
    setDragOverIndex(null);
    setDraggedIndex(null);
  };

  const handleQueueDragEnd = () => {
    setDragOverIndex(null);
    setDraggedIndex(null);
  };

  const sidebarContent = (
    <div className={`w-14 flex-shrink-0 flex flex-col gap-2 z-10 transition-all duration-300 items-center ${
      sidebarMode === 'tab' 
        ? `mt-8 max-h-[380px] aero-glass py-2 px-1 shadow-sm border border-white/60 ${sidebarPosition === 'left' ? 'rounded-l-2xl border-r-0' : 'rounded-r-2xl border-l-0'}` 
        : 'h-full py-1 overflow-hidden'
    }`}>
      {/* Favoritos */}
      <button 
        onClick={() => handleMixMode('randomizar_favoritos')}
        className={`w-11 h-11 mx-auto aero-button aero-tab-button flex flex-col items-center justify-center p-1 shadow-sm shrink-0 ${activePlaylistId === 'favorites-mix' ? 'ring-2 ring-[#9d4edd]' : ''}`}
        title="Mezcla de Favoritos"
      >
        <Heart className="w-5 h-5" style={{ fill: '#9d4edd', stroke: '#7b2cbf', strokeWidth: 2, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.2))' }} />
        <span className="text-[9px] font-bold mt-0.5 text-[#9d4edd] leading-none">FAVS</span>
      </button>

      <button 
        onClick={() => setShowAddSection(!showAddSection)} 
        className="w-11 h-11 mx-auto aero-button aero-tab-button flex flex-col items-center justify-center p-1 shadow-sm border border-dashed border-[#38b000]/50 shrink-0"
        title="Añadir Playlist"
      >
        <Plus className="w-6 h-6" style={{ stroke: '#38b000', strokeWidth: 3, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.2))' }} />
      </button>

      <div className="w-8 h-px mx-auto bg-white/40 my-0.5 shadow-sm shrink-0"></div>

      <div className="flex-1 overflow-x-hidden overflow-y-auto aero-scrollbar flex flex-col gap-2 px-0 pr-0.5 pb-2 items-center w-full min-h-0">
        {playlists.map(p => (
          <button
            key={p.id}
            className={`w-11 h-11 mx-auto aero-button aero-tab-button flex flex-col items-center justify-center gap-0.5 p-1 relative shrink-0 ${activePlaylistId === p.id ? 'ring-2 ring-[#00b4d8]' : ''}`}
            onClick={() => loadPlaylistData(p.id, true)}
            onContextMenu={(e) => handleContextMenu(e, p.id)}
            title={p.name + "\n(Click derecho para opciones)"}
          >
            <Music className="w-4 h-4 mb-0.5" style={{ stroke: '#00b4d8', strokeWidth: 2.5, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.2))' }} />
            <span className="text-[9px] font-bold truncate w-full text-center px-0.5 leading-none text-[#415a77]">{p.name}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const sidebarElement = sidebarMode === 'tab' && document.getElementById('sidebar-portal-target')
    ? createPortal(sidebarContent, document.getElementById('sidebar-portal-target')!)
    : sidebarContent;

  return (
    <div className={`w-full h-full flex gap-2 p-2 font-sans text-[#0d1b2a] relative min-h-0 ${sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`}>
      
      {sidebarElement}

      {/* Context Menu Flotante */}
      {contextMenu.visible && (
        <div 
          className="fixed aero-glass p-2 z-50 flex flex-col gap-1 shadow-xl border border-white/60 rounded-xl w-48"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={() => { handleMixMode('randomizar', contextMenu.playlistId!); setContextMenu({ visible: false, x: 0, y: 0, playlistId: null }); }} className="w-full flex items-center gap-3 text-left px-3 py-2 rounded-lg hover:bg-white/50 transition-colors font-medium text-sm">
            <Dices className="w-4 h-4" style={{ stroke: '#415a77', strokeWidth: 2.5 }} /> Randomizar
          </button>
          <button onClick={() => { handleMixMode('mezclar_lista', contextMenu.playlistId!); setContextMenu({ visible: false, x: 0, y: 0, playlistId: null }); }} className="w-full flex items-center gap-3 text-left px-3 py-2 rounded-lg hover:bg-white/50 transition-colors font-medium text-sm">
            <Shuffle className="w-4 h-4" style={{ stroke: '#415a77', strokeWidth: 2.5 }} /> Mezclar
          </button>
          <div className="h-px w-full bg-black/10 my-1"></div>
          <button onClick={() => { handleDeletePlaylist(contextMenu.playlistId!); setContextMenu({ visible: false, x: 0, y: 0, playlistId: null }); }} className="w-full flex items-center gap-3 text-left px-3 py-2 rounded-lg hover:bg-white/50 transition-colors font-bold text-sm text-[#e74c3c]">
            <Trash2 className="w-4 h-4" style={{ stroke: '#e74c3c', strokeWidth: 2.5 }} /> Eliminar
          </button>
        </div>
      )}

      {/* Main Panel */}
      <div className="flex-1 flex flex-col gap-2 overflow-hidden relative z-10 min-h-0">
        
        {/* Add Playlist Overlay */}
        {showAddSection && (
          <div className="absolute top-0 left-0 w-full p-3 bg-white/50 backdrop-blur-md border border-white/80 rounded-xl shadow-lg z-20 flex flex-col gap-2">
            <input 
              type="text" 
              placeholder="Pega el enlace de YouTube aquí..." 
              value={playlistUrlInput}
              onChange={(e) => setPlaylistUrlInput(e.target.value)}
              className="text-sm p-2 rounded-lg border border-white/80 bg-white/70 focus:outline-none focus:ring-2 focus:ring-[#00b4d8]"
              autoFocus
            />
            <div className="flex gap-2">
              <button onClick={handleAddPlaylist} className="flex-1 aero-button h-8 text-sm font-bold text-[#0d1b2a]">
                Guardar
              </button>
              <button onClick={() => setShowAddSection(false)} className="px-4 aero-button h-8 text-sm font-bold text-red-700">
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Unified Display and Queue Panel */}
        <div className="flex-1 aero-glass flex flex-col overflow-hidden relative shadow-sm border border-white/60 min-h-0 transition-all duration-300">
          <div className="absolute top-0 left-0 w-full h-1/3 bg-gradient-to-b from-white/60 to-transparent pointer-events-none rounded-t-2xl z-0"></div>

          {/* Display / Info Panel */}
          <div className={`flex flex-col justify-between items-center relative overflow-hidden transition-all duration-300 min-h-0 ${isQueueOpen ? 'h-24 shrink-0 pt-2 pb-1 px-3' : 'flex-1 p-3'}`}>
            
            <div className="w-full text-center flex flex-col items-center shrink-0">
              <MarqueeTitle title={displayedTrackInfo.title} isQueueOpen={isQueueOpen} />
              
              <div className={`${isQueueOpen ? 'text-[10px]' : 'text-xs'} text-[#415a77] font-semibold tracking-wide uppercase truncate w-full text-center relative z-10 transition-all`}>
                {displayedTrackInfo.author}
              </div>
            </div>
            
            {/* CD Element with 3D horizontal flip rotation during track loading */}
            <div className={`transition-all duration-300 overflow-hidden flex justify-center items-center w-full min-h-0 ${isQueueOpen ? 'h-0 opacity-0 my-0' : 'flex-1 my-1.5 opacity-100'}`} style={{ perspective: '1000px' }}>
              <div className={`transition-all duration-300 ${isLoadingTrack ? 'animate-flip-loop' : isRevealing ? 'animate-flip-reveal' : ''}`}>
                <div 
                  className="relative rounded-full overflow-hidden shadow-[0_8px_16px_rgba(0,0,0,0.2)] border-2 border-white/60 cd-spin flex items-center justify-center"
                  style={{
                    width: '130px',
                    height: '130px',
                    animationPlayState: isPlaying ? 'running' : 'paused',
                    background: displayedTrackInfo.id 
                      ? '#ffffff' 
                      : 'conic-gradient(from 0deg at 50% 50%, #c8c8c8 0%, #e6e6e6 15%, #ffd1dc 25%, #d4f0ff 35%, #e6e6e6 50%, #c8c8c8 65%, #e6e6e6 75%, #ffd1dc 85%, #d4f0ff 95%, #c8c8c8 100%)'
                  }}
                >
                  {displayedTrackInfo.id ? (
                    <img src={`https://img.youtube.com/vi/${displayedTrackInfo.id}/mqdefault.jpg`} alt="thumbnail" className="w-full h-full object-cover scale-[1.15]" />
                  ) : (
                  <div className="w-full h-full flex items-center justify-center opacity-40 mix-blend-overlay">
                    <div className="w-20 h-20 rounded-full border border-white/50 absolute"></div>
                    <div className="w-16 h-16 rounded-full border border-white/40 absolute"></div>
                    <Music className="w-8 h-8 text-white" style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))' }} />
                  </div>
                )}
                {/* CD center hole */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-[3px] border-white/80 shadow-inner z-10" style={{ background: 'radial-gradient(circle, transparent 40%, rgba(255,255,255,0.4) 100%)', backdropFilter: 'blur(2px)' }}>
                   <div className="w-2.5 h-2.5 bg-white/20 rounded-full mx-auto mt-1 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]"></div>
                </div>
                {/* Glass overlay for CD look */}
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent pointer-events-none mix-blend-overlay rounded-full" style={{ filter: 'drop-shadow(0 0 4px rgba(255,255,255,0.8))' }}></div>
                {/* CD Rings */}
                <div className="absolute inset-0 rounded-full border border-white/30 pointer-events-none m-1"></div>
                <div className="absolute inset-0 rounded-full border border-white/20 pointer-events-none m-2.5"></div>
                <div className="absolute inset-0 rounded-full border border-white/10 pointer-events-none m-4"></div>
              </div>
              </div>
            </div>

            <div className={`transition-all duration-300 overflow-hidden flex justify-center w-full shrink-0 ${isQueueOpen ? 'h-0 opacity-0' : 'h-7 opacity-100'}`}>
              <AudioVisualizer isPlaying={isPlaying || isLoadingTrack} />
            </div>

            <div className={`flex w-full justify-between items-center px-1 font-semibold text-[11px] z-10 shrink-0 transition-all duration-300 ${isQueueOpen ? 'mt-0.5' : 'mt-1'}`}>
              <span className="bg-white/60 px-1.5 py-0.5 rounded-full shadow-sm">{formatTime(currentTime)}</span>
              <div className="flex-1 mx-2 flex items-center">
                <input 
                  type="range" 
                  min="0" 
                  max={duration || 100} 
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-2"
                />
              </div>
              <span className="bg-white/60 px-1.5 py-0.5 rounded-full shadow-sm">{formatTime(duration)}</span>
            </div>
          </div>

          {/* Queue Tray */}
          <div className={`w-full flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${isQueueOpen ? 'flex-1 opacity-100 p-2' : 'h-0 opacity-0 shrink-0 p-0 m-0'}`}>
            <div className="flex justify-between items-center mb-2 px-2 shrink-0">
              <span className="font-bold text-[#0d1b2a] text-sm flex items-center gap-2">
                <ListVideo className="w-4 h-4 text-[#00b4d8]" /> Fila de Reproducción
              </span>
              <span className="text-[10px] text-[#415a77] font-bold bg-white/40 px-2 py-0.5 rounded-full">{activeQueue.length} pistas</span>
            </div>
            <div className="flex-1 overflow-y-auto aero-scrollbar pr-1 flex flex-col">
              {activeQueue.map((id, index) => (
                <QueueItem 
                  key={`${id}-${index}`} 
                  videoId={id} 
                  index={index} 
                  isPlaying={index === currentQueueIndex}
                  onClick={(i: number) => {
                    setCurrentQueueIndex(i);
                    setIsLoadingTrack(true);
                    const targetId = activeQueue[i];
                    if (targetId) {
                      if (trackCache[targetId]) {
                        setCurrentTrackInfo({ id: targetId, title: trackCache[targetId].title, author: trackCache[targetId].author });
                      } else {
                        setCurrentTrackInfo(prev => ({ id: targetId, title: 'Cargando pista...', author: prev.author }));
                      }
                      playerRef.current?.loadVideoById(targetId);
                    }
                  }}
                  onRemove={handleQueueRemove}
                  onDragStart={handleQueueDragStart}
                  onDragOver={handleQueueDragOver}
                  onDragEnter={handleQueueDragEnter}
                  onDrop={handleQueueDrop}
                  onDragEnd={handleQueueDragEnd}
                />
              ))}
              {activeQueue.length === 0 && <div className="text-center text-[#415a77] mt-10 text-sm font-semibold">No hay pistas en la fila</div>}
            </div>
          </div>

          {/* Queue Toggle Bar */}
          <div 
            onClick={() => setIsQueueOpen(!isQueueOpen)}
            className="h-5 w-full shrink-0 flex justify-center items-center cursor-pointer hover:bg-white/20 transition-colors group relative z-20 border-t border-white/20"
            title={isQueueOpen ? "Ocultar Fila" : "Ver Fila"}
          >
            <div className="w-10 h-1 bg-[#415a77]/30 rounded-full group-hover:bg-[#415a77]/60 transition-colors"></div>
          </div>
        </div>

        {/* Controls Panel */}
        <div className="h-[88px] aero-glass p-2 flex justify-between items-center relative shadow-sm border border-white/60 px-3 shrink-0">
          <div className="absolute top-0 left-0 w-full h-1/3 bg-gradient-to-b from-white/40 to-transparent pointer-events-none rounded-t-2xl"></div>
          
          <div className="flex justify-center items-center gap-1.5 w-full relative z-10">
            <button 
              onClick={toggleFavorite}
              disabled={!currentTrackInfo.id}
              className={`w-9 h-9 aero-button aero-circle-button ${currentFav ? 'opacity-100 drop-shadow-[0_0_8px_rgba(255,10,84,0.6)]' : 'opacity-60 saturate-50 hover:opacity-80'}`}
              title="Favorito"
            >
              <Heart className="w-4 h-4 relative z-10" style={{ fill: currentFav ? '#ff0a54' : 'none', stroke: '#ff0a54', strokeWidth: 2, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.3))' }} />
            </button>
          
            <button onClick={handlePrev} onContextMenu={handleForcePrev} className="w-11 h-11 aero-button aero-circle-button" title="Anterior (Clic derecho para saltar obligatoriamente)">
              <SkipBack className="w-5 h-5 relative z-10" style={{ fill: '#00b4d8', stroke: '#0090a8', strokeWidth: 1, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.3))' }} />
            </button>

            <button onClick={handlePlayPause} className="w-14 h-14 aero-button aero-circle-button" title="Reproducir/Pausar">
              {(isPlaying || isLoadingTrack)
                ? <Pause className="w-7 h-7 relative z-10" style={{ fill: '#38b000', stroke: '#2d8f00', strokeWidth: 1, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))' }} /> 
                : <Play className="w-7 h-7 ml-0.5 relative z-10" style={{ fill: '#38b000', stroke: '#2d8f00', strokeWidth: 1, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))' }} />}
            </button>

            <button onClick={handleNext} className="w-11 h-11 aero-button aero-circle-button" title="Siguiente">
              <SkipForward className="w-5 h-5 relative z-10" style={{ fill: '#00b4d8', stroke: '#0090a8', strokeWidth: 1, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.3))' }} />
            </button>

            <div className="group relative flex items-center justify-center">
              <div className="w-9 h-9 flex items-center justify-center aero-button aero-circle-button cursor-pointer">
                <Volume2 className="w-4 h-4 relative z-10" style={{ stroke: '#415a77', strokeWidth: 2.5, filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.3))' }} />
              </div>
              
              <div className="absolute bottom-full right-0 hidden group-hover:flex items-center z-50 pb-2">
                <div className="aero-glass p-2.5 w-28 rounded-full shadow-lg flex items-center">
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={volume} 
                    onChange={(e) => setVolume(parseInt(e.target.value))} 
                    className="w-full h-2"
                  />
                </div>
              </div>
            </div>
          </div>
          
        </div>
      </div>

      {/* Hidden YouTube IFrame Player */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px', width: '1px', height: '1px', opacity: 0, overflow: 'hidden' }}>
        <div id="yt-player-element" />
      </div>

    </div>
  );
};
