import re

with open("server.ts", "r") as f:
    content = f.read()

endpoint_code = """app.post("/api/coach/addQuest", async (req, res) => {
  try {
    const { goals, targetGoalId, historyLines, userState } = req.body;
    const client = getAIClient();

    const prompt = `너는 16비트 레트로 게임의 현명한 길드 가이드다. 사용자를 '용사'로 지칭한다.
아래 목표들 중에서 특정 목표(ID: ${targetGoalId || "아무거나"})에 관련된 짧은 수련(마이크로 퀘스트)을 딱 하나 추천해라.
퀘스트 이름은 구체적이고 즉시 실행 가능한 행동이어야 하며, 10~60분 사이로 설정하라.
과거 기록과 겹치지 않게 참신한 행동으로 추천하라.

[용사의 현재 상태]
- Lv.${userState?.level || 1} ${userState?.title || "수련생"} · 연속 수행 ${userState?.streak || 0}일

[용사의 목표들]
${goals && goals.length > 0 ? goals.map((g: any) => `- id:"${g.id}" 목표:"${g.name}" ${g.note ? `메모: ${g.note}` : ""}`).join("\\n") : "목표 없음"}

[최근 7일 수행 기록]
${historyLines && historyLines.length > 0 ? historyLines.join("\\n") : "기록 없음"}

반드시 아래 JSON 스키마를 엄격하게 지켜라:
{
  "goalId": "선택된 목표의 ID (문자열, 없으면 직접 생성)",
  "name": "구체적인 행동 (예: 포트폴리오 1페이지 디자인하기)",
  "minutes": 30,
  "reason": "왜 이 퀘스트가 지금 필요한지 짧은 조언 (길드 가이드 말투)",
  "action": "battle|mine|build|study|train|rest 중 하나"
}`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "{}";
    const result = JSON.parse(text);
    res.json({ quest: result });
  } catch (error: any) {
    console.error("AI Quest Error:", error);
    res.status(500).json({ error: "Failed to generate quest" });
  }
});
"""

# Insert it before app.post("/api/coach/quote"
if "app.post(\"/api/coach/quote\"" in content:
    content = content.replace("app.post(\"/api/coach/quote\"", endpoint_code + "\napp.post(\"/api/coach/quote\"")

with open("server.ts", "w") as f:
    f.write(content)
