import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_sort = """                      {[...todayQuests].sort((a, b) => {
                        const gA = goals.find(g => g.id === a.goalId);
                        const gB = goals.find(g => g.id === b.goalId);
                        const starsDiff = (gB?.stars || 0) - (gA?.stars || 0);
                        if (starsDiff !== 0) return starsDiff;
                        
                        // Pseudo-random sort using shuffleSeed for items with same stars
                        const hashA = (a.id.charCodeAt(0) + shuffleSeed) % 100;
                        const hashB = (b.id.charCodeAt(0) + shuffleSeed) % 100;
                        return hashA - hashB;
                      }).map((q) => {"""

new_sort = """                      {[...todayQuests].sort((a, b) => {
                        if (shuffleSeed === 0) {
                          const gA = goals.find(g => g.id === a.goalId);
                          const gB = goals.find(g => g.id === b.goalId);
                          const starsDiff = (gB?.stars || 0) - (gA?.stars || 0);
                          if (starsDiff !== 0) return starsDiff;
                          return 0;
                        }
                        
                        // 완전 랜덤 셔플
                        const hashA = ((a.id.charCodeAt(0) + a.id.charCodeAt(1)) * shuffleSeed) % 100;
                        const hashB = ((b.id.charCodeAt(0) + b.id.charCodeAt(1)) * shuffleSeed) % 100;
                        return hashA - hashB;
                      }).map((q) => {"""

content = content.replace(old_sort, new_sort)

old_buttons = """                    <div className="flex items-center gap-3">
                      {totalCount > 1 && (
                        <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-3 py-1 rounded-lg bg-[#2E3650] text-[#E8B44C] font-bold border border-[#2E3650] hover:bg-[#3d4766] hover:border-[#E8B44C] transition-all shadow-sm" title="우선순위에 얽매이지 않고 운명에 따라 퀘스트를 뽑습니다">
                          🎲 운명에 맡기기
                        </button>
                      )}"""

new_buttons = """                    <div className="flex items-center gap-3">
                      {totalCount > 1 && (
                        <>
                          {shuffleSeed !== 0 && (
                            <button onClick={() => setShuffleSeed(0)} className="text-xs px-3 py-1 rounded-lg bg-[#1C2130] text-[#8B93A7] font-bold border border-[#2E3650] hover:bg-[#2E3650] transition-all shadow-sm" title="기본 우선순위 정렬로 되돌립니다">
                              ⬆️ 우선순위 정렬
                            </button>
                          )}
                          <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-3 py-1 rounded-lg bg-[#2E3650] text-[#E8B44C] font-bold border border-[#2E3650] hover:bg-[#3d4766] hover:border-[#E8B44C] transition-all shadow-sm" title="우선순위에 얽매이지 않고 운명에 따라 퀘스트를 뽑습니다">
                            🎲 운명에 맡기기
                          </button>
                        </>
                      )}"""

content = content.replace(old_buttons, new_buttons)

old_truncate = """                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-bold truncate text-[#EDEAE0]" style={{ textDecoration: isDone ? "line-through" : "none" }}>
                                      {q.name}
                                    </div>"""

new_truncate = """                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-bold break-words whitespace-normal text-[#EDEAE0]" style={{ textDecoration: isDone ? "line-through" : "none", wordBreak: 'keep-all' }}>
                                      {q.name}
                                    </div>"""

content = content.replace(old_truncate, new_truncate)

with open("src/App.tsx", "w") as f:
    f.write(content)
