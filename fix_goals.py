import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add editingGoalId state
old_states = """  const [goalStars, setGoalStars] = useState<number>(1);
  const [editingId, setEditingId] = useState<string | null>(null);"""
new_states = """  const [goalStars, setGoalStars] = useState<number>(0);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalName, setEditGoalName] = useState<string>("");
  const [editGoalDeadline, setEditGoalDeadline] = useState<string>("");
  const [editGoalNote, setEditGoalNote] = useState<string>("");
  const [editGoalStars, setEditGoalStars] = useState<number>(0);
  const [editingId, setEditingId] = useState<string | null>(null);"""
content = content.replace(old_states, new_states)

# Fix addGoal to include stars
old_add_goal = """  function addGoal() {
    const name = goalName.trim();
    if (!name) return;
    const g: Goal = {
      id: uid(),
      name,
      deadline: goalDeadline || null,
      note: goalNote.trim(),
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
    };
    setGoals((gs) => [...gs, g]);
    setGoalName(""); setGoalDeadline(""); setGoalNote("");
    play("add");
    showToast("목표 등록 완료. 다음 WOD 설계에 반영된다");
  }"""
new_add_goal = """  function addGoal() {
    const name = goalName.trim();
    if (!name) return;
    const g: Goal = {
      id: uid(),
      name,
      deadline: goalDeadline || null,
      note: goalNote.trim(),
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
      stars: goalStars
    };
    setGoals((gs) => [...gs, g]);
    setGoalName(""); setGoalDeadline(""); setGoalNote(""); setGoalStars(0);
    play("add");
    showToast("목표 등록 완료. 다음 WOD 설계에 반영된다");
  }

  function saveEditGoal(gid: string) {
    const name = editGoalName.trim();
    if (!name) return;
    setGoals(gs => gs.map(g => g.id === gid ? { ...g, name, deadline: editGoalDeadline || null, note: editGoalNote.trim(), stars: editGoalStars } : g));
    setEditingGoalId(null);
    showToast("목표가 수정되었습니다.");
  }"""
content = content.replace(old_add_goal, new_add_goal)

# Fix goalStars in Goal Add form (toggle 0)
old_stars_ui = """                        <div className="flex items-center bg-[#0C0F16] border border-[#2E3650] rounded-xl px-3 py-3 gap-1">
                          {[1, 2, 3].map((star) => (
                            <button key={star} onClick={() => setGoalStars(star)} className={`text-lg transition-colors ${goalStars >= star ? "text-[#E8B44C]" : "text-[#2E3650]"} hover:scale-110`} title="중요도">
                              ★
                            </button>
                          ))}
                        </div>"""
new_stars_ui = """                        <div className="flex items-center bg-[#0C0F16] border border-[#2E3650] rounded-xl px-3 py-3 gap-1">
                          {[1, 2, 3].map((star) => (
                            <button key={star} onClick={() => setGoalStars(goalStars === star ? 0 : star)} className={`text-lg transition-colors ${goalStars >= star ? "text-[#E8B44C]" : "text-[#2E3650]"} hover:scale-110`} title="중요도">
                              ★
                            </button>
                          ))}
                        </div>"""
content = content.replace(old_stars_ui, new_stars_ui)

# Update Goal List to include edit mode
old_goal_list = """                    <div className="flex flex-col gap-3">
                      {goals.map((g) => {
                        const d = dday(g.deadline);
                        return (
                          <div key={g.id} className="rounded-xl p-4 flex items-center justify-between gap-4 bg-[#1C2130] border border-[#2E3650] transition-transform hover:-translate-y-0.5">
                            <div className="flex items-center gap-3">
                              <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: g.color }} />
                              <div>
                                <div className="font-bold text-sm text-[#EDEAE0]">
                                  {g.name}
                                  <span className="ml-2 text-[#E8B44C] text-xs">{"★".repeat(g.stars || 1)}</span>
                                </div>
                                <div className="mono text-xs text-[#8B93A7] mt-1">
                                  {g.deadline ? `${g.deadline} (D-${d})` : "기한 없음"}{g.note ? ` · ${g.note}` : ""}
                                </div>
                              </div>
                            </div>
                            <button onClick={() => removeGoal(g.id)} className="text-xs px-3.5 py-2 rounded-xl text-[#E07A6B] hover:bg-[#E07A6B]11 border border-[#E07A6B]33 transition-colors bg-transparent">
                              삭제
                            </button>
                          </div>
                        );
                      })}
                    </div>"""

new_goal_list = """                    <div className="flex flex-col gap-3">
                      {goals.map((g) => {
                        const d = dday(g.deadline);
                        
                        if (editingGoalId === g.id) {
                          return (
                            <div key={g.id} className="rounded-xl p-4 bg-[#141824] border border-[#E8B44C] flex flex-col gap-3 shadow-[0_0_15px_rgba(232,180,76,0.1)]">
                              <div className="flex gap-2">
                                <input value={editGoalName} onChange={(e) => setEditGoalName(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" placeholder="목표 이름" />
                                <div className="flex items-center bg-[#0C0F16] border border-[#2E3650] rounded-lg px-2 py-1 gap-1">
                                  {[1, 2, 3].map((star) => (
                                    <button key={star} onClick={() => setEditGoalStars(editGoalStars === star ? 0 : star)} className={`text-sm transition-colors ${editGoalStars >= star ? "text-[#E8B44C]" : "text-[#2E3650]"}`}>
                                      ★
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <input type="date" value={editGoalDeadline} onChange={(e) => setEditGoalDeadline(e.target.value)}
                                  className="w-1/3 px-3 py-2 rounded-lg text-xs mono bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" style={{ colorScheme: "dark" }} />
                                <input value={editGoalNote} onChange={(e) => setEditGoalNote(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-lg text-xs bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" placeholder="현재 상태 메모" />
                              </div>
                              <div className="flex gap-2 mt-1">
                                <button onClick={() => saveEditGoal(g.id)} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#E8B44C] text-[#1A1408] hover:brightness-110">
                                  저장
                                </button>
                                <button onClick={() => setEditingGoalId(null)} className="px-4 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650] hover:bg-[#2E3650] transition-colors">
                                  취소
                                </button>
                              </div>
                            </div>
                          );
                        }
                        
                        return (
                          <div key={g.id} className="rounded-xl p-4 flex items-center justify-between gap-4 bg-[#1C2130] border border-[#2E3650] transition-transform hover:-translate-y-0.5">
                            <div className="flex items-center gap-3">
                              <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: g.color }} />
                              <div>
                                <div className="font-bold text-sm text-[#EDEAE0]">
                                  {g.name}
                                  {g.stars && g.stars > 0 ? <span className="ml-2 text-[#E8B44C] text-xs">{"★".repeat(g.stars)}</span> : null}
                                </div>
                                <div className="mono text-xs text-[#8B93A7] mt-1">
                                  {g.deadline ? `${g.deadline} (D-${d})` : "기한 없음"}{g.note ? ` · ${g.note}` : ""}
                                </div>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button onClick={() => {
                                setEditingGoalId(g.id);
                                setEditGoalName(g.name);
                                setEditGoalDeadline(g.deadline || "");
                                setEditGoalNote(g.note || "");
                                setEditGoalStars(g.stars || 0);
                              }} className="text-xs px-3.5 py-2 rounded-xl text-[#6FA8DC] hover:bg-[#6FA8DC]11 border border-[#6FA8DC]33 transition-colors bg-transparent">
                                수정
                              </button>
                              <button onClick={() => removeGoal(g.id)} className="text-xs px-3.5 py-2 rounded-xl text-[#E07A6B] hover:bg-[#E07A6B]11 border border-[#E07A6B]33 transition-colors bg-transparent">
                                삭제
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>"""

content = content.replace(old_goal_list, new_goal_list)

with open("src/App.tsx", "w") as f:
    f.write(content)

