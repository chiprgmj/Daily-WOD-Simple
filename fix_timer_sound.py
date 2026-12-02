import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add timerSoundOn state
sound_state_code = """  const [soundOn, setSoundOn] = useState<boolean>(true);
  const soundOnRef = useRef<boolean>(true);           // 타이머 콜백에서 최신 값을 읽기 위한 ref
  const audioRef = useRef<AudioContext | null>(null);
  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);"""

sound_state_new = """  const [soundOn, setSoundOn] = useState<boolean>(true);
  const soundOnRef = useRef<boolean>(true);           // 타이머 콜백에서 최신 값을 읽기 위한 ref
  const [timerSoundOn, setTimerSoundOn] = useState<boolean>(true);
  const timerSoundOnRef = useRef<boolean>(true);
  const audioRef = useRef<AudioContext | null>(null);
  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);
  useEffect(() => { timerSoundOnRef.current = timerSoundOn; }, [timerSoundOn]);"""

content = content.replace(sound_state_code, sound_state_new)

# Modify timer to check timerSoundOnRef
timer_code = """        if (r - 1 <= 10) {
          play("tick");
        } else {
          play(workSound);
        }"""
timer_new = """        if (timerSoundOnRef.current) {
          if (r - 1 <= 10) {
            play("tick");
          } else {
            play(workSound);
          }
        }"""

content = content.replace(timer_code, timer_new)

# Add toggle button in active quest controls
controls_code = """                            <div className="flex gap-4 w-full flex-wrap sm:flex-nowrap">
                              <button onClick={() => { play(running ? "pause" : "resume"); setRunning((r) => !r); }}
                                className="flex-1 py-3 px-4 bg-[#1C2130] border border-[#2E3650] rounded-2xl font-bold text-[#E07A6B] hover:bg-[#232A3D] transition-colors text-sm">
                                {running ? "일시정지" : "재개"}
                              </button>
                              <button onClick={() => completeQuest(activeQ.id)}
                                className="flex-1 py-3 px-4 bg-[#7BC98F] text-[#0E1A12] rounded-2xl font-bold hover:brightness-110 transition-all shadow-[0_0_15px_rgba(123,201,143,0.3)] text-sm">
                                즉시 완료
                              </button>
                              <button onClick={stopTimer}
                                className="px-4 py-3 border border-[#2E3650] bg-transparent text-[#8B93A7] hover:text-[#EDEAE0] rounded-2xl transition-colors text-sm">
                                중단
                              </button>
                            </div>"""

controls_new = """                            <div className="flex gap-4 w-full flex-wrap sm:flex-nowrap">
                              <button onClick={() => { play(running ? "pause" : "resume"); setRunning((r) => !r); }}
                                className="flex-1 py-3 px-4 bg-[#1C2130] border border-[#2E3650] rounded-2xl font-bold text-[#E07A6B] hover:bg-[#232A3D] transition-colors text-sm">
                                {running ? "일시정지" : "재개"}
                              </button>
                              <button onClick={() => setTimerSoundOn(!timerSoundOn)}
                                className="flex-1 py-3 px-4 bg-[#1C2130] border border-[#2E3650] rounded-2xl font-bold text-[#6FA8DC] hover:bg-[#232A3D] transition-colors text-sm">
                                {timerSoundOn ? "작업음 끄기" : "작업음 켜기"}
                              </button>
                              <button onClick={() => completeQuest(activeQ.id)}
                                className="flex-1 py-3 px-4 bg-[#7BC98F] text-[#0E1A12] rounded-2xl font-bold hover:brightness-110 transition-all shadow-[0_0_15px_rgba(123,201,143,0.3)] text-sm">
                                즉시 완료
                              </button>
                              <button onClick={stopTimer}
                                className="px-4 py-3 border border-[#2E3650] bg-transparent text-[#8B93A7] hover:text-[#EDEAE0] rounded-2xl transition-colors text-sm">
                                중단
                              </button>
                            </div>"""

content = content.replace(controls_code, controls_new)

with open("src/App.tsx", "w") as f:
    f.write(content)
