import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldSave = `    // Debounce cloud sync to avoid quota exhaustion
    const syncTimeout = setTimeout(async () => {
      if (user) {
        try {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
        } catch (e) {
          console.warn("클라우드 저장 실패", e);
        }
      }
    }, 2000); // 2 second debounce`;

const newSave = `    // Debounce cloud sync to avoid quota exhaustion
    const syncTimeout = setTimeout(async () => {
      // If we already hit a quota error this session, don't spam the server
      if (window._quotaExceeded) return;

      if (user) {
        try {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
        } catch (e: any) {
          if (e.code === 'resource-exhausted' || e.message?.includes('Quota')) {
             console.error("Firebase Quota Exceeded. Disabling cloud sync for this session.");
             window._quotaExceeded = true;
          } else {
             console.warn("클라우드 저장 실패", e);
          }
        }
      }
    }, 5000); // 5 second debounce`;

content = content.replace(oldSave, newSave);

fs.writeFileSync('src/App.tsx', content);
