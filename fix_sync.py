import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add isFetchingCloudData state
old_state = """  const [loaded, setLoaded] = useState<boolean>(false);"""
new_state = """  const [loaded, setLoaded] = useState<boolean>(false);
  const [isFetchingCloud, setIsFetchingCloud] = useState<boolean>(true);"""
content = content.replace(old_state, new_state)

# Modify auth state logic
old_auth = """    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();
            setGoals(s.goals || []);
            setXp(s.xp || 0);

            let pts = s.points ?? START_POINTS;
            if (!s.starterGrant && pts < START_POINTS) pts = START_POINTS;

            setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);
            setWeekendMin(s.weekendMin || s.dailyMinutes || 120);
            setSoundOn(s.soundOn ?? true);
            setItems(s.items || {});
            setHeroes(s.heroes || []);

            const prevDays = s.days || {};
            const newDays = { ...prevDays };
            let totalPenalty = 0;
            Object.keys(prevDays).forEach((k) => {
              if (k >= todayKey()) return;
              const entry = prevDays[k];
              if (!entry || entry.penalized) return;
              const undone = (entry.quests || []).filter((q: Quest) => !q.done).length;
              if (undone > 0) totalPenalty += Math.min(undone * PENALTY.PER_QUEST, PENALTY.DAILY_CAP);
              newDays[k] = { ...entry, penalized: true };
            });
            if (totalPenalty > 0) {
              pts = Math.max(0, pts - totalPenalty);
              setTimeout(() => { play("penalty"); showToast(`미수행 패널티 -${totalPenalty}P · 지난 미완료 퀘스트 정산 😿`, 4000); }, 800);
            }
            setPoints(pts);
            setDays(newDays);
          }
        } catch (e) {
          console.error("불러오기 오류", e);
        }
      }
    });"""

new_auth = """    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsFetchingCloud(true);
        try {
          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();
            setGoals(s.goals || []);
            setXp(s.xp || 0);

            let pts = s.points ?? START_POINTS;
            if (!s.starterGrant && pts < START_POINTS) pts = START_POINTS;

            setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);
            setWeekendMin(s.weekendMin || s.dailyMinutes || 120);
            setSoundOn(s.soundOn ?? true);
            setItems(s.items || {});
            setHeroes(s.heroes || []);

            const prevDays = s.days || {};
            const newDays = { ...prevDays };
            let totalPenalty = 0;
            Object.keys(prevDays).forEach((k) => {
              if (k >= todayKey()) return;
              const entry = prevDays[k];
              if (!entry || entry.penalized) return;
              const undone = (entry.quests || []).filter((q: Quest) => !q.done).length;
              if (undone > 0) totalPenalty += Math.min(undone * PENALTY.PER_QUEST, PENALTY.DAILY_CAP);
              newDays[k] = { ...entry, penalized: true };
            });
            if (totalPenalty > 0) {
              pts = Math.max(0, pts - totalPenalty);
              setTimeout(() => { play("penalty"); showToast(`미수행 패널티 -${totalPenalty}P · 지난 미완료 퀘스트 정산 😿`, 4000); }, 800);
            }
            setPoints(pts);
            setDays(newDays);
          }
        } catch (e) {
          console.error("불러오기 오류", e);
        } finally {
          setIsFetchingCloud(false);
        }
      } else {
        setIsFetchingCloud(false);
      }
    });"""
content = content.replace(old_auth, new_auth)

old_save = """  useEffect(() => {
    if (!loaded) return;
    (async () => {"""

new_save = """  useEffect(() => {
    if (!loaded || isFetchingCloud) return;
    (async () => {"""
content = content.replace(old_save, new_save)

with open("src/App.tsx", "w") as f:
    f.write(content)
