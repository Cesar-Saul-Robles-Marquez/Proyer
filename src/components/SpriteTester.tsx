import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, ZoomIn, Info, Settings, Eye, Sliders, Image as ImageIcon } from 'lucide-react';

// Scale2X Algorithm implementation for Pixel Art enhancement
const runScale2x = (srcData: ImageData): ImageData => {
  const sw = srcData.width;
  const sh = srcData.height;
  const src = srcData.data;
  
  const dw = sw * 2;
  const dh = sh * 2;
  const dest = new Uint8ClampedArray(dw * dh * 4);
  
  const getPixel = (x: number, y: number): [number, number, number, number] => {
    const rx = Math.max(0, Math.min(sw - 1, x));
    const ry = Math.max(0, Math.min(sh - 1, y));
    const idx = (ry * sw + rx) * 4;
    return [src[idx], src[idx + 1], src[idx + 2], src[idx + 3]];
  };
  
  const equals = (p1: [number, number, number, number], p2: [number, number, number, number]) => {
    return p1[0] === p2[0] && p1[1] === p2[1] && p1[2] === p2[2] && p1[3] === p2[3];
  };
  
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const P = getPixel(x, y);
      const A = getPixel(x, y - 1);
      const C = getPixel(x - 1, y);
      const D = getPixel(x + 1, y);
      const B = getPixel(x, y + 1);
      
      let p1 = P, p2 = P, p3 = P, p4 = P;
      
      if (!equals(C, D) && !equals(A, B)) {
        if (equals(A, C)) p1 = A;
        if (equals(A, D)) p2 = D;
        if (equals(B, C)) p3 = C;
        if (equals(B, D)) p4 = D;
      }
      
      const writePixel = (dx: number, dy: number, p: [number, number, number, number]) => {
        const idx = (dy * dw + dx) * 4;
        dest[idx] = p[0];
        dest[idx + 1] = p[1];
        dest[idx + 2] = p[2];
        dest[idx + 3] = p[3];
      };
      
      writePixel(x * 2, y * 2, p1);
      writePixel(x * 2 + 1, y * 2, p2);
      writePixel(x * 2, y * 2 + 1, p3);
      writePixel(x * 2 + 1, y * 2 + 1, p4);
    }
  }
  
  return new ImageData(dest, dw, dh);
};

export const SpriteTester: React.FC = () => {
  // Sprite Sheet Options
  const [spriteUrl, setSpriteUrl] = useState<string>('/resources/SpriteSheets/cassette.png');
  const [imgWidth, setImgWidth] = useState<number>(0);
  const [imgHeight, setImgHeight] = useState<number>(0);
  
  // Grid/Frame Config
  const [frameWidth, setFrameWidth] = useState<number>(34);
  const [frameHeight, setFrameHeight] = useState<number>(34);
  const [cols, setCols] = useState<number>(12);
  const [rows, setRows] = useState<number>(9);
  
  // Animation State
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [fps, setFps] = useState<number>(8);
  const [startFrame, setStartFrame] = useState<number>(0);
  const [endFrame, setEndFrame] = useState<number>(11); // Standard row is 12 frames (0 to 11)
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  
  // Zoom & Upscale View Configuration
  const [zoomFactor, setZoomFactor] = useState<number>(200); // in percent: 100, 200, 400
  const [magnifierScale, setMagnifierScale] = useState<number>(10);
  
  // Canvas References
  const imgRef = useRef<HTMLImageElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bilinearCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const nearestCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const enhancedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Magnifying glass / Loupe state
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredCanvasType, setHoveredCanvasType] = useState<'bilinear' | 'nearest' | 'enhanced' | null>(null);

  // Load Image and Auto-detect Dimensions
  useEffect(() => {
    const img = new Image();
    img.src = spriteUrl;
    img.onload = () => {
      setImgWidth(img.width);
      setImgHeight(img.height);
      
      // Attempt smart presets based on size:
      // cassette.png is 408x306
      if (img.width === 408 && img.height === 306) {
        setFrameWidth(34);
        setFrameHeight(34);
        setCols(12);
        setRows(9);
        setStartFrame(0);
        setEndFrame(11); // cassette tape spinning animation is likely 12 frames
      } else {
        // Fallback default
        const guessSize = 32;
        setFrameWidth(guessSize);
        setFrameHeight(guessSize);
        const computedCols = Math.floor(img.width / guessSize);
        const computedRows = Math.floor(img.height / guessSize);
        setCols(computedCols || 1);
        setRows(computedRows || 1);
        setStartFrame(0);
        setEndFrame(Math.min(9, (computedCols * computedRows) - 1));
      }
    };
    imgRef.current = img;
  }, [spriteUrl]);

  // Handle animation loop tick
  useEffect(() => {
    if (!isPlaying) return;
    
    const interval = 1000 / fps;
    const timer = setInterval(() => {
      setCurrentFrame((prev) => {
        if (prev < startFrame || prev >= endFrame) {
          return startFrame;
        }
        return prev + 1;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [isPlaying, fps, startFrame, endFrame]);

  // Sync rows and columns when width/height change
  useEffect(() => {
    if (imgWidth && frameWidth) {
      setCols(Math.floor(imgWidth / frameWidth));
    }
  }, [imgWidth, frameWidth]);

  useEffect(() => {
    if (imgHeight && frameHeight) {
      setRows(Math.floor(imgHeight / frameHeight));
    }
  }, [imgHeight, frameHeight]);

  // Max frames check
  const maxFrames = Math.max(1, cols * rows);

  // Redraw canvases on state change
  useEffect(() => {
    if (!imgRef.current || imgWidth === 0) return;
    
    // 1. Draw source (1x) frame
    const sourceCanvas = sourceCanvasRef.current;
    if (!sourceCanvas) return;
    const sCtx = sourceCanvas.getContext('2d');
    if (!sCtx) return;
    
    // Calculate current frame coords
    const frameIndex = currentFrame % maxFrames;
    const col = frameIndex % cols;
    const row = Math.floor(frameIndex / cols);
    const sx = col * frameWidth;
    const sy = row * frameHeight;
    
    sourceCanvas.width = frameWidth;
    sourceCanvas.height = frameHeight;
    sCtx.clearRect(0, 0, frameWidth, frameHeight);
    sCtx.drawImage(
      imgRef.current,
      sx, sy, frameWidth, frameHeight,
      0, 0, frameWidth, frameHeight
    );
    
    // Obtain image data of the original frame for enhancement algorithms
    const originalFrameData = sCtx.getImageData(0, 0, frameWidth, frameHeight);
    
    // 2. Draw Bilinear View (Smooth Scaling)
    const bCanvas = bilinearCanvasRef.current;
    if (bCanvas) {
      const bCtx = bCanvas.getContext('2d');
      if (bCtx) {
        const destW = frameWidth * (zoomFactor / 100);
        const destH = frameHeight * (zoomFactor / 100);
        bCanvas.width = destW;
        bCanvas.height = destH;
        bCtx.clearRect(0, 0, destW, destH);
        
        bCtx.imageSmoothingEnabled = true;
        bCtx.imageSmoothingQuality = 'high';
        bCtx.drawImage(sourceCanvas, 0, 0, frameWidth, frameHeight, 0, 0, destW, destH);
      }
    }
    
    // 3. Draw Nearest Neighbor (Crisp Scaling)
    const nCanvas = nearestCanvasRef.current;
    if (nCanvas) {
      const nCtx = nCanvas.getContext('2d');
      if (nCtx) {
        const destW = frameWidth * (zoomFactor / 100);
        const destH = frameHeight * (zoomFactor / 100);
        nCanvas.width = destW;
        nCanvas.height = destH;
        nCtx.clearRect(0, 0, destW, destH);
        
        nCtx.imageSmoothingEnabled = false;
        nCtx.drawImage(sourceCanvas, 0, 0, frameWidth, frameHeight, 0, 0, destW, destH);
      }
    }

    // 4. Draw EPX / Scale2x / Scale4x Enhanced View
    const eCanvas = enhancedCanvasRef.current;
    if (eCanvas) {
      const eCtx = eCanvas.getContext('2d');
      if (eCtx) {
        const destW = frameWidth * (zoomFactor / 100);
        const destH = frameHeight * (zoomFactor / 100);
        eCanvas.width = destW;
        eCanvas.height = destH;
        eCtx.clearRect(0, 0, destW, destH);
        
        // Generate Scale2x
        let enhancedData = runScale2x(originalFrameData);
        
        // If zoom is 400%, run it again to make it Scale4x
        if (zoomFactor >= 400) {
          enhancedData = runScale2x(enhancedData);
        }
        
        // Draw the upscaled data to a temporary offscreen canvas
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = enhancedData.width;
        tempCanvas.height = enhancedData.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (tempCtx) {
          tempCtx.putImageData(enhancedData, 0, 0);
          
          // Draw to the main enhanced canvas with interpolation turned off
          eCtx.imageSmoothingEnabled = false;
          eCtx.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, destW, destH);
        }
      }
    }

    // 5. Draw Sprite Sheet Map with current frame highlighted
    const sheetCanvas = sheetCanvasRef.current;
    if (sheetCanvas) {
      const shCtx = sheetCanvas.getContext('2d');
      if (shCtx) {
        sheetCanvas.width = imgWidth;
        sheetCanvas.height = imgHeight;
        shCtx.clearRect(0, 0, imgWidth, imgHeight);
        
        // Draw sheet
        shCtx.drawImage(imgRef.current, 0, 0);
        
        // Draw grid
        shCtx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        shCtx.lineWidth = 1;
        for (let c = 0; c <= cols; c++) {
          shCtx.beginPath();
          shCtx.moveTo(c * frameWidth, 0);
          shCtx.lineTo(c * frameWidth, imgHeight);
          shCtx.stroke();
        }
        for (let r = 0; r <= rows; r++) {
          shCtx.beginPath();
          shCtx.moveTo(0, r * frameHeight);
          shCtx.lineTo(imgWidth, r * frameHeight);
          shCtx.stroke();
        }
        
        // Highlight active frame
        const activeCol = frameIndex % cols;
        const activeRow = Math.floor(frameIndex / cols);
        shCtx.fillStyle = 'rgba(0, 240, 255, 0.3)';
        shCtx.fillRect(activeCol * frameWidth, activeRow * frameHeight, frameWidth, frameHeight);
        shCtx.strokeStyle = 'var(--accent-cyan)';
        shCtx.lineWidth = 2;
        shCtx.strokeRect(activeCol * frameWidth, activeRow * frameHeight, frameWidth, frameHeight);
      }
    }

  }, [currentFrame, frameWidth, frameHeight, zoomFactor, cols, rows, imgWidth, imgHeight, maxFrames, spriteUrl]);

  // Handles mouse movement for loupe magnification
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>, type: 'bilinear' | 'nearest' | 'enhanced') => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    
    // Relative coordinates inside the canvas (0 to canvas.width/height)
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setHoverPos({ x, y });
    setHoveredCanvasType(type);
  };

  const handleMouseLeave = () => {
    setHoverPos(null);
    setHoveredCanvasType(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const objectUrl = URL.createObjectURL(file);
      setSpriteUrl(objectUrl);
    }
  };

  // Render magnifying glass content
  const renderLoupe = (canvasRef: React.RefObject<HTMLCanvasElement | null>) => {
    if (!hoverPos || !canvasRef.current) return null;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    
    const size = 120; // Size of loupe overlay
    const r = size / 2;
    
    // Get mouse position relative to DOM size of canvas
    const domWidth = canvas.clientWidth;
    const domHeight = canvas.clientHeight;
    
    // Map to actual coordinate in canvas coordinate system
    const canvasX = (hoverPos.x / domWidth) * canvas.width;
    const canvasY = (hoverPos.y / domHeight) * canvas.height;
    
    // Setup offscreen magnifier canvas content
    const mCanvas = document.createElement('canvas');
    mCanvas.width = size;
    mCanvas.height = size;
    const mCtx = mCanvas.getContext('2d');
    if (!mCtx) return null;
    
    mCtx.fillStyle = '#000';
    mCtx.fillRect(0, 0, size, size);
    
    // Use nearest neighbor inside loupe to examine pixels closely, or use smooth if it's bilinear
    mCtx.imageSmoothingEnabled = (hoveredCanvasType === 'bilinear');
    
    // Draw magnified snippet
    const srcSize = size / magnifierScale;
    mCtx.drawImage(
      canvas,
      canvasX - srcSize / 2,
      canvasY - srcSize / 2,
      srcSize,
      srcSize,
      0,
      0,
      size,
      size
    );
    
    const loupeDataUrl = mCanvas.toDataURL();
    
    return (
      <div 
        className="absolute pointer-events-none rounded-full border-2 border-cyan-400 shadow-lg overflow-hidden bg-black z-30"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          left: `${hoverPos.x - r}px`,
          top: `${hoverPos.y - r}px`,
          boxShadow: '0 0 15px rgba(0, 240, 255, 0.6)'
        }}
      >
        <img src={loupeDataUrl} alt="magnified" className="w-full h-full" />
        <div className="absolute top-1 right-1 bg-black/80 px-1 py-0.5 rounded text-[8px] font-mono text-cyan-400">
          {magnifierScale}x
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8 flex flex-col gap-6 select-none">
      
      {/* Header Dashboard Banner */}
      <div className="pixel-border crt-effect bg-[#14151f] p-6 flex flex-col sm:flex-row justify-between items-center gap-4 relative overflow-hidden rounded-md border-cyan-500/40 shadow-[0_0_20px_rgba(0,240,255,0.15)]">
        <div className="flex flex-col gap-1 z-10 text-center sm:text-left">
          <span className="text-xs font-mono tracking-widest text-cyan-400 flex items-center justify-center sm:justify-start gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
            PIXEL ART RESOLUTION LAB
          </span>
          <h1 className="text-3xl font-lcd font-bold text-white tracking-wide uppercase">
            Sprite Resolution & Upscaler Tester
          </h1>
          <p className="text-sm text-gray-400 font-sans">
            Configure, animate, and compare sprite sheet resolutions with bilinear filtering vs. crisp upscaling side-by-side.
          </p>
        </div>
        
        {/* Quick Presets / File Input */}
        <div className="flex items-center gap-3 z-10">
          <label className="flex items-center gap-2 px-4 py-2 border-2 border-dashed border-[#2b3044] hover:border-cyan-400 bg-black/40 text-xs font-mono font-bold cursor-pointer transition-colors text-gray-300 hover:text-white rounded">
            <ImageIcon className="w-4 h-4 text-cyan-400" />
            <span>CARGAR SPRITE</span>
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileChange} 
              className="hidden" 
            />
          </label>
          {spriteUrl.includes('cassette.png') && (
            <div className="px-3 py-2 bg-cyan-500/10 border border-cyan-400/40 text-[10px] text-cyan-400 font-mono rounded">
              MODO CASSETTE ACTIVO
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Controls & Configurations (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Card: Sprite Configuration */}
          <div className="bg-[#1a1d29] border border-[#2b3044] rounded-lg p-5 flex flex-col gap-5">
            <div className="flex items-center gap-2 pb-2 border-b border-[#2b3044]">
              <Settings className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">Configuración del Sprite</h2>
            </div>
            
            <div className="flex flex-col gap-4">
              {/* Image Info Display */}
              <div className="grid grid-cols-2 gap-2 bg-black/30 p-3 border border-[#2b3044] rounded text-xs font-mono">
                <div>
                  <span className="text-gray-500">Hoja original:</span>
                  <p className="text-white mt-1">{imgWidth} x {imgHeight} px</p>
                </div>
                <div>
                  <span className="text-gray-500">Formato:</span>
                  <p className="text-white mt-1">PNG Transparente</p>
                </div>
              </div>

              {/* Slider: Frame Width */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-gray-400">Ancho del Frame:</span>
                  <span className="text-cyan-400 font-bold">{frameWidth}px</span>
                </div>
                <input 
                  type="range" 
                  min="8" 
                  max="128" 
                  step="1"
                  value={frameWidth} 
                  onChange={(e) => setFrameWidth(parseInt(e.target.value))} 
                />
              </div>

              {/* Slider: Frame Height */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-gray-400">Alto del Frame:</span>
                  <span className="text-cyan-400 font-bold">{frameHeight}px</span>
                </div>
                <input 
                  type="range" 
                  min="8" 
                  max="128" 
                  step="1"
                  value={frameHeight} 
                  onChange={(e) => setFrameHeight(parseInt(e.target.value))} 
                />
              </div>

              {/* Grid feedback info */}
              <div className="text-[10px] font-mono text-gray-500 flex items-start gap-1 bg-[#12141c]/50 p-2 border border-[#2b3044]/50 rounded">
                <Info className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                <span>La cuadrícula calcula automáticamente {cols} columnas y {rows} filas para un total de {maxFrames} frames.</span>
              </div>
            </div>
          </div>

          {/* Card: Animation Playback controls */}
          <div className="bg-[#1a1d29] border border-[#2b3044] rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[#2b3044]">
              <Play className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">Control de Animación</h2>
            </div>
            
            <div className="flex flex-col gap-4">
              {/* Playback status LCD monitor */}
              <div className="bg-[#0b0c10] border-2 border-[#2b3044] rounded p-4 flex justify-between items-center relative overflow-hidden">
                <div className="absolute top-0 left-0 bg-cyan-400/10 w-full h-[1px]" />
                <div className="flex flex-col font-lcd">
                  <span className="text-xs text-cyan-500/70 tracking-widest uppercase">FRAME ACTIVO</span>
                  <span className="text-4xl text-cyan-400 font-bold tracking-widest">
                    {String(currentFrame % maxFrames).padStart(3, '0')}
                  </span>
                </div>
                <div className="flex flex-col items-end font-lcd">
                  <span className="text-xs text-magenta-500/70 tracking-widest uppercase">ESTADO</span>
                  <span className={`text-xl font-bold tracking-widest ${isPlaying ? 'text-[#39ff14]' : 'text-yellow-500'}`}>
                    {isPlaying ? 'PLAYING' : 'PAUSED'}
                  </span>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsPlaying(!isPlaying)}
                  className={`flex-1 py-2 px-4 border-2 border-solid font-mono text-xs font-bold transition-all flex items-center justify-center gap-2 rounded ${
                    isPlaying 
                      ? 'border-[#ff007f] bg-[#ff007f]/10 text-[#ff007f] hover:bg-[#ff007f]/20' 
                      : 'border-[#39ff14] bg-[#39ff14]/10 text-[#39ff14] hover:bg-[#39ff14]/20'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'PAUSAR' : 'REPRODUCIR'}</span>
                </button>
                
                <button 
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentFrame(prev => (prev - 1 + maxFrames) % maxFrames);
                  }}
                  className="px-3 border border-[#2b3044] bg-[#12141c] hover:bg-black/40 hover:border-cyan-400 transition-all rounded"
                  title="Frame Anterior"
                >
                  <SkipBack className="w-4 h-4 text-white" />
                </button>
                
                <button 
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentFrame(prev => (prev + 1) % maxFrames);
                  }}
                  className="px-3 border border-[#2b3044] bg-[#12141c] hover:bg-black/40 hover:border-cyan-400 transition-all rounded"
                  title="Frame Siguiente"
                >
                  <SkipForward className="w-4 h-4 text-white" />
                </button>
              </div>

              {/* Range settings: Start/End Frame Loop */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1 text-xs font-mono">
                  <span className="text-gray-400">Frame Inicial:</span>
                  <input 
                    type="number"
                    min="0"
                    max={maxFrames - 1}
                    value={startFrame}
                    onChange={(e) => setStartFrame(Math.max(0, Math.min(maxFrames - 1, parseInt(e.target.value) || 0)))}
                    className="bg-[#12141c] border border-[#2b3044] text-white p-1 rounded font-mono text-center"
                  />
                </div>
                <div className="flex flex-col gap-1 text-xs font-mono">
                  <span className="text-gray-400">Frame Final:</span>
                  <input 
                    type="number"
                    min="0"
                    max={maxFrames - 1}
                    value={endFrame}
                    onChange={(e) => setEndFrame(Math.max(0, Math.min(maxFrames - 1, parseInt(e.target.value) || 0)))}
                    className="bg-[#12141c] border border-[#2b3044] text-white p-1 rounded font-mono text-center"
                  />
                </div>
              </div>

              {/* Slider: FPS Speed */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-gray-400">Velocidad (FPS):</span>
                  <span className="text-cyan-400 font-bold">{fps} Hz</span>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="30" 
                  step="1"
                  value={fps} 
                  onChange={(e) => setFps(parseInt(e.target.value))} 
                />
              </div>
            </div>
          </div>

          {/* Card: Sprite Sheet Grid Map */}
          <div className="bg-[#1a1d29] border border-[#2b3044] rounded-lg p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[#2b3044]">
              <Eye className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">Mapa de Hojas de Sprite</h2>
            </div>
            <div className="w-full overflow-auto bg-black/40 border border-[#2b3044] p-2 flex justify-center max-h-[160px] rounded">
              <canvas ref={sheetCanvasRef} className="max-w-none h-auto select-none" />
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Comparative Screen Panels (8 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Zoom Controller and Resolution Header */}
          <div className="bg-[#1a1d29] border border-[#2b3044] rounded-lg p-4 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <ZoomIn className="w-5 h-5 text-cyan-400" />
              <div className="flex flex-col">
                <span className="text-[10px] font-mono text-gray-400 tracking-wider">RESOLUCIÓN DE ESCALADO</span>
                <span className="text-sm font-bold text-white font-mono uppercase">Original vs Mejorados en Zoom</span>
              </div>
            </div>

            {/* Toggle Resolution Buttons */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-gray-400 mr-2">Zoom:</span>
              {[100, 200, 400, 800].map((level) => (
                <button
                  key={level}
                  onClick={() => setZoomFactor(level)}
                  className={`px-3 py-1.5 font-mono text-xs font-bold transition-all border ${
                    zoomFactor === level
                      ? 'bg-cyan-400 border-cyan-400 text-black shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                      : 'border-[#2b3044] bg-[#12141c] text-gray-400 hover:border-cyan-400 hover:text-white'
                  } rounded`}
                >
                  x{level / 100} ({level}%)
                </button>
              ))}
            </div>
          </div>

          {/* Canvas comparison outputs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Viewport 1: Original Bilinear (Blurry) */}
            <div className="flex flex-col bg-[#1a1d29] border border-[#2b3044] rounded-lg overflow-hidden">
              <div className="bg-[#12141c] border-b border-[#2b3044] px-4 py-2 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-gray-400 uppercase">1. Filtro Bilineal (Borroso)</span>
                <span className="px-2 py-0.5 rounded bg-red-500/10 border border-red-500/30 text-[9px] font-mono text-red-400">Defecto</span>
              </div>
              <div className="bg-black/60 p-4 flex-1 flex flex-col justify-center items-center relative min-h-[300px] overflow-hidden">
                <div className="relative">
                  <canvas 
                    ref={bilinearCanvasRef} 
                    className="max-w-full select-none cursor-crosshair border border-[#2b3044]/30"
                    onMouseMove={(e) => handleMouseMove(e, 'bilinear')}
                    onMouseLeave={handleMouseLeave}
                  />
                  {hoveredCanvasType === 'bilinear' && renderLoupe(bilinearCanvasRef)}
                </div>
              </div>
              <div className="p-3 border-t border-[#2b3044] bg-[#141620] text-center text-xs font-mono text-gray-400">
                Res: {frameWidth * (zoomFactor / 100)}x{frameHeight * (zoomFactor / 100)} px
              </div>
            </div>

            {/* Viewport 2: Pixelated (Nearest-Neighbor Crisp) */}
            <div className="flex flex-col bg-[#1a1d29] border border-[#2b3044] rounded-lg overflow-hidden border-cyan-500/30 shadow-[0_0_15px_rgba(0,240,255,0.05)]">
              <div className="bg-[#12141c] border-b border-[#2b3044] px-4 py-2 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase">2. Pixel-Perfect (Nítido)</span>
                <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-400/30 text-[9px] font-mono text-cyan-400">Pixelated</span>
              </div>
              <div className="bg-black/60 p-4 flex-1 flex flex-col justify-center items-center relative min-h-[300px] overflow-hidden">
                <div className="relative">
                  <canvas 
                    ref={nearestCanvasRef} 
                    className="max-w-full select-none cursor-crosshair border border-[#2b3044]/30"
                    onMouseMove={(e) => handleMouseMove(e, 'nearest')}
                    onMouseLeave={handleMouseLeave}
                  />
                  {hoveredCanvasType === 'nearest' && renderLoupe(nearestCanvasRef)}
                </div>
              </div>
              <div className="p-3 border-t border-[#2b3044] bg-[#141620] text-center text-xs font-mono text-cyan-400">
                Res: {frameWidth * (zoomFactor / 100)}x{frameHeight * (zoomFactor / 100)} px
              </div>
            </div>

            {/* Viewport 3: EPX/Scale2X Enhanced Render */}
            <div className="flex flex-col bg-[#1a1d29] border border-[#2b3044] rounded-lg overflow-hidden border-purple-500/30 shadow-[0_0_15px_rgba(157,78,221,0.05)]">
              <div className="bg-[#12141c] border-b border-[#2b3044] px-4 py-2 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-[#b573e6] uppercase">3. EPX / Scale2x (Mejorado)</span>
                <span className="px-2 py-0.5 rounded bg-[#9d4edd]/10 border border-[#9d4edd]/30 text-[9px] font-mono text-[#b573e6]">Mejorador</span>
              </div>
              <div className="bg-black/60 p-4 flex-1 flex flex-col justify-center items-center relative min-h-[300px] overflow-hidden">
                <div className="relative">
                  <canvas 
                    ref={enhancedCanvasRef} 
                    className="max-w-full select-none cursor-crosshair border border-[#2b3044]/30"
                    onMouseMove={(e) => handleMouseMove(e, 'enhanced')}
                    onMouseLeave={handleMouseLeave}
                  />
                  {hoveredCanvasType === 'enhanced' && renderLoupe(enhancedCanvasRef)}
                </div>
              </div>
              <div className="p-3 border-t border-[#2b3044] bg-[#141620] text-center text-xs font-mono text-gray-400">
                Algoritmo: EPX / Scale2x
              </div>
            </div>

          </div>

          {/* Magnifier Glass Controller Slider */}
          <div className="bg-[#1a1d29] border border-[#2b3044] rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[#2b3044]">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-white">Controles del Lente Magnificador</h2>
            </div>
            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="flex-1 flex flex-col gap-1.5 w-full">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-gray-400">Aumento de Inspección (Zoom Lente):</span>
                  <span className="text-cyan-400 font-bold">{magnifierScale}x</span>
                </div>
                <input 
                  type="range" 
                  min="4" 
                  max="16" 
                  step="2"
                  value={magnifierScale} 
                  onChange={(e) => setMagnifierScale(parseInt(e.target.value))} 
                />
              </div>
              <div className="text-xs text-gray-400 font-sans border border-[#2b3044] p-3 rounded bg-black/20 md:max-w-xs">
                💡 <span className="font-semibold text-white">Pasa el mouse</span> sobre los sprites superiores para activar el lente interactivo y observar de cerca las diferencias de píxeles.
              </div>
            </div>
          </div>

          {/* Technical Documentation / Explanations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-sans">
            <div className="bg-black/20 p-4 border border-[#2b3044] rounded-lg flex flex-col gap-1.5">
              <h3 className="font-semibold text-red-400 uppercase font-mono text-[10px]">Filtro Bilineal</h3>
              <p className="text-gray-400 leading-relaxed">
                Usa interpolación bilineal de píxeles por defecto del navegador. En dispositivos de alta densidad o al ampliar sprites, suaviza los bordes y crea gradientes de color que difuminan el pixel art, resultando en pérdida de nitidez y una apariencia borrosa.
              </p>
            </div>
            
            <div className="bg-black/20 p-4 border border-cyan-500/20 rounded-lg flex flex-col gap-1.5">
              <h3 className="font-semibold text-cyan-400 uppercase font-mono text-[10px]">Pixel-Perfect (Nearest-Neighbor)</h3>
              <p className="text-gray-400 leading-relaxed">
                Utiliza el algoritmo de vecino más cercano mediante CSS <code className="text-xs text-cyan-300 bg-cyan-950/40 px-1 border border-cyan-800/40 rounded">image-rendering: pixelated</code>. Mantiene la fidelidad original del pixel art conservando bordes perfectamente cuadrados y rectos, idóneo para estéticas retro de 8/16 bits.
              </p>
            </div>

            <div className="bg-black/20 p-4 border border-purple-500/20 rounded-lg flex flex-col gap-1.5">
              <h3 className="font-semibold text-[#b573e6] uppercase font-mono text-[10px]">EPX / Scale2x (Mejorado)</h3>
              <p className="text-gray-400 leading-relaxed">
                Es un algoritmo inteligente para sprites de videojuegos. Analiza los píxeles vecinos adyacentes y suaviza las curvas y diagonales sin emborronar el centro de los píxeles, logrando una resolución mejorada y curvas redondeadas muy estéticas.
              </p>
            </div>
          </div>

        </div>

      </div>

      {/* Hidden 1x canvas for source caching */}
      <canvas ref={sourceCanvasRef} className="hidden" />

    </div>
  );
};
