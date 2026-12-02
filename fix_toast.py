import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_toasts = """    if (after > before) {
      const info = LEVELS[after - 1];
      play("levelup");
      showToast(`레벨 업 팡파르가 울린다! Lv.${after} ${info.title} ${info.avatar}\\n${loot}${dropLine}`, 4500);
    } else if (bonusNow) {
      play("allclear");
      showToast(`올 클리어! +${gainedXp} XP · +${REWARD.QUEST + REWARD.ALLCLEAR}P 🏆\\n${loot}${dropLine}`, 4000);
    } else {
      play("clear");
      showToast(`퀘스트 클리어! +${gainedXp} XP · +${REWARD.QUEST}P ⚔️\\n${loot}${dropLine}`, 3500);
    }"""

new_toasts = """    const motives = ["잘 해냈습니다, 용사여!", "위대한 한 걸음입니다!", "목표에 한층 더 가까워졌습니다!", "이 기세를 몰아 계속 전진합시다!"];
    const m = motives[Math.floor(Math.random() * motives.length)];

    if (after > before) {
      const info = LEVELS[after - 1];
      play("levelup");
      showToast(`레벨 업 팡파르가 울린다! Lv.${after} ${info.title} ${info.avatar}\\n🎉 "눈부신 성장입니다!"\\n${loot}${dropLine}`, 4500);
    } else if (bonusNow) {
      play("allclear");
      showToast(`올 클리어! +${gainedXp} XP · +${REWARD.QUEST + REWARD.ALLCLEAR}P 🏆\\n🔥 "오늘의 훈련을 완벽하게 마쳤습니다!"\\n${loot}${dropLine}`, 4000);
    } else {
      play("clear");
      showToast(`퀘스트 클리어! +${gainedXp} XP · +${REWARD.QUEST}P ⚔️\\n✨ "${m}"\\n${loot}${dropLine}`, 3500);
    }"""

content = content.replace(old_toasts, new_toasts)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated Toasts")
