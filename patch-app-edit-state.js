import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldState = `  const [editingId, setEditingId] = useState<string | null>(null);  // 수정 중인 퀘스트 id
  const [editName, setEditName] = useState<string>("");
  const [editMin, setEditMin] = useState<number | string>(30);`;

const newState = `  const [editingId, setEditingId] = useState<string | null>(null);  // 수정 중인 퀘스트 id
  const [editName, setEditName] = useState<string>("");
  const [editMin, setEditMin] = useState<number | string>(30);
  const [editReason, setEditReason] = useState<string>("직접 수정한 퀘스트");
  const [editAction, setEditAction] = useState<string>("");`;

const oldStartEdit = `  function startEdit(q: Quest) {
    setEditingId(q.id);
    setEditName(q.name);
    setEditMin(q.minutes);
  }`;

const newStartEdit = `  function startEdit(q: Quest) {
    setEditingId(q.id);
    setEditName(q.name);
    setEditMin(q.minutes);
    setEditReason("직접 수정한 퀘스트");
    setEditAction(q.action || "");
  }`;

const oldSaveEdit = `  function saveEdit() {
    if (!spend(COST.EDIT, "퀘스트 변경")) return;
    setDays((d) => ({
      ...d,
      [today]: {
        ...d[today],
        quests: d[today].quests.map((q) =>
          q.id === editingId ? { ...q, name: editName.trim() || q.name, minutes: Math.max(10, Math.min(90, Number(editMin) || q.minutes)), reason: "직접 수정한 퀘스트" } : q
        ),
      },
    }));
    setEditingId(null);
    showToast(\`퀘스트를 변경했다 (-\${COST.EDIT}P)\`);
  }`;

const newSaveEdit = `  function saveEdit() {
    if (!spend(COST.EDIT, "퀘스트 변경")) return;
    setDays((d) => ({
      ...d,
      [today]: {
        ...d[today],
        quests: d[today].quests.map((q) =>
          q.id === editingId ? { ...q, name: editName.trim() || q.name, minutes: Math.max(10, Math.min(90, Number(editMin) || q.minutes)), reason: editReason, action: editAction || q.action } : q
        ),
      },
    }));
    setEditingId(null);
    showToast(\`퀘스트를 변경했다 (-\${COST.EDIT}P)\`);
  }`;

const aiSuggestFn = `
  async function suggestEdit(q: Quest) {
    const goal = goals.find(g => g.id === q.goalId);
    setGenerating(true);
    try {
      const response = await fetch("/api/coach/suggestEdit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalName: goal?.name || "",
          currentName: editName,
          currentMinutes: editMin
        })
      });
      const data = await response.json();
      if (data.quest) {
        setEditName(data.quest.name);
        setEditMin(data.quest.minutes);
        setEditReason(data.quest.reason || "가이드 추천 퀘스트");
        if (data.quest.action) setEditAction(data.quest.action);
        showToast("가이드의 조언이 반영되었습니다.");
      }
    } catch (e) {
      showToast("조언을 가져오는데 실패했습니다.");
    } finally {
      setGenerating(false);
    }
  }
`;

content = content.replace(oldState, newState);
content = content.replace(oldStartEdit, newStartEdit);
content = content.replace(oldSaveEdit, newSaveEdit + aiSuggestFn);

fs.writeFileSync('src/App.tsx', content);
