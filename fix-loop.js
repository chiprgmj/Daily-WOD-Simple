import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldSaveEffect = `        const jsonPayload = JSON.stringify(payload);
        await storageHelper.set(STORAGE_KEY, jsonPayload);
        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
        }`;

const newSaveEffect = `        const jsonPayload = JSON.stringify(payload);
        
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
        }`;

content = content.replace(oldSaveEffect, newSaveEffect);
fs.writeFileSync('src/App.tsx', content);
