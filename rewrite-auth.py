import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Replace the specific block
# Look for: const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
# Up to: return unsubAuth;

pattern = r"const unsubAuth = onAuthStateChanged\(auth, async \(currentUser\) => \{.*?return unsubAuth;"
match = re.search(pattern, content, re.DOTALL)
if match:
    new_auth = """let unsubSnapshot = () => {};
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsFetchingCloud(true);
        try {
          unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
            if (snap.exists()) {
              const s = snap.data();
              const cloudGoals = s.goals || [];
              const localStr = await storageHelper.get(STORAGE_KEY);
              if (cloudGoals.length === 0 && localStr) {
                  const localData = JSON.parse(localStr);
                  if (localData.goals && localData.goals.length > 0) {
                      console.log("클라우드 데이터가 비어있어 로컬 데이터를 유지합니다.");
                      setIsFetchingCloud(false);
                      await setDoc(doc(db, "users", currentUser.uid), { ...localData, lastLogin: new Date().toISOString() }, { merge: true });
                      return;
                  }
              }

              setGoals(cloudGoals);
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
                const undone = (entry.quests || []).filter((q) => !q.done).length;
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
            setIsFetchingCloud(false);
          }, (err) => {
            console.warn("Snapshot error:", err);
            setIsFetchingCloud(false);
          });
        } catch (e) {
          console.warn("오프라인 상태이거나 불러오기를 실패했습니다. 로컬 데이터를 사용합니다.");
          setIsFetchingCloud(false);
        }
      } else {
        unsubSnapshot();
        setIsFetchingCloud(false);
      }
    });
    return () => {
      unsubAuth();
      unsubSnapshot();
    };"""
    content = content.replace(match.group(0), new_auth)
    with open("src/App.tsx", "w") as f:
        f.write(content)
    print("Replaced!")
else:
    print("Not found")
