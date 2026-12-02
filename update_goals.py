import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Update Goal interface
old_goal_iface = """interface Goal {
  id: string;
  name: string;
  deadline: string | null;
  note: string;
  color: string;
}"""

new_goal_iface = """interface Goal {
  id: string;
  name: string;
  deadline: string | null;
  note: string;
  color: string;
  stars?: number;
}"""
content = content.replace(old_goal_iface, new_goal_iface)

# 2. Add goalStars state
old_form_state = """  // ── 폼 상태 ──
  const [goalName, setGoalName] = useState<string>("");
  const [goalDeadline, setGoalDeadline] = useState<string>("");
  const [goalNote, setGoalNote] = useState<string>("");"""

new_form_state = """  // ── 폼 상태 ──
  const [goalName, setGoalName] = useState<string>("");
  const [goalDeadline, setGoalDeadline] = useState<string>("");
  const [goalNote, setGoalNote] = useState<string>("");
  const [goalStars, setGoalStars] = useState<number>(1);"""
content = content.replace(old_form_state, new_form_state)

# 3. Update addGoal logic
old_add_goal = """    const g: Goal = {
      id: uid(),
      name: goalName.trim(),
      deadline: goalDeadline || null,
      note: goalNote.trim(),
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
    };
    setGoals((gs) => [...gs, g]);
    setGoalName(""); setGoalDeadline(""); setGoalNote("");"""

new_add_goal = """    const g: Goal = {
      id: uid(),
      name: goalName.trim(),
      deadline: goalDeadline || null,
      note: goalNote.trim(),
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
      stars: goalStars,
    };
    setGoals((gs) => [...gs, g]);
    setGoalName(""); setGoalDeadline(""); setGoalNote(""); setGoalStars(1);"""
content = content.replace(old_add_goal, new_add_goal)

# 4. Update Goal UI (form)
old_goal_inputs = """                    <div>
                      <label className="block text-xs font-bold text-[#8B93A7] uppercase tracking-wider mb-1.5">목표 이름</label>
                      <input value={goalName} onChange={(e) => setGoalName(e.target.value)}
                        placeholder="목표 (예: 코딩 테스트 합격하기)"
                        className="w-full px-4 py-3 rounded-xl text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">"""

new_goal_inputs = """                    <div>
                      <label className="block text-xs font-bold text-[#8B93A7] uppercase tracking-wider mb-1.5">목표 이름</label>
                      <div className="flex items-center gap-2">
                        <input value={goalName} onChange={(e) => setGoalName(e.target.value)}
                          placeholder="목표 (예: 코딩 테스트 합격하기)"
                          className="flex-1 px-4 py-3 rounded-xl text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                        <div className="flex items-center bg-[#0C0F16] border border-[#2E3650] rounded-xl px-3 py-3 gap-1">
                          {[1, 2, 3].map((star) => (
                            <button key={star} onClick={() => setGoalStars(star)} className={`text-lg transition-colors ${goalStars >= star ? "text-[#E8B44C]" : "text-[#2E3650]"} hover:scale-110`} title="중요도">
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">"""
content = content.replace(old_goal_inputs, new_goal_inputs)

# 5. Show stars in existing goals list
old_goal_render = """                                <div className="font-bold text-sm text-[#EDEAE0]">{g.name}</div>
                                <div className="mono text-xs text-[#8B93A7] mt-1">
                                  {g.deadline ? `${g.deadline} (D-${d})` : "기한 없음"}{g.note ? ` · ${g.note}` : ""}
                                </div>"""

new_goal_render = """                                <div className="font-bold text-sm text-[#EDEAE0]">
                                  {g.name}
                                  <span className="ml-2 text-[#E8B44C] text-xs">{"★".repeat(g.stars || 1)}</span>
                                </div>
                                <div className="mono text-xs text-[#8B93A7] mt-1">
                                  {g.deadline ? `${g.deadline} (D-${d})` : "기한 없음"}{g.note ? ` · ${g.note}` : ""}
                                </div>"""
content = content.replace(old_goal_render, new_goal_render)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated Goals to have stars")
