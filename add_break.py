import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Add states
old_states = """  const [remaining, setRemaining] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const tickRef = useRef<any>(null);"""

new_states = """  const [remaining, setRemaining] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const tickRef = useRef<any>(null);

  // ── 휴식 타이머 ──
  const [breakPromptFor, setBreakPromptFor] = useState<string | null>(null);
  const [breakRemaining, setBreakRemaining] = useState<number>(0);
  const [breakRunning, setBreakRunning] = useState<boolean>(false);
  const breakTickRef = useRef<any>(null);"""

content = content.replace(old_states, new_states)

# 2. Add break effect
old_effect = """  useEffect(() => {
    const q = todayQuests.find((x) => x.id === activeQuest);"""

new_effect = """  useEffect(() => {
    if (breakRunning) {
      breakTickRef.current = setInterval(() => {
        setBreakRemaining((r) => {
          if (r <= 1) {
            clearInterval(breakTickRef.current);
            setBreakRunning(false);
            play("levelup");
            showToast("휴식 시간이 끝났습니다! 모험을 다시 시작할 시간입니다.", 5000);
            if (Notification.permission === "granted") {
              new Notification("휴식 종료!", { body: "휴식 시간이 끝났습니다! 모험을 다시 시작할 시간입니다." });
            }
            return 0;
          }
          return r - 1;
        });
      }, 1000);
    } else {
      if (breakTickRef.current) clearInterval(breakTickRef.current);
    }
    return () => clearInterval(breakTickRef.current);
  }, [breakRunning]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const q = todayQuests.find((x) => x.id === activeQuest);"""

content = content.replace(old_effect, new_effect)

# 3. Add to completeQuest
old_complete = """  function completeQuest(qid: string) {
    if (activeQuest === qid) {
      stopTimer();
    }"""

new_complete = """  function completeQuest(qid: string) {
    if (activeQuest === qid) {
      stopTimer();
    }
    setBreakPromptFor(qid);"""

content = content.replace(old_complete, new_complete)

# 4. Add UI elements at the bottom
old_ui_bottom = """      {/* ── 공유 모달 ── */}"""

new_ui_bottom = """      {/* ── 휴식 타이머 프롬프트 ── */}
      {breakPromptFor && !breakRunning && (
        <div className="fixed inset-0 bg-[#0C0F16]/90 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-[#141824] rounded-3xl p-6 md:p-8 w-full max-w-sm relative border border-[#2E3650] shadow-2xl text-center">
            <div className="text-4xl mb-4">⛺</div>
            <div className="text-xl font-bold text-[#E8B44C] mb-2 uppercase tracking-tight">수련 완료! 휴식이 필요하신가요?</div>
            <div className="text-sm text-[#8B93A7] mb-6">체력 회복을 위해 잠시 휴식 타이머를 설정할 수 있습니다.</div>
            
            <div className="flex gap-3 justify-center mb-6">
              {[5, 10, 15].map((m) => (
                <button key={m} onClick={() => {
                  if (Notification.permission === "default") {
                    Notification.requestPermission();
                  }
                  setBreakRemaining(m * 60);
                  setBreakRunning(true);
                  setBreakPromptFor(null);
                }} className="px-4 py-2 bg-[#1C2130] text-[#EDEAE0] font-bold rounded-xl border border-[#2E3650] hover:bg-[#2E3650] transition-colors">
                  {m}분
                </button>
              ))}
            </div>
            
            <button onClick={() => setBreakPromptFor(null)} className="text-[#8B93A7] text-sm hover:text-[#EDEAE0] transition-colors">
              건너뛰기
            </button>
          </div>
        </div>
      )}

      {/* ── 휴식 타이머 플로팅 ── */}
      {breakRunning && (
        <div className="fixed bottom-24 right-4 z-[90] bg-[#1C2130] rounded-2xl p-4 shadow-xl border border-[#7BC98F] flex items-center gap-4 cursor-pointer hover:brightness-110 transition-all"
          onClick={() => {
            if (window.confirm("휴식 타이머를 취소하시겠습니까?")) {
              setBreakRunning(false);
              setBreakRemaining(0);
            }
          }}>
          <div className="text-2xl animate-pulse">⛺</div>
          <div>
            <div className="text-xs text-[#7BC98F] font-bold tracking-wider">휴식 중</div>
            <div className="text-lg text-[#EDEAE0] font-mono font-bold mt-1">
              {Math.floor(breakRemaining / 60).toString().padStart(2, "0")}:
              {(breakRemaining % 60).toString().padStart(2, "0")}
            </div>
          </div>
        </div>
      )}

      {/* ── 공유 모달 ── */}"""

content = content.replace(old_ui_bottom, new_ui_bottom)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Added Break Timer")
