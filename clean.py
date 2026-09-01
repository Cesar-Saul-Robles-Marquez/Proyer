import sys
with open('src/components/MusicPlayer.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

start_str = '      {/* Sidebar (Tabs) */}'
end_str = '      <div className="flex-1 flex flex-col overflow-hidden relative">'
start_idx = code.find(start_str)
end_idx = code.find(end_str)

if start_idx != -1 and end_idx != -1:
    code = code[:start_idx] + code[end_idx:]
    with open('src/components/MusicPlayer.tsx', 'w', encoding='utf-8') as f:
        f.write(code)
    print('Deleted old sidebar')
else:
    print('Not found')
