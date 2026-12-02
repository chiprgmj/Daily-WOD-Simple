import re

with open("server.ts", "r") as f:
    content = f.read()

old_quote_route = """app.post("/api/coach/quote", async (req, res) => {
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
});"""

new_quote_route = """app.post("/api/coach/quote", async (req, res) => {
  try {
    const { heroTitle, goals, stats } = req.body;
    const client = getAIClient();
    
    const prompt = `당신은 사용자의 여정을 지켜봐온 과묵하고 통찰력 있는 기록자입니다.
다음 용사의 정보와 목표, 기록을 바탕으로, 프로필에 적힐 단 한 줄의 짧고 임팩트 있는 문구를 작성하세요.
너무 장황한 판타지 수식어나 오글거리는 비유(예: 마법의 숲, 피눈물 등)는 배제하고, 서비스 이용자가 설정한 현실적인 '목표'와 '경험치/수련 기록'이 은연중에 드러나도록 작성하세요.
이용자의 노력과 땀방울을 존중하며, 간결하고 울림 있는 문장이어야 합니다.

(예시)
- "코딩 테스트의 벽을 허물기 위해 14일째 키보드를 두드리는 견습 용병"
- "4200 경험치가 증명하듯, 매일 새벽 영단어와 싸우며 나아가는 기사"
- "조용하지만 확실하게, 묵묵히 5연속 수련을 이어가는 무명의 개척자"

반드시 한 줄로 작성하며, 존댓말을 쓰지 마세요. 큰따옴표나 온점은 빼주세요.

[현재 계급] ${heroTitle}
[현재 핵심 목표들]
${goals && goals.length > 0 ? goals.map((g: any) => `- ${g.name}`).join("\\n") : "정해진 목표 없이 묵묵히 성장 중"}
[수행 기록] 누적 달성 경험치: ${stats.xp}XP, 최근 연속 수련 일수: ${stats.streak}일`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You write a short, realistic, and slightly poetic one-line bio reflecting the user's real goals and stats.",
      }
    });

    res.json({ quote: response.text?.replace(/\\n/g, '').replace(/"/g, '').trim() || "묵묵히 자신만의 길을 걷는 영웅" });
  } catch (error: any) {
    console.error("Quote generation error:", error);
    res.status(500).json({ error: error.message });
  }
});"""

content = content.replace(old_quote_route, new_quote_route)

with open("server.ts", "w") as f:
    f.write(content)

