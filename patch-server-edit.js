import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');
const suggestEditEndpoint = `
app.post("/api/coach/suggestEdit", async (req, res) => {
  try {
    const { goalName, currentName, currentMinutes } = req.body;
    const client = getAIClient();
    const prompt = \`너는 16비트 레트로 게임의 현명한 길드 가이드다. 사용자를 '용사'로 지칭한다.
용사가 기존의 퀘스트를 수정하려고 조언을 구하고 있다.
관련 목표: \${goalName || "일반 수련"}
현재 퀘스트 이름: \${currentName}
현재 배정된 시간: \${currentMinutes}분

이 퀘스트를 더 구체적이고 당장 실행하기 좋게 다듬어 주거나, 목표에 맞게 더 좋은 방향으로 개선해라.
만약 현재 이름이 너무 추상적이라면(예: '코딩하기'), 구체적인 행동(예: 'React 컴포넌트 1개 리팩토링')으로 바꿔라.
시간은 10분에서 90분 사이로 제안하되, 기존 시간을 참고하라.

반드시 아래 JSON 스키마를 엄격하게 지켜라:
{
  "name": "구체적인 행동",
  "minutes": 30,
  "reason": "왜 이렇게 변경하는게 더 좋은지 짧은 조언 (길드 가이드 말투)",
  "action": "battle|mine|build|study|train|rest 중 하나"
}\`;

    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "{}";
    const result = JSON.parse(text);
    res.json({ quest: result });
  } catch (error: any) {
    console.error("AI Quest Suggest Edit Error:", error);
    res.status(500).json({ error: error.message || "Failed to suggest quest edit" });
  }
});
`;

if (!content.includes('/api/coach/suggestEdit')) {
    content = content.replace('app.post("/api/coach/quote"', suggestEditEndpoint + '\napp.post("/api/coach/quote"');
    fs.writeFileSync('server.ts', content);
}
