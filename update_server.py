import re

with open("server.ts", "r") as f:
    content = f.read()

# Add quote generation endpoint
quote_endpoint = """
app.post("/api/coach/quote", async (req, res) => {
  try {
    const { heroTitle, goals, stats } = req.body;
    const client = getAIClient();
    
    const prompt = `당신은 판타지 세계관의 대서사시를 기록하는 음유시인입니다.
다음 용사의 정보와 목표를 바탕으로, 용사를 찬양하거나 수식하는 멋진 한 줄의 소개 문구를 작성해주세요.
(예: "끝없는 마법의 숲을 개척하며 100번의 검을 휘두른 모험가", "[토익 900점]이라는 전설을 향해 묵묵히 전진하는 자")
반드시 한 줄의 완성된 문장으로 작성하며, 존댓말을 쓰지 말고 시적인 느낌을 주세요.

[용사 타이틀] ${heroTitle}
[현재 목표 리스트]
${goals && goals.length > 0 ? goals.map((g: any) => `- ${g.name}`).join("\\n") : "현재 명확한 목표는 없으나 끝없이 성장 중"}
[스탯] 누적 경험치: ${stats.xp}, 연속 수련: ${stats.streak}일`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a bard from a fantasy world writing a single, poetic, epic line of description for a hero.",
      }
    });

    res.json({ quote: response.text?.replace(/\\n/g, '').replace(/"/g, '').trim() || "묵묵히 자신만의 길을 걷는 영웅" });
  } catch (error: any) {
    console.error("Quote generation error:", error);
    res.status(500).json({ error: error.message });
  }
});
"""

# Insert right before // Vite Middleware
content = content.replace("// Vite Middleware", quote_endpoint + "\n// Vite Middleware")

# Update WOD generation prompt to consider stars
old_prompt = """[용사의 목표]
${goals && goals.length > 0 ? goals.map((g: any) => `- id:"${g.id}" 목표:"${g.name}" 기한:${g.deadline || "없음"} 지금까지 누적 ${g.spent || 0}분 수행${g.note ? ` / 현재 상태(메모): ${g.note}` : ""}`).join("\\n") : "목표 없음"}"""

new_prompt = """[용사의 목표]
${goals && goals.length > 0 ? goals.map((g: any) => `- id:"${g.id}" 목표:"${g.name}" 기한:${g.deadline || "없음"} 중요도(별): ${g.stars || 1}개 / 지금까지 누적 ${g.spent || 0}분 수행${g.note ? ` / 현재 상태(메모): ${g.note}` : ""}`).join("\\n") : "목표 없음"}"""

content = content.replace(old_prompt, new_prompt)

old_rule2 = """2. 목표를 핵심 역량 단위로 분해하여, 퀘스트 이름은 즉시 실행 가능한 구체적 행동으로 지정할 것"""
new_rule2 = """2. 목표를 핵심 역량 단위로 분해하여, 퀘스트 이름은 즉시 실행 가능한 구체적 행동으로 지정할 것. 중요도(별)가 높은 목표의 퀘스트를 우선적으로, 그리고 더 많은 시간을 배분하여 설계할 것."""

content = content.replace(old_rule2, new_rule2)

with open("server.ts", "w") as f:
    f.write(content)

print("Updated server.ts")
