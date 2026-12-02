import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace('console.error("불러오기 오류", e);', 'console.warn("오프라인 상태이거나 불러오기를 실패했습니다. 로컬 데이터를 사용합니다.");')

with open("src/App.tsx", "w") as f:
    f.write(content)
