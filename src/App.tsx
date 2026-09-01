import { MusicPlayer } from './components/MusicPlayer';
import React from 'react';
import { Settings, Minus, X } from 'lucide-react';
import popSfx from './assets/pop.mp3';

const SvgDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }}>
    <defs>
      <linearGradient id="glossy-cyan" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="30%" stopColor="#a7ffeb" />
        <stop offset="100%" stopColor="#00b4d8" />
      </linearGradient>
      <linearGradient id="glossy-green" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="40%" stopColor="#9ef01a" />
        <stop offset="100%" stopColor="#38b000" />
      </linearGradient>
      <linearGradient id="glossy-red" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffb3c6" />
        <stop offset="40%" stopColor="#ff0a54" />
        <stop offset="100%" stopColor="#800f2f" />
      </linearGradient>
      <linearGradient id="glossy-gray" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="40%" stopColor="#b0c4de" />
        <stop offset="100%" stopColor="#415a77" />
      </linearGradient>
    </defs>
  </svg>
);

// Generamos burbujas aleatorias para el fondo
const Bubbles = () => {
  const bubbles = Array.from({ length: 30 }).map((_, i) => {
    const size = Math.random() * 60 + 20; // 20px to 80px
    const left = Math.random() * 100;
    const animationDuration = Math.random() * 12 + 10; // 10s to 22s
    const animationDelay = Math.random() * -22; // Start at different points in the animation

    return (
      <div
        key={i}
        className="bubble"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          left: `${left}%`,
          animationDuration: `${animationDuration}s`,
          animationDelay: `${animationDelay}s`,
        }}
      />
    );
  });

  return <div className="bubbles-container">{bubbles}</div>;
};

const IceEffect = () => (
  <div className="ice-container">
    <div className="ice-shard"></div>
    <div className="ice-shard"></div>
    <div className="ice-shard"></div>
    <div className="ice-shard"></div>
    <div className="ice-shard"></div>
  </div>
);

const PoolEffect = () => (
  <div className="pool-container">
    <svg width="0" height="0" style={{ position: 'absolute' }}>
      <filter id="water-filter">
        <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" result="noise">
          <animate attributeName="baseFrequency" values="0.015;0.025;0.015" dur="15s" repeatCount="indefinite" />
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="30" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
    <div className="pool-water"></div>
    <div className="pool-caustics"></div>
  </div>
);

const bgEffects = [
  { id: 'none', label: 'Nada' },
  { id: 'bubbles', label: 'Burbujas' },
  { id: 'ice', label: 'Hielo' },
  { id: 'pool', label: 'Piscina' }
];

// Preload the audio for instant playback
const popAudio = new Audio(popSfx);
popAudio.volume = 0.5;

const themeColors = [
  { id: 'vista-grey', label: 'Vista Gris', rgb: '165, 185, 200', hex: '#a5b9c8' },
  { id: 'vista-dark', label: 'Aero Oscuro', rgb: '45, 55, 65', hex: '#2d3741' },
  { id: 'mint', label: 'Menta', rgb: '167, 255, 235', hex: '#a7ffeb' },
  { id: 'blue', label: 'Cielo', rgb: '162, 217, 255', hex: '#a2d9ff' },
  { id: 'pink', label: 'Rosa', rgb: '255, 179, 217', hex: '#ffb3d9' },
  { id: 'purple', label: 'Morado', rgb: '217, 179, 255', hex: '#d9b3ff' }
];

function App() {
  const [sidebarPosition, setSidebarPosition] = React.useState<'left' | 'right'>('left');
  const [sidebarMode, setSidebarMode] = React.useState<'full' | 'tab'>('full');
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [displays, setDisplays] = React.useState<{id: number, label: string}[]>([]);
  const [defaultDisplayId, setDefaultDisplayId] = React.useState<number | null>(null);
  const [transparency, setTransparency] = React.useState(0.35);
  const [themeColor, setThemeColor] = React.useState(themeColors[0]);
  const [frameStyle, setFrameStyle] = React.useState<'vista' | 'frutiger' | 'frosted'>('vista');
  const [alwaysOnTop, setAlwaysOnTop] = React.useState(false);
  const [bgEffect, setBgEffect] = React.useState('bubbles');

  React.useEffect(() => {
    // Load initial settings
    const loadSettings = async () => {
      if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
        const store = await (window as any).electronAPI.store.get('proyer_monitor_settings');
        if (store && store.defaultDisplayId) {
          setDefaultDisplayId(store.defaultDisplayId);
        }
        
        const side = await (window as any).electronAPI.store.get('proyer_sidebar_pos');
        if (side) setSidebarPosition(side);
        
        const sMode = await (window as any).electronAPI.store.get('proyer_sidebar_mode');
        if (sMode) setSidebarMode(sMode);
        
        const transp = await (window as any).electronAPI.store.get('proyer_transparency');
        if (transp !== undefined) setTransparency(transp);
        
        const fStyle = await (window as any).electronAPI.store.get('proyer_frame_style');
        if (fStyle) setFrameStyle(fStyle);

        const aot = await (window as any).electronAPI.store.get('proyer_always_on_top');
        if (aot !== undefined) setAlwaysOnTop(aot);

        const tColorId = await (window as any).electronAPI.store.get('proyer_theme_color');
        if (tColorId) {
          const found = themeColors.find(c => c.id === tColorId);
          if (found) setThemeColor(found);
        }

        const effect = await (window as any).electronAPI.store.get('proyer_bg_effect');
        if (effect) setBgEffect(effect);
        
        const disp = await (window as any).electronAPI.getDisplays();
        if (disp) setDisplays(disp);
      }
    };
    loadSettings();
    
    const handleClickOutside = () => setSettingsOpen(false);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleMinimize = () => {
    popAudio.currentTime = 0;
    popAudio.play().catch(() => {});
    // @ts-ignore
    window.electronAPI?.minimizeWindow();
  };

  const handleClose = () => {
    // @ts-ignore
    window.electronAPI?.closeWindow();
  };

  const toggleSidebar = async (pos: 'left' | 'right') => {
    setSidebarPosition(pos);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_sidebar_pos', pos);
    }
  };
  
  const toggleSidebarMode = async (mode: 'full' | 'tab') => {
    setSidebarMode(mode);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_sidebar_mode', mode);
    }
  };
  
  const handleSetDisplay = async (id: number) => {
    setDefaultDisplayId(id);
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      if ((window as any).electronAPI.store) {
        const store = (await (window as any).electronAPI.store.get('proyer_monitor_settings')) || { positions: {} };
        store.defaultDisplayId = id;
        await (window as any).electronAPI.store.set('proyer_monitor_settings', store);
      }
      if ((window as any).electronAPI.moveToDisplay) {
        (window as any).electronAPI.moveToDisplay(id);
      }
    }
  };

  const handleAlwaysOnTopToggle = (val: boolean) => {
    setAlwaysOnTop(val);
    if (typeof window !== 'undefined' && (window as any).electronAPI) {
      if ((window as any).electronAPI.setAlwaysOnTop) {
        (window as any).electronAPI.setAlwaysOnTop(val);
      }
      if ((window as any).electronAPI.store) {
        (window as any).electronAPI.store.set('proyer_always_on_top', val);
      }
    }
  };

  const handleFrameStyleChange = async (style: 'vista' | 'frutiger' | 'frosted') => {
    setFrameStyle(style);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_frame_style', style);
    }
  };

  const handleTransparencyChange = async (val: number) => {
    setTransparency(val);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_transparency', val);
    }
  };

  const handleColorChange = async (color: typeof themeColors[0]) => {
    setThemeColor(color);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_theme_color', color.id);
    }
  };

  const handleBgEffectChange = async (effectId: string) => {
    setBgEffect(effectId);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      await (window as any).electronAPI.store.set('proyer_bg_effect', effectId);
    }
  };

  return (
    <div 
      className={`flex w-full h-full relative ${sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'}`} 
      style={{ 
        WebkitAppRegion: 'drag', 
        background: 'transparent',
      } as React.CSSProperties}
    >
      {/* Space reserved for the sidebar tab to stick out into (always in DOM for portal) */}
      <div 
        id="sidebar-portal-target" 
        className={`flex-shrink-0 relative transition-all duration-300 ${sidebarMode === 'tab' ? 'w-16' : 'w-0'}`} 
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      />

      <div 
        className={`flex-1 flex flex-col relative h-full min-w-0 min-h-0 app-main-body ${
          frameStyle === 'vista' ? 'app-frame-vista' : frameStyle === 'frosted' ? 'app-frame-frosted' : 'app-frame-frutiger'
        }`}
        style={{ backgroundColor: `rgba(${themeColor.rgb}, ${transparency})` }}
      >
        <SvgDefs />
        {bgEffect === 'bubbles' && <Bubbles />}
        {bgEffect === 'ice' && <IceEffect />}
        {bgEffect === 'pool' && <PoolEffect />}
        <main className="flex-1 flex flex-col justify-start relative z-10 h-full min-h-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          
          {/* Title bar with Vista Glass effect */}
        <div 
          className={`w-full h-10 flex justify-between items-center px-4 relative shadow-sm z-20 border-b border-white/40 ${
            frameStyle === 'vista' ? 'vista-titlebar' : ''
          }`}
          style={{ 
            WebkitAppRegion: 'drag',
            background: frameStyle === 'vista'
              ? undefined
              : 'linear-gradient(to bottom, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0.3) 48%, rgba(200,230,255,0.4) 50%, rgba(100,200,255,0.2) 100%)',
            boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.9), 0 2px 4px rgba(0,0,0,0.1)'
          } as React.CSSProperties}
        >
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-gradient-to-br from-[#a7ffeb] to-[#00b4d8] shadow-sm border border-white/60"></div>
            <span className="font-sans font-bold text-sm text-[#0d1b2a] tracking-wide" style={{ textShadow: '0 1px 2px rgba(255,255,255,0.8)' }}>
              Frutiger Player
            </span>
          </div>
          
          <div className="flex gap-2 relative" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <button 
              onClick={(e) => { e.stopPropagation(); setSettingsOpen(!settingsOpen); }} 
              className="skeuo-window-btn skeuo-settings-btn" 
              title="Ajustes de Personalización"
            >
              <Settings className="w-3.5 h-3.5" style={{ stroke: '#fff', strokeWidth: 3, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.4))', position: 'relative', zIndex: 2 }} />
            </button>
            <button onClick={handleMinimize} className="skeuo-window-btn skeuo-minimize-btn" title="Minimizar">
              <Minus className="w-3.5 h-3.5" style={{ stroke: '#fff', strokeWidth: 3, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.4))', position: 'relative', zIndex: 2 }} />
            </button>
            <button onClick={handleClose} className="skeuo-window-btn skeuo-close-btn" title="Cerrar">
              <X className="w-3.5 h-3.5" style={{ stroke: '#fff', strokeWidth: 3, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.4))', position: 'relative', zIndex: 2 }} />
            </button>
            
            {/* Settings Popover */}
            {settingsOpen && (
              <div 
                className="absolute top-8 right-0 aero-glass p-3 z-50 flex flex-col gap-2.5 shadow-2xl border border-white/70 rounded-2xl w-56 font-sans max-h-[460px] overflow-y-auto aero-scrollbar"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Always on Top */}
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1">Prioridad de Ventana</div>
                <div className="flex gap-1.5">
                  <button 
                    onClick={() => handleAlwaysOnTopToggle(false)} 
                    className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold transition-all ${!alwaysOnTop ? 'bg-[#00b4d8] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                  >
                    Normal
                  </button>
                  <button 
                    onClick={() => handleAlwaysOnTopToggle(true)} 
                    className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold transition-all ${alwaysOnTop ? 'bg-[#38b000] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                  >
                    Al frente
                  </button>
                </div>

                {/* Estilo de Marco */}
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Estilo de Marco</div>
                <div className="grid grid-cols-3 gap-1">
                  <button 
                    onClick={() => handleFrameStyleChange('vista')} 
                    className={`p-1 rounded-lg border border-white/40 text-[11px] font-semibold transition-all ${frameStyle === 'vista' ? 'bg-[#415a77] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    title="Marco gris translúcido estilo Windows Vista Aero"
                  >
                    Vista
                  </button>
                  <button 
                    onClick={() => handleFrameStyleChange('frutiger')} 
                    className={`p-1 rounded-lg border border-white/40 text-[11px] font-semibold transition-all ${frameStyle === 'frutiger' ? 'bg-[#00b4d8] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    title="Marco Aqua Frutiger"
                  >
                    Frutiger
                  </button>
                  <button 
                    onClick={() => handleFrameStyleChange('frosted')} 
                    className={`p-1 rounded-lg border border-white/40 text-[11px] font-semibold transition-all ${frameStyle === 'frosted' ? 'bg-[#38b000] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    title="Vidrio transparente escarchado"
                  >
                    Glaseado
                  </button>
                </div>

                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Barra de Playlists</div>
                <div className="flex gap-1.5">
                  <button onClick={() => toggleSidebar('left')} className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold ${sidebarPosition === 'left' ? 'bg-[#00b4d8] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Izq.</button>
                  <button onClick={() => toggleSidebar('right')} className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold ${sidebarPosition === 'right' ? 'bg-[#00b4d8] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Der.</button>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => toggleSidebarMode('full')} className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold ${sidebarMode === 'full' ? 'bg-[#38b000] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Completa</button>
                  <button onClick={() => toggleSidebarMode('tab')} className={`flex-1 p-1 rounded-lg border border-white/40 text-xs font-semibold ${sidebarMode === 'tab' ? 'bg-[#38b000] text-white shadow-inner font-bold' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Pestaña</button>
                </div>
                
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Monitor por Defecto</div>
                <div className="flex flex-col gap-1">
                  {displays.map(disp => (
                    <button 
                      key={disp.id}
                      onClick={() => handleSetDisplay(disp.id)} 
                      className={`w-full text-left px-2 py-1 rounded-lg border border-white/40 text-xs font-semibold transition-colors ${defaultDisplayId === disp.id ? 'bg-[#38b000] text-white shadow-inner' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    >
                      {disp.label} {defaultDisplayId === disp.id ? '(Activo)' : ''}
                    </button>
                  ))}
                  {displays.length === 0 && <span className="text-xs text-[#415a77]">Cargando...</span>}
                </div>
                
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Transparencia</div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#415a77] font-semibold">Claro</span>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.01" 
                    value={transparency} 
                    onChange={(e) => handleTransparencyChange(parseFloat(e.target.value))}
                    className="w-full flex-1"
                  />
                  <span className="text-[11px] text-[#415a77] font-semibold">Sólido</span>
                </div>

                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Tinte de Cristal</div>
                <div className="flex gap-1.5 justify-between mt-1 px-1">
                  {themeColors.map(c => (
                    <button
                      key={c.id}
                      onClick={() => handleColorChange(c)}
                      title={c.label}
                      className="w-6 h-6 rounded-full border shadow-sm transition-transform hover:scale-110"
                      style={{ 
                        backgroundColor: c.hex,
                        borderColor: themeColor.id === c.id ? '#0d1b2a' : 'rgba(255,255,255,0.8)',
                        boxShadow: themeColor.id === c.id ? '0 0 0 2px rgba(0, 180, 216, 0.4)' : 'inset 0 1px 2px rgba(255,255,255,0.6)',
                        transform: themeColor.id === c.id ? 'scale(1.15)' : 'scale(1)'
                      }}
                    />
                  ))}
                </div>

                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Efectos Dinámicos</div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {bgEffects.map(ef => (
                    <button
                      key={ef.id}
                      onClick={() => handleBgEffectChange(ef.id)}
                      className={`flex-1 p-1 rounded-lg border border-white/40 text-[10px] font-semibold transition-colors ${bgEffect === ef.id ? 'bg-[#38b000] text-white shadow-inner' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    >
                      {ef.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex-1 overflow-hidden relative min-h-0">
          <MusicPlayer sidebarPosition={sidebarPosition} sidebarMode={sidebarMode} />
        </div>
        </main>
      </div>
    </div>
  );
}

export default App;
