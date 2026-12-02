import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_req = """        body: JSON.stringify({
          goals: goalsSummary,
          targetGoalId: addGoalId || "",
          historyLines,
          userState: {"""

new_req = """        body: JSON.stringify({
          goals: goalsSummary,
          targetGoalId: addGoalId || "",
          historyLines,
          targetMinutes: Number(addMin) || 30,
          userState: {"""

content = content.replace(old_req, new_req)

with open("src/App.tsx", "w") as f:
    f.write(content)

with open("server.ts", "r") as f:
    server_content = f.read()

old_server = """app.post("/api/coach/addQuest", async (req, res) => {
  try {
    const { goals, targetGoalId, historyLines, userState } = req.body;
    const client = getAIClient();

    const prompt = `너는 16비트 레트로 게임의 현명한 길드 가이드다. 사용자를 '용사'로 지칭한다.
아래 목표들 중에서 특정 목표(ID: ${targetGoalId || "아무거나"})에 관련된 짧은 수련(마이크로 퀘스트)을 딱 하나 추천해라.
퀘스트 이름은 구체적이고 즉시 실행 가능한 행동이어야 하며, 10~60분 사이로 설정하라.
과거 기록과 겹치지 않게 참신한 행동으로 추천하라."""

new_server = """app.post("/api/coach/addQuest", async (req, res) => {
  try {
    const { goals, targetGoalId, historyLines, userState, targetMinutes } = req.body;
    const client = getAIClient();

    const prompt = `너는 16비트 레트로 게임의 현명한 길드 가이드다. 사용자를 '용사'로 지칭한다.
아래 목표들 중에서 특정 목표(ID: ${targetGoalId || "아무거나"})에 관련된 짧은 수련(마이크로 퀘스트)을 딱 하나 추천해라.
퀘스트 이름은 구체적이고 즉시 실행 가능한 행동이어야 하며, 분량은 요청된 시간인 ${targetMinutes || "10~60"}분에 맞게 설정하라.
과거 기록과 겹치지 않게 참신한 행동으로 추천하라."""

server_content = server_content.replace(old_server, new_server)

old_server_json = """"minutes": 30,"""
new_server_json = """"minutes": ${targetMinutes || 30},"""
server_content = server_content.replace(old_server_json, new_server_json)

with open("server.ts", "w") as f:
    f.write(server_content)
