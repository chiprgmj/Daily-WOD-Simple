import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_levels = """const LEVELS = [
  { xp: 0, title: "마을 주민", avatar: "🧒" },
  { xp: 120, title: "수련생", avatar: "🧑🎒" },
  { xp: 360, title: "견습 모험가", avatar: "🧑🌾" },
  { xp: 720, title: "초보 용병", avatar: "🗡️" },
  { xp: 1200, title: "숙련된 용병", avatar: "🤺" },
  { xp: 1800, title: "모험가", avatar: "🥷" },
  { xp: 2500, title: "베테랑 모험가", avatar: "🏹" },
  { xp: 3300, title: "기사", avatar: "🛡️" },
  { xp: 4200, title: "정예 기사", avatar: "⚔️" },
  { xp: 5200, title: "왕실 근위대", avatar: "🏰" },
  { xp: 6400, title: "마스터", avatar: "🧝" },
  { xp: 7800, title: "그랜드 마스터", avatar: "🧙" },
  { xp: 9400, title: "영웅", avatar: "🦸" },
  { xp: 11200, title: "대영웅", avatar: "🦹" },
  { xp: 13200, title: "전설", avatar: "🤴" },
  { xp: 15400, title: "신화", avatar: "🧞" },
  { xp: 18000, title: "불멸자", avatar: "🧛" },
  { xp: 21000, title: "반신", avatar: "👼" },
  { xp: 25000, title: "초월자", avatar: "🌌" },
  { xp: 30000, title: "우주의 지배자", avatar: "👑" },
];"""

new_levels = """const LEVELS = [
  { xp: 0, title: "마을 주민", avatar: "🧒", town: "고요한 시작의 숲" },
  { xp: 120, title: "수련생", avatar: "🧑🎒", town: "초보자의 천막" },
  { xp: 360, title: "견습 모험가", avatar: "🧑🌾", town: "활기찬 야영지" },
  { xp: 720, title: "초보 용병", avatar: "🗡️", town: "먼지 낀 용병 길드" },
  { xp: 1200, title: "숙련된 용병", avatar: "🤺", town: "떠들썩한 주점 뒷골목" },
  { xp: 1800, title: "모험가", avatar: "🥷", town: "상업 도시의 뒷장" },
  { xp: 2500, title: "베테랑 모험가", avatar: "🏹", town: "검은 모루 대장간" },
  { xp: 3300, title: "기사", avatar: "🛡️", town: "새벽 기사단의 전초기지" },
  { xp: 4200, title: "정예 기사", avatar: "⚔️", town: "은빛 성채의 훈련소" },
  { xp: 5200, title: "왕실 근위대", avatar: "🏰", town: "찬란한 왕궁 수비대" },
  { xp: 6400, title: "마스터", avatar: "🧝", town: "비밀스러운 마법탑" },
  { xp: 7800, title: "그랜드 마스터", avatar: "🧙", town: "고대의 대도서관" },
  { xp: 9400, title: "영웅", avatar: "🦸", town: "수정 골짜기 피난처" },
  { xp: 11200, title: "대영웅", avatar: "🦹", town: "비룡의 둥지" },
  { xp: 13200, title: "전설", avatar: "🤴", town: "천공의 부유성" },
  { xp: 15400, title: "신화", avatar: "🧞", town: "정령들의 성소" },
  { xp: 18000, title: "불멸자", avatar: "🧛", town: "시간의 균열 지대" },
  { xp: 21000, title: "반신", avatar: "👼", town: "구름 위의 판테온" },
  { xp: 25000, title: "초월자", avatar: "🌌", town: "별무리의 요람" },
  { xp: 30000, title: "우주의 지배자", avatar: "👑", town: "끝없는 은하의 심장" },
];"""

content = content.replace(old_levels, new_levels)
with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated LEVELS")
