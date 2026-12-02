import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Make Character area clickable and show town
old_character_area = """          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="w-16 h-16 rounded-xl border-2 border-[#E8B44C] bg-[#1C2130] flex items-center justify-center shadow-[0_0_10px_rgba(232,180,76,0.2)] shrink-0 p-1">
              <PixelHero tier={getHeroTier(info.level)} className="w-full h-full drop-shadow-md" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Level {info.level} · {info.title}</span>
                <span className="text-xs text-[#8B93A7] mono bg-[#1C2130] px-2 py-0.5 rounded border border-[#2E3650]">
                  XP {xp} / {info.next ? info.next.xp : "MAX"}
                </span>
              </div>
              <div className="w-full md:w-64 h-2 bg-[#0C0F16] rounded-full mt-2 overflow-hidden relative">
                <div className="h-full rounded-full bg-gradient-to-r from-[#8A6B2E] to-[#E8B44C]" style={{ width: `${Math.round(info.progress * 100)}%`, transition: "width 0.6s" }}></div>
              </div>
            </div>
          </div>"""

new_character_area = """          <div className="flex items-center gap-4 w-full md:w-auto cursor-pointer hover:bg-[#1C2130] p-2 rounded-xl transition-colors" onClick={() => openShareModal()}>
            <div className="w-16 h-16 rounded-xl border-2 border-[#E8B44C] bg-[#1C2130] flex items-center justify-center shadow-[0_0_10px_rgba(232,180,76,0.2)] shrink-0 p-1">
              <PixelHero tier={getHeroTier(info.level)} className="w-full h-full drop-shadow-md" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title}</span>
                <span className="text-xs text-[#8B93A7] mono bg-[#1C2130] px-2 py-0.5 rounded border border-[#2E3650]">
                  XP {xp} / {info.next ? info.next.xp : "MAX"}
                </span>
              </div>
              <div className="text-sm font-bold text-[#7BC98F] mt-1">📍 {(info as any).town}</div>
              <div className="w-full md:w-64 h-2 bg-[#0C0F16] rounded-full mt-1 overflow-hidden relative">
                <div className="h-full rounded-full bg-gradient-to-r from-[#8A6B2E] to-[#E8B44C]" style={{ width: `${Math.round(info.progress * 100)}%`, transition: "width 0.6s" }}></div>
              </div>
            </div>
          </div>"""

content = content.replace(old_character_area, new_character_area)

# Add "heroes" tab
old_tabs = """              <button onClick={() => setTab("stats")} className={`px-4 py-2 font-bold tracking-widest text-sm rounded-xl transition-all ${tab === "stats" ? "bg-[#E8B44C] text-[#1A1408] shadow-[0_0_15px_rgba(232,180,76,0.3)]" : "text-[#8B93A7] hover:text-[#EDEAE0] hover:bg-[#1C2130]"}`}>
                성장 기록
              </button>
              <button onClick={() => setTab("goals")} className={`px-4 py-2 font-bold tracking-widest text-sm rounded-xl transition-all ${tab === "goals" ? "bg-[#E8B44C] text-[#1A1408] shadow-[0_0_15px_rgba(232,180,76,0.3)]" : "text-[#8B93A7] hover:text-[#EDEAE0] hover:bg-[#1C2130]"}`}>
                목표 및 설정
              </button>"""

new_tabs = old_tabs + """
              <button onClick={() => setTab("heroes")} className={`px-4 py-2 font-bold tracking-widest text-sm rounded-xl transition-all ${tab === "heroes" ? "bg-[#E8B44C] text-[#1A1408] shadow-[0_0_15px_rgba(232,180,76,0.3)]" : "text-[#8B93A7] hover:text-[#EDEAE0] hover:bg-[#1C2130]"}`}>
                영웅의 전당
              </button>"""

content = content.replace(old_tabs, new_tabs)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Patched character area and tabs")
