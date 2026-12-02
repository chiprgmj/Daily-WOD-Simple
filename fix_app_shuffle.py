import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Add shuffle state
old_states = """  const [generating, setGenerating] = useState<boolean>(false);
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());"""
new_states = """  const [generating, setGenerating] = useState<boolean>(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());"""
content = content.replace(old_states, new_states)

# 2. Add shuffle button & logic in Today Quests list
old_header = """                  <div className="flex items-center justify-between border-b border-[#2E3650] pb-2">
                    <h3 className="text-lg font-bold text-[#E8B44C] uppercase tracking-tighter italic">오늘의 수련 목록</h3>
                    <span className="mono text-xs text-[#8B93A7]">완료 {doneCount}/{totalCount}</span>
                  </div>"""
new_header = """                  <div className="flex items-center justify-between border-b border-[#2E3650] pb-2">
                    <h3 className="text-lg font-bold text-[#E8B44C] uppercase tracking-tighter italic">오늘의 수련 목록</h3>
                    <div className="flex items-center gap-3">
                      {totalCount > 1 && (
                        <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-2 py-1 rounded bg-[#2E3650] text-[#EDEAE0] hover:bg-[#3d4766] transition-colors" title="순서 섞기">
                          🔀 섞기
                        </button>
                      )}
                      <span className="mono text-xs text-[#8B93A7]">완료 {doneCount}/{totalCount}</span>
                    </div>
                  </div>"""
content = content.replace(old_header, new_header)

old_sort = """                      {[...todayQuests].sort((a, b) => {
                        const gA = goals.find(g => g.id === a.goalId);
                        const gB = goals.find(g => g.id === b.goalId);
                        return (gB?.stars || 1) - (gA?.stars || 1);
                      }).map((q) => {"""
new_sort = """                      {[...todayQuests].sort((a, b) => {
                        const gA = goals.find(g => g.id === a.goalId);
                        const gB = goals.find(g => g.id === b.goalId);
                        const starsDiff = (gB?.stars || 0) - (gA?.stars || 0);
                        if (starsDiff !== 0) return starsDiff;
                        
                        // Pseudo-random sort using shuffleSeed for items with same stars
                        const hashA = (a.id.charCodeAt(0) + shuffleSeed) % 100;
                        const hashB = (b.id.charCodeAt(0) + shuffleSeed) % 100;
                        return hashA - hashB;
                      }).map((q) => {"""
content = content.replace(old_sort, new_sort)

with open("src/App.tsx", "w") as f:
    f.write(content)

