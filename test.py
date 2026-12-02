import re

with open("src/App.tsx", "r") as f:
    content = f.read()

print("unsubAuth block:")
pattern = r"const unsubAuth = onAuthStateChanged\(auth, async \(currentUser\) => \{.*?return \(\) => \{"
match = re.search(pattern, content, re.DOTALL)
if match:
    print(match.group(0)[:500])
else:
    print("Not found")

