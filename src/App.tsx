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
  const bubbles = Array.from({ length: 15 }).map((_, i) => {
    const size = Math.random() * 60 + 20; // 20px to 80px
    const left = Math.random() * 100;
    const animationDuration = Math.random() * 10 + 10; // 10s to 20s
    const animationDelay = Math.random() * 5; // 0s to 5s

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

// Preload the audio for instant playback
const popAudio = new Audio(popSfx);
popAudio.volume = 0.5;

const themeColors = [
  { id: 'mint', label: 'Menta', rgb: '167, 255, 235', hex: '#a7ffeb' },
  { id: 'blue', label: 'Cielo', rgb: '162, 217, 255', hex: '#a2d9ff' },
  { id: 'pink', label: 'Rosa', rgb: '255, 179, 217', hex: '#ffb3d9' },
  { id: 'purple', label: 'Morado', rgb: '217, 179, 255', hex: '#d9b3ff' },
  { id: 'dark', label: 'Oscuro', rgb: '40, 40, 40', hex: '#282828' }
];

function App() {
  const [sidebarPosition, setSidebarPosition] = React.useState<'left' | 'right'>('left');
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [displays, setDisplays] = React.useState<{id: number, label: string}[]>([]);
  const [defaultDisplayId, setDefaultDisplayId] = React.useState<number | null>(null);
  const [transparency, setTransparency] = React.useState(0);
  const [themeColor, setThemeColor] = React.useState(themeColors[0]);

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
        
        const transp = await (window as any).electronAPI.store.get('proyer_transparency');
        if (transp !== undefined) setTransparency(transp);
        
        const tColorId = await (window as any).electronAPI.store.get('proyer_theme_color');
        if (tColorId) {
          const found = themeColors.find(c => c.id === tColorId);
          if (found) setThemeColor(found);
        }
        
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
  
  const handleSetDisplay = async (id: number) => {
    setDefaultDisplayId(id);
    if (typeof window !== 'undefined' && (window as any).electronAPI?.store) {
      const store = (await (window as any).electronAPI.store.get('proyer_monitor_settings')) || { positions: {} };
      store.defaultDisplayId = id;
      await (window as any).electronAPI.store.set('proyer_monitor_settings', store);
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

  return (
    <div 
      className="flex flex-col relative w-full h-full" 
      style={{ 
        WebkitAppRegion: 'drag', 
        backgroundColor: `rgba(${themeColor.rgb}, ${transparency})`,
        height: '100vh',
      } as React.CSSProperties}
    >
      <SvgDefs />
      <Bubbles />
      <main className="flex-1 flex flex-col justify-start relative z-10 h-full" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        
        {/* Title bar with Vista Glass effect */}
        <div 
          className="w-full h-10 flex justify-between items-center px-4 relative shadow-sm z-20 border-b border-white/40"
          style={{ 
            WebkitAppRegion: 'drag',
            background: 'linear-gradient(to bottom, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0.3) 48%, rgba(200,230,255,0.4) 50%, rgba(100,200,255,0.2) 100%)',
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
              title="Ajustes"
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
                className="absolute top-8 right-16 aero-glass p-3 z-50 flex flex-col gap-3 shadow-xl border border-white/60 rounded-xl w-48 font-sans"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1">Ubicación Barras</div>
                <div className="flex gap-2">
                  <button onClick={() => toggleSidebar('left')} className={`flex-1 p-1 rounded border border-white/40 text-xs font-semibold ${sidebarPosition === 'left' ? 'bg-[#00b4d8] text-white shadow-inner' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Izq.</button>
                  <button onClick={() => toggleSidebar('right')} className={`flex-1 p-1 rounded border border-white/40 text-xs font-semibold ${sidebarPosition === 'right' ? 'bg-[#00b4d8] text-white shadow-inner' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}>Der.</button>
                </div>
                
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Monitor por Defecto</div>
                <div className="flex flex-col gap-1">
                  {displays.map(disp => (
                    <button 
                      key={disp.id}
                      onClick={() => handleSetDisplay(disp.id)} 
                      className={`w-full text-left px-2 py-1 rounded border border-white/40 text-xs font-semibold transition-colors ${defaultDisplayId === disp.id ? 'bg-[#38b000] text-white shadow-inner' : 'bg-white/50 text-[#415a77] hover:bg-white/70'}`}
                    >
                      {disp.label} {defaultDisplayId === disp.id ? '(Activo)' : ''}
                    </button>
                  ))}
                  {displays.length === 0 && <span className="text-xs text-[#415a77]">Cargando...</span>}
                </div>
                
                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Transparencia</div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#415a77] font-semibold">Claro</span>
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.01" 
                    value={transparency} 
                    onChange={(e) => handleTransparencyChange(parseFloat(e.target.value))}
                    className="w-full flex-1"
                  />
                  <span className="text-xs text-[#415a77] font-semibold">Sólido</span>
                </div>

                <div className="text-xs font-bold text-[#415a77] uppercase tracking-wide border-b border-black/10 pb-1 mt-1">Color de Fondo</div>
                <div className="flex gap-2 justify-between mt-1">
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
              </div>
            )}
          </div>
        </div>
        
        <div className="flex-1 overflow-hidden relative">
          <MusicPlayer sidebarPosition={sidebarPosition} />
        </div>
      </main>
    </div>
  );
}

export default App;
