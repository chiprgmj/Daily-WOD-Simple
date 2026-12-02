import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Remove XP buff logic
old_xp_logic = """    const buffMultiplier = 1 + (heroes.length * 0.05);
    const gainedXp = Math.floor(q.minutes * buffMultiplier);"""

new_xp_logic = """    const gainedXp = q.minutes;"""

content = content.replace(old_xp_logic, new_xp_logic)

# Remove XP buff text in heroes tab
old_heroes_text = "{heroes.length > 0 && ` 현재 ${heroes.length}명의 영웅이 전당에 기록되어 전역 XP 버프(+${heroes.length * 5}%)가 적용 중입니다!`}"
new_heroes_text = "{heroes.length > 0 && ` 현재 ${heroes.length}명의 영웅이 전당에 기록되어 있습니다.`}"

content = content.replace(old_heroes_text, new_heroes_text)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Removed XP Buff")
