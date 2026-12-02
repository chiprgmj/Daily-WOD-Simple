import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_map = "{todayQuests.map((q) => {"
new_map = """{[...todayQuests].sort((a, b) => {
                        const gA = goals.find(g => g.id === a.goalId);
                        const gB = goals.find(g => g.id === b.goalId);
                        return (gB?.stars || 1) - (gA?.stars || 1);
                      }).map((q) => {"""

content = content.replace(old_map, new_map)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Sorted quests by priority")
