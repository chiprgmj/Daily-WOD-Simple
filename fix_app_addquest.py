import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Replace the showAdd UI
old_ui = """                      {/* 퀘스트 추가 & WOD 재생성 */}
                      {showAdd ? (
                        <div className="rounded-2xl p-4 border border-dashed border-[#6FA8DC] bg-[#12151F] mt-4">
                          <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="퀘스트 이름 (구체적 행동으로)"
                            className="w-full px-3 py-2 rounded-lg text-sm mb-2 bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                          <div className="flex items-center gap-2">
                            <select value={addGoalId} onChange={(e) => setAddGoalId(e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]">
                              <option value="">목표 선택</option>
                              {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                            <input type="number" value={addMin} min={10} max={90} step={5} onChange={(e) => setAddMin(e.target.value)}
                              className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                            <span className="text-xs text-[#8B93A7]">분</span>
                          </div>
                          <div className="flex gap-2 mt-3">
                            <button onClick={addQuest} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#6FA8DC] text-[#0A1420]">
                              추가하기 ({(todayEntry?.freeAdds && todayEntry.freeAdds > 0) ? '0P - 무료' : `-${COST.ADD}P`})
                            </button>
                            <button onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650]">
                              취소
                            </button>
                          </div>
                        </div>"""

new_ui = """                      {/* 퀘스트 추가 & WOD 재생성 */}
                      {showAdd ? (
                        <div className="rounded-2xl p-4 border border-dashed border-[#6FA8DC] bg-[#12151F] mt-4 relative">
                          {generating && (
                            <div className="absolute inset-0 bg-[#0C0F16]/80 flex items-center justify-center rounded-2xl z-10">
                              <div className="text-[#E8B44C] text-sm font-bold flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full border-2 border-[#E8B44C] border-t-transparent animate-spin"></div>
                                가이드가 고민 중...
                              </div>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mb-2">
                            <select value={addGoalId} onChange={(e) => setAddGoalId(e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]">
                              <option value="">어떤 목표의 퀘스트를 추가할까요? (목표 선택)</option>
                              {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                          </div>
                          <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="수기로 추가하려면 직접 입력하세요 (선택)"
                            className="w-full px-3 py-2 rounded-lg text-sm mb-2 bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                          <div className="flex items-center gap-2">
                            <div className="text-xs text-[#8B93A7] whitespace-nowrap">예상 소요 시간 :</div>
                            <input type="number" value={addMin} min={10} max={90} step={5} onChange={(e) => setAddMin(e.target.value)}
                              className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                            <span className="text-xs text-[#8B93A7]">분</span>
                          </div>
                          <div className="flex gap-2 mt-4">
                            <button onClick={addQuest} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#6FA8DC] text-[#0A1420] hover:opacity-80">
                              수기로 추가 ({(todayEntry?.freeAdds && todayEntry.freeAdds > 0) ? '0P' : `-${COST.ADD}P`})
                            </button>
                            <button onClick={addAiQuest} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#E8B44C] text-[#0A1420] hover:opacity-80">
                              가이드 추천 추가 ({(todayEntry?.freeAdds && todayEntry.freeAdds > 0) ? '0P' : `-${COST.ADD}P`})
                            </button>
                            <button onClick={() => setShowAdd(false)} className="px-3 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650] hover:bg-[#1C2130]">
                              취소
                            </button>
                          </div>
                        </div>"""

if old_ui in content:
    content = content.replace(old_ui, new_ui)

addAiQuest_func = """
  async function addAiQuest() {
    if (goals.length === 0) {
      showToast("먼저 목표를 하나 이상 설정해주세요.");
      return;
    }
    
    let usedFree = false;
    if (todayEntry?.freeAdds && todayEntry.freeAdds > 0) {
      usedFree = true;
    } else {
      if (!spend(COST.ADD, "AI 추천 퀘스트 추가")) return;
    }

    setGenerating(true);

    try {
      // 통계 요약
      const goalsSummary = goals.map(g => {
        const matchingQuests = Object.values(days).flatMap(d => d.quests).filter(q => q.goalId === g.id);
        const spent = matchingQuests.filter(q => q.done).reduce((s, q) => s + q.minutes, 0);
        return { ...g, spent };
      });

      const historyLines = Object.entries(days)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 7)
        .map(([date, d]) => {
          const dqs = d.quests || [];
          if (dqs.length === 0) return null;
          const doneC = dqs.filter(q => q.done).length;
          return `[${date}] ${doneC}/${dqs.length} 완료 | ${dqs.map(q => `${q.name}(${q.done ? 'O' : 'X'})`).join(', ')}`;
        })
        .filter(Boolean);

      const lv = getLevel(xp);

      const response = await fetch("/api/coach/addQuest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goals: goalsSummary,
          targetGoalId: addGoalId || "",
          historyLines,
          userState: {
            level: lv.level,
            title: lv.title,
            streak
          }
        }),
      });

      if (!response.ok) throw new Error("Failed to generate quest");
      const data = await response.json();
      const q = data.quest;
      
      const targetGoal = goals.find(g => g.id === q.goalId) || goals[0];

      setDays((d) => {
        const currentDay = d[today] || { quests: [], coachNote: "", bonus: false, freeAdds: 0 };
        return {
          ...d,
          [today]: {
            ...currentDay,
            freeAdds: usedFree ? Math.max(0, (currentDay.freeAdds || 0) - 1) : currentDay.freeAdds,
            quests: [...(currentDay.quests || []), {
              id: uid(), goalId: targetGoal.id, name: q.name || "알 수 없는 임무", minutes: q.minutes || 30,
              reason: q.reason || "길드의 추천 임무입니다.", color: targetGoal.color || C.sub, done: false,
              action: q.action || "study"
            }],
          },
        };
      });
      
      setAddName("");
      setShowAdd(false);
      showToast(`가이드 추천 퀘스트가 추가되었습니다!\\n"${q.name}"`);
    } catch (err) {
      console.error(err);
      if (!usedFree) {
        setPoints((p) => p + COST.ADD); // 환불
      }
      showToast("퀘스트 추천에 실패했습니다.");
    } finally {
      setGenerating(false);
    }
  }

  function addQuest() {"""

if "function addQuest() {" in content:
    content = content.replace("function addQuest() {", addAiQuest_func)

with open("src/App.tsx", "w") as f:
    f.write(content)
