import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_add_quest = """  function addQuest() {
    const name = addName.trim();
    if (!name || !addGoalId) return;

    let usedFree = false;"""

new_add_quest = """  function addQuest() {
    const name = addName.trim();
    if (!addGoalId) {
      showToast("어떤 목표와 관련된 퀘스트인지 선택해주세요!");
      return;
    }
    if (!name) {
      showToast("수행할 구체적인 행동(이름)을 입력해주세요!");
      return;
    }

    let usedFree = false;"""

if old_add_quest in content:
    content = content.replace(old_add_quest, new_add_quest)

with open("src/App.tsx", "w") as f:
    f.write(content)
