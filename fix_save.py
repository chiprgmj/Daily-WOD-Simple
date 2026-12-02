import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_code = """        await storageHelper.set(STORAGE_KEY, JSON.stringify(payload));
        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...payload, streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
        }"""

new_code = """        const jsonPayload = JSON.stringify(payload);
        await storageHelper.set(STORAGE_KEY, jsonPayload);
        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
        }"""

content = content.replace(old_code, new_code)

with open("src/App.tsx", "w") as f:
    f.write(content)
