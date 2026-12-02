import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Make the save block log things and show a toast maybe? Or just log
old_save = """        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
        }"""
new_save = """        if (user) {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
        }"""
content = content.replace(old_save, new_save)

with open("src/App.tsx", "w") as f:
    f.write(content)
