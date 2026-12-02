import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Find the useEffect for saving and add a debounce + useRef
const oldSaveEffect = `  useEffect(() => {
    if (!loaded || isFetchingCloud) return;
    (async () => {
      try {
        const payload = { goals, xp, points, weekdayMin, weekendMin, days, items,
      heroes, soundOn, starterGrant: true };
        
        let computedStreak = 0;
        for (let i = 0; i < 365; i++) {
          const k = todayKey(-i);
          const dq = days[k]?.quests || [];
          if (dq.some((q) => q.done)) computedStreak++;
          else if (i === 0) continue;
          else break;
        }

        const jsonPayload = JSON.stringify(payload);
        
        // Prevent infinite loops by comparing with the last saved payload
        const lastSaved = await storageHelper.get("last_sync_payload");
        if (lastSaved === jsonPayload) {
            return; // No actual changes, skip sync
        }
        
        await storageHelper.set(STORAGE_KEY, jsonPayload);
        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          await storageHelper.set("last_sync_payload", jsonPayload);
          console.log("Cloud sync successful");
        }
      } catch (e) {
        console.warn("저장 실패", e);
      }
    })();
  }, [goals, xp, points, weekdayMin, weekendMin, days, items,
      heroes, soundOn, loaded, user, isFetchingCloud]);`;

const newSaveEffect = `  const lastSyncPayloadRef = useRef<string | null>(null);
  
  useEffect(() => {
    if (!loaded || isFetchingCloud) return;
    
    const payload = { goals, xp, points, weekdayMin, weekendMin, days, items,
      heroes, soundOn, starterGrant: true };
        
    let computedStreak = 0;
    for (let i = 0; i < 365; i++) {
      const k = todayKey(-i);
      const dq = days[k]?.quests || [];
      if (dq.some((q) => q.done)) computedStreak++;
      else if (i === 0) continue;
      else break;
    }

    const jsonPayload = JSON.stringify(payload);
    
    // Prevent infinite loops by comparing with the last saved payload synchronously
    if (lastSyncPayloadRef.current === jsonPayload) {
        return; // No actual changes, skip sync
    }
    
    // Save locally immediately
    storageHelper.set(STORAGE_KEY, jsonPayload);
    lastSyncPayloadRef.current = jsonPayload;

    // Debounce cloud sync to avoid quota exhaustion
    const syncTimeout = setTimeout(async () => {
      if (user) {
        try {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
        } catch (e) {
          console.warn("클라우드 저장 실패", e);
        }
      }
    }, 2000); // 2 second debounce

    return () => clearTimeout(syncTimeout);
  }, [goals, xp, points, weekdayMin, weekendMin, days, items,
      heroes, soundOn, loaded, user, isFetchingCloud]);`;

// 2. Also fix onSnapshot to update lastSyncPayloadRef so it doesn't trigger a re-save
const oldAuth = `          unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
            if (snap.exists()) {
              const s = snap.data();
              const cloudGoals = s.goals || [];`;

const newAuth = `          unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
            // Ignore events that are caused by local writes
            if (snap.metadata.hasPendingWrites) return;

            if (snap.exists()) {
              const s = snap.data();
              const cloudGoals = s.goals || [];`;

let modified = content.replace(oldSaveEffect, newSaveEffect);
modified = modified.replace(oldAuth, newAuth);

fs.writeFileSync('src/App.tsx', modified);
