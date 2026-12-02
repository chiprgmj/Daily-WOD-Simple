import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace('{ key: "goals", label: "📜 목표 관리" }\n                { key: "heroes", label: "👑 영웅의 전당" }', '{ key: "goals", label: "📜 목표 관리" },\n                { key: "heroes", label: "👑 영웅의 전당" }')

with open("src/App.tsx", "w") as f:
    f.write(content)
