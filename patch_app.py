import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Replace getDoc with onSnapshot
old_auth = """        try {
          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();"""

new_auth = """        try {
          // Listen to changes in real-time
          const unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
            if (snap.exists()) {
              const s = snap.data();
              // Prevent overwriting local data if cloud is empty and local has data
              const cloudGoals = s.goals || [];
              const localStr = await storageHelper.get(STORAGE_KEY);
              if (cloudGoals.length === 0 && localStr) {
                  const localData = JSON.parse(localStr);
                  if (localData.goals && localData.goals.length > 0) {
                      console.log("클라우드 데이터가 비어있어 로컬 데이터를 유지합니다.");
                      setIsFetchingCloud(false);
                      return;
                  }
              }

              // Update state from cloud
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
                const undone = (entry.quests || []).filter((q: any) => !q.done).length;
                if (undone > 0) totalPenalty += Math.min(undone * PENALTY.PER_QUEST, PENALTY.DAILY_CAP);
                newDays[k] = { ...entry, penalized: true };
              });
              if (totalPenalty > 0) {
                pts = Math.max(0, pts - totalPenalty);
                setTimeout(() => { play("penalty"); showToast(`미수행 패널티 -${totalPenalty}P · 지난 미완료 정산 😿`, 4000); }, 800);
              }
              setPoints(pts);
              setDays(newDays);
            }
            setIsFetchingCloud(false);
          }, (err) => {
            console.warn("Snapshot error:", err);
            setIsFetchingCloud(false);
          });
          
          return () => {
            unsubSnapshot();
          };
"""

# Wait, this is a bit messy. Let me use edit_file or a python regex
