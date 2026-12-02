import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldAuth = `    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsFetchingCloud(true);
        try {
          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();
            
            // 데이터 날아감 방지: 클라우드의 데이터가 비어있다면, 로컬 스토리지에 데이터가 있는지 확인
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
              const undone = (entry.quests || []).filter((q: Quest) => !q.done).length;
              if (undone > 0) totalPenalty += Math.min(undone * PENALTY.PER_QUEST, PENALTY.DAILY_CAP);
              newDays[k] = { ...entry, penalized: true };
            });
            if (totalPenalty > 0) {
              pts = Math.max(0, pts - totalPenalty);
              setTimeout(() => { play("penalty"); showToast(\`미수행 패널티 -\${totalPenalty}P · 지난 미완료 퀘스트 정산 😿\`, 4000); }, 800);
            }
            setPoints(pts);
            setDays(newDays);
          }
        } catch (e) {
          console.warn("오프라인 상태이거나 불러오기를 실패했습니다. 로컬 데이터를 사용합니다.");
        } finally {
          setIsFetchingCloud(false);
        }
      } else {
        setIsFetchingCloud(false);
      }
    });
    return unsubAuth;`;

const newAuth = `    let unsubSnapshot = () => {};
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsFetchingCloud(true);
        try {
          unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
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
                      // Force a save to cloud so it populates
                      await setDoc(doc(db, "users", currentUser.uid), { ...localData, lastLogin: new Date().toISOString() }, { merge: true });
                      return;
                  }
              }

              // Update local state ONLY if the cloud data is different from what we just wrote
              // We can use a timestamp or just assume onSnapshot will keep us in sync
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
                const undone = (entry.quests || []).filter((q: Quest) => !q.done).length;
                if (undone > 0) totalPenalty += Math.min(undone * PENALTY.PER_QUEST, PENALTY.DAILY_CAP);
                newDays[k] = { ...entry, penalized: true };
              });
              if (totalPenalty > 0) {
                pts = Math.max(0, pts - totalPenalty);
                setTimeout(() => { play("penalty"); showToast(\`미수행 패널티 -\${totalPenalty}P · 지난 미완료 정산 😿\`, 4000); }, 800);
              }
              setPoints(pts);
              setDays(newDays);
            } else {
               // Document doesn't exist yet, we will save it soon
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
    };`;

content = content.replace(oldAuth, newAuth);
fs.writeFileSync('src/App.tsx', content);
