import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_levels = """const LEVELS = [
  { xp: 0, title: "수련생", avatar: "🧒" },
  { xp: 120, title: "견습 모험가", avatar: "🧑🎒" },
  { xp: 360, title: "모험가", avatar: "🤺" },
  { xp: 720, title: "숙련자", avatar: "🥷" },
  { xp: 1200, title: "정예", avatar: "🧝" },
  { xp: 1800, title: "달인", avatar: "🧙" },
  { xp: 2700, title: "대가", avatar: "🦸" },
  { xp: 3900, title: "전설", avatar: "🤴" },
  { xp: 5400, title: "신화", avatar: "🧞" },
  { xp: 7500, title: "초월자", avatar: "🧘" },
];"""

new_levels = """const LEVELS = [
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

content = content.replace(old_levels, new_levels)

old_tier = """function getHeroTier(level: number) {
  if (level <= 2) return 1;
  if (level <= 4) return 2;
  if (level <= 6) return 3;
  if (level <= 8) return 4;
  return 5;
}"""

new_tier = """function getHeroTier(level: number) {
  if (level <= 4) return 1;
  if (level <= 8) return 2;
  if (level <= 12) return 3;
  if (level <= 16) return 4;
  return 5;
}"""

content = content.replace(old_tier, new_tier)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated levels to 20")
