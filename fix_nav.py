import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace("""{ key: "today", label: "⚔️ 오늘의 WOD", badge: todayQuests.filter(q => !q.done).length , hiddenMobile: true },""", """{ key: "today", label: "⚔️ 오늘의 WOD", badge: todayQuests.filter(q => !q.done).length },""")
content = content.replace("""className={`w-full py-3 px-4 rounded-xl font-bold text-left flex items-center justify-between transition-all ${item.hiddenMobile ? "hidden lg:flex" : ""}`}""", """className={`w-full py-3 px-4 rounded-xl font-bold text-left flex items-center justify-between transition-all`}""")

with open("src/App.tsx", "w") as f:
    f.write(content)
