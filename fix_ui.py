with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Fix mobile gap for stats
# <div className="flex items-end gap-3 pt-6 pb-2 px-2" style={{ height: 180 }}>
# Change gap-3 to gap-1 md:gap-3
content = content.replace(
    '<div className="flex items-end gap-3 pt-6 pb-2 px-2" style={{ height: 180 }}>',
    '<div className="flex items-end gap-1 md:gap-3 pt-6 pb-2 px-1 md:px-2" style={{ height: 180 }}>'
)

# Also fix the today date text style to maybe break-all or something if it's too long?
# <div className="mono text-[11px]" style={{ color: i === 6 ? "#E8B44C" : "#8B93A7", fontWeight: i === 6 ? "bold" : "normal" }}>{d.label}</div>
content = content.replace(
    '<div className="mono text-[11px]" style={{ color: i === 6 ? "#E8B44C" : "#8B93A7", fontWeight: i === 6 ? "bold" : "normal" }}>{d.label}</div>',
    '<div className="mono text-[9px] sm:text-[11px] whitespace-nowrap" style={{ color: i === 6 ? "#E8B44C" : "#8B93A7", fontWeight: i === 6 ? "bold" : "normal" }}>{d.label}</div>'
)

# 2. Fix the todayWOD column expanding too much
# <section className="flex-1 w-full flex flex-col gap-6">
# Change to <section className="flex-1 w-full min-w-0 flex flex-col gap-6">
content = content.replace(
    '<section className="flex-1 w-full flex flex-col gap-6">',
    '<section className="flex-1 w-full min-w-0 flex flex-col gap-6">'
)

# 3. Handle the "대기 중인 퀘스트" block logic
# we want to merge the totalCount === 0 with it.
old_empty = """
                  {!generating && totalCount === 0 ? (
                    <div className="rounded-2xl p-8 text-center bg-[#12151F] border border-dashed border-[#2E3650]">
                      <div className="text-3xl mb-2">📜</div>
                      <div className="font-medium mb-1">아직 퀘스트가 없다</div>
                      <div className="text-sm mb-4 text-[#8B93A7]">큰 목표를 등록하면 코치가 매일 WOD를 설계해준다</div>
                      <button onClick={() => setTab("goals")} className="px-5 py-2 rounded-xl text-sm font-bold bg-[#E8B44C] text-[#1A1408]">
                        목표 등록하기
                      </button>
                    </div>
                  ) : ("""

new_empty = """
                  {!generating && totalCount === 0 ? (
                    <div className="w-full border border-[#2E3650] rounded-3xl bg-gradient-to-b from-[#1C2130] to-[#12151F] p-8 flex flex-col items-center justify-center text-center py-12">
                      <div className="text-5xl mb-4 animate-bounce">⚔️</div>
                      <h3 className="text-xl font-bold text-[#E8B44C] mb-2">대기 중인 퀘스트가 없습니다</h3>
                      <p className="text-sm text-[#8B93A7] max-w-sm mb-6">
                        큰 목표를 등록하면 코치가 매일 수련할 WOD를 설계해줍니다. 먼저 목표를 설정하십시오.
                      </p>
                      <button onClick={() => setTab("goals")} className="px-5 py-2 rounded-xl text-sm font-bold bg-[#E8B44C] text-[#1A1408]">
                        목표 등록하기
                      </button>
                    </div>
                  ) : ("""
content = content.replace(old_empty, new_empty)

# remove the old `!activeQ &&` banner
old_waiting = """
                {!activeQ && (
                  <div className="w-full border border-[#2E3650] rounded-3xl bg-gradient-to-b from-[#1C2130] to-[#12151F] p-8 flex flex-col items-center justify-center text-center py-12">
                    <div className="text-5xl mb-4 animate-bounce">⚔️</div>
                    <h3 className="text-xl font-bold text-[#E8B44C] mb-2">대기 중인 퀘스트</h3>
                    <p className="text-sm text-[#8B93A7] max-w-sm">
                      용사여, 수련을 시작할 준비가 되셨습니까? 아래 오늘의 WOD 목록에서 원하는 퀘스트의 [시작] 버튼을 눌러 던전으로 진입하십시오.
                    </p>
                  </div>
                )}
"""
content = content.replace(old_waiting, "")

# 4. Collection grid showAllItems
import re

# Add state
state_match = re.search(r'const \[disassembleModal.*?\];', content)
if state_match:
    content = content.replace(state_match.group(0), state_match.group(0) + '\n  const [showAllItems, setShowAllItems] = useState(false);')

# Modify grid
grid_start = '<div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">'
grid_end = """
                  </div>
                </div>
              </div>
            )}
          </section>"""

grid_replacement = """<div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {(showAllItems ? ITEMS : ITEMS.slice(0, 28)).map((it) => {
                      const count = items[it.id] || 0;
                      const found = count > 0;
                      const rc = RARITY[it.rarity].color;
                      return (
                        <div key={it.id} 
                          onClick={() => found && disassemble(it.id, it.name, it.rarity)}
                          className={`rounded-xl p-3 text-center relative transition-transform hover:scale-105 ${found ? "cursor-pointer group" : ""}`}
                          style={{
                            background: "linear-gradient(145deg, #1C2130, #141824)",
                            border: found ? `1px solid ${rc}` : "1px solid #2E3650",
                            boxShadow: found ? `0 0 10px ${rc}22` : "none",
                            opacity: found ? 1 : 0.4
                          }}>
                          {count > 1 && (
                            <div className="mono absolute top-2 right-2 text-xs font-bold text-[#E8B44C]" style={{ color: rc }}>x{count}</div>
                          )}
                          <div className="my-2 select-none" style={{ fontSize: 36, filter: found ? "none" : "grayscale(1) brightness(0.3)" }}>
                            {found ? it.emoji : "❓"}
                          </div>
                          <div className="text-[11px] font-bold mt-2 truncate" style={{ color: found ? rc : "#8B93A7" }}>
                            {found ? it.name : "미발견"}
                          </div>
                          {found && (
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center backdrop-blur-sm">
                              <span className="text-xs font-bold text-white uppercase tracking-widest bg-black/50 px-2 py-1 rounded">분해하기</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {!showAllItems && ITEMS.length > 28 && (
                    <button 
                      onClick={() => setShowAllItems(true)}
                      className="w-full mt-4 py-3 rounded-xl border border-[#2E3650] text-[#8B93A7] hover:text-[#EDEAE0] hover:bg-[#2E3650] transition-colors text-sm font-bold tracking-widest uppercase">
                      + 전체보기
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>"""

# Using regex to replace the map block
content = re.sub(r'<div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">\s*\{ITEMS\.map.*?</div>\s*</div>\s*</div>\s*\)\}\s*</section>', grid_replacement, content, flags=re.DOTALL)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("UI modifications applied.")
