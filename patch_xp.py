import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_xp = """    const before = levelInfo(xp).level;
    const after = levelInfo(xp + q.minutes).level;

    const updated = todayQuests.map((x) => (x.id === qid ? { ...x, done: true } : x));
    const allDone = updated.length > 0 && updated.every((x) => x.done);
    const bonusNow = allDone && !todayEntry?.bonus;

    setXp((v) => v + q.minutes);"""

new_xp = """    const buffMultiplier = 1 + (heroes.length * 0.05);
    const gainedXp = Math.floor(q.minutes * buffMultiplier);

    const before = levelInfo(xp).level;
    const after = levelInfo(xp + gainedXp).level;

    const updated = todayQuests.map((x) => (x.id === qid ? { ...x, done: true } : x));
    const allDone = updated.length > 0 && updated.every((x) => x.done);
    const bonusNow = allDone && !todayEntry?.bonus;

    setXp((v) => v + gainedXp);"""

content = content.replace(old_xp, new_xp)

# Also update the toast messages to show gainedXp instead of q.minutes
old_toasts = """    if (after > before) {
      const info = LEVELS[after - 1];
      play("levelup");
      showToast(`레벨 업 팡파르가 울린다! Lv.${after} ${info.title} ${info.avatar}\\n${loot}${dropLine}`, 4500);
    } else if (bonusNow) {
      play("allclear");
      showToast(`올 클리어! +${q.minutes} XP · +${REWARD.QUEST + REWARD.ALLCLEAR}P 🏆\\n${loot}${dropLine}`, 4000);
    } else {
      play("clear");
      showToast(`퀘스트 클리어! +${q.minutes} XP · +${REWARD.QUEST}P ⚔️\\n${loot}${dropLine}`, 3500);
    }

    // 백그라운드 알림 전송
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("수련 완료! ⚔️", {
          body: `"${q.name}" 퀘스트를 성공적으로 마쳤습니다!\\n+${q.minutes} XP 획득`,
        });
      } catch (e) {
        console.error(e);
      }
    }"""

new_toasts = """    if (after > before) {
      const info = LEVELS[after - 1];
      play("levelup");
      showToast(`레벨 업 팡파르가 울린다! Lv.${after} ${info.title} ${info.avatar}\\n${loot}${dropLine}`, 4500);
    } else if (bonusNow) {
      play("allclear");
      showToast(`올 클리어! +${gainedXp} XP · +${REWARD.QUEST + REWARD.ALLCLEAR}P 🏆\\n${loot}${dropLine}`, 4000);
    } else {
      play("clear");
      showToast(`퀘스트 클리어! +${gainedXp} XP · +${REWARD.QUEST}P ⚔️\\n${loot}${dropLine}`, 3500);
    }

    // 백그라운드 알림 전송
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("수련 완료! ⚔️", {
          body: `"${q.name}" 퀘스트를 성공적으로 마쳤습니다!\\n+${gainedXp} XP 획득`,
        });
      } catch (e) {
        console.error(e);
      }
    }"""

content = content.replace(old_toasts, new_toasts)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated XP logic")
