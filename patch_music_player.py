import re

with open('src/components/MusicPlayer.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# 1. Imports
code = code.replace(
    "import React, { useState, useEffect, useRef } from 'react';",
    "import React, { useState, useEffect, useRef } from 'react';\nimport { createPortal } from 'react-dom';"
)

# 2. Add MarqueeTitle
marquee_code = """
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

  const textSizeClass = isQueueOpen ? 'text-lg' : 'text-3xl';

  return (
    <div ref={containerRef} className={`w-full overflow-hidden whitespace-nowrap mb-1 relative z-10 ${isOverflowing ? 'mask-edges' : 'text-center'}`}>
      <div 
         className={`font-bold text-[#00b4d8] transition-all flex w-max ${isOverflowing ? 'marquee-animation' : 'mx-auto'} ${textSizeClass}`} 
         style={{ textShadow: '0 2px 4px rgba(255,255,255,0.9)' }}
      >
        <span ref={textRef} className={isOverflowing ? 'pl-8 pr-16' : ''}>{title}</span>
        {isOverflowing && <span className="pl-8 pr-16">{title}</span>}
      </div>
    </div>
  );
};
"""
code = code.replace(
    "export const MusicPlayer: React.FC<{ sidebarPosition?: 'left' | 'right' }> = ({ sidebarPosition = 'left' }) => {",
    marquee_code + "\nexport const MusicPlayer: React.FC<{ sidebarPosition?: 'left' | 'right', sidebarMode?: 'full' | 'tab' }> = ({ sidebarPosition = 'left', sidebarMode = 'full' }) => {"
)

# 3. Sidebar extraction
sidebar_start = code.find('      {/* Sidebar (Tabs) */}')
sidebar_end_marker = '      <div className="flex-1 flex flex-col overflow-hidden relative">'
sidebar_end = code.find(sidebar_end_marker)

if sidebar_start != -1 and sidebar_end != -1:
    sidebar_section = code[sidebar_start:sidebar_end]

    sidebar_replacement = sidebar_section.replace(
        '      <div className="w-20 flex-shrink-0 flex flex-col gap-3 h-full pb-2 z-10 overflow-hidden">',
        """  const sidebarContent = (
      <div className={`w-20 flex-shrink-0 flex flex-col gap-3 z-10 transition-all duration-300 ${
        sidebarMode === 'tab' 
          ? `mt-12 max-h-[350px] aero-glass pt-3 pb-2 shadow-sm border border-white/60 ${sidebarPosition === 'left' ? 'rounded-l-2xl border-r-0' : 'rounded-r-2xl border-l-0'}` 
          : 'h-full pb-2 overflow-hidden'
      }`}>"""
    )

    portal_logic = """
  );

  const sidebarElement = sidebarMode === 'tab' && document.getElementById('sidebar-portal-target')
    ? createPortal(sidebarContent, document.getElementById('sidebar-portal-target')!)
    : sidebarContent;

"""

    sidebar_replacement = sidebar_replacement.rstrip() + portal_logic

    # Update MusicPlayer's main flex wrapper
    code = code.replace(
        '<div className={`w-full h-full flex gap-3 p-1 font-sans text-[#0d1b2a] ${sidebarPosition === \'right\' ? \'flex-row-reverse\' : \'flex-row\'}`}>',
        '<div className={`w-full h-full flex gap-3 p-1 font-sans text-[#0d1b2a] relative ${sidebarPosition === \'right\' ? \'flex-row-reverse\' : \'flex-row\'}`}>'
    )

    wrapper_start = code.find('<div className={`w-full h-full flex gap-3 p-1 font-sans text-[#0d1b2a] relative')
    if wrapper_start != -1:
        content_after_wrapper = code[wrapper_start:]
        code = code[:wrapper_start] + sidebar_replacement + "\n" + content_after_wrapper.replace(sidebar_section, "\n      {sidebarElement}\n\n")


# 4. MarqueeTitle usage
old_title_render = """            <div className="text-center w-full overflow-hidden whitespace-nowrap mb-1 relative z-10">
               <div className={`${isQueueOpen ? 'text-lg' : 'text-3xl'} font-bold text-[#00b4d8] transition-all`} style={{ textShadow: '0 2px 4px rgba(255,255,255,0.9)' }}>
                 {currentTrackInfo.title.length > 30 ? currentTrackInfo.title.substring(0,30) + '...' : currentTrackInfo.title}
               </div>
            </div>"""

new_title_render = "            <MarqueeTitle title={currentTrackInfo.title} isQueueOpen={isQueueOpen} />"
code = code.replace(old_title_render, new_title_render)

with open('src/components/MusicPlayer.tsx', 'w', encoding='utf-8') as f:
    f.write(code)

print("DONE")
