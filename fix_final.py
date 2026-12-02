import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_btn = """                      {totalCount > 1 && (
                        <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-2 py-1 rounded bg-[#2E3650] text-[#EDEAE0] hover:bg-[#3d4766] transition-colors" title="순서 섞기">
                          🔀 섞기
                        </button>
                      )}"""
new_btn = """                      {totalCount > 1 && (
                        <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-3 py-1 rounded-lg bg-[#2E3650] text-[#E8B44C] font-bold border border-[#2E3650] hover:bg-[#3d4766] hover:border-[#E8B44C] transition-all shadow-sm" title="우선순위에 얽매이지 않고 운명에 따라 퀘스트를 뽑습니다">
                          🎲 운명에 맡기기
                        </button>
                      )}"""
content = content.replace(old_btn, new_btn)

with open("src/App.tsx", "w") as f:
    f.write(content)


with open("server.ts", "r") as f:
    server_content = f.read()

old_prompt = """    const prompt = `당신은 사용자의 여정을 지켜봐온 과묵하고 통찰력 있는 기록자입니다.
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
    });"""

new_prompt = """    const prompt = `당신은 판타지 세계관의 대서사시를 기록하는 음유시인입니다.
다음 용사의 정보와 목표를 바탕으로, 용사를 찬양하거나 수식하는 멋진 한 줄의 소개 문구를 작성해주세요.
판타지적인 수식어나 비유를 적극적으로 사용하되, 용사가 설정한 현실적인 '목표', '연속 수련 일수', '현재 경험치'가 문구 속에 자연스럽게 스며들어 은유적으로 표현되어야 합니다.

(예시)
- "14일의 밤낮을 지새우며 코딩 테스트라는 거대한 마수를 베어낸 견습 용병"
- "4200에 달하는 경험의 파편이 증명하듯, 매일 새벽 영단어의 룬을 해독하는 기사"
- "조용하지만 확실하게, 5일간의 성전에서 승리하여 스스로의 한계를 넘는 개척자"

반드시 한 줄의 완성된 문장으로 작성하며, 존댓말을 쓰지 말고 시적인 느낌을 주세요. 큰따옴표나 온점은 빼주세요.

[용사 계급] ${heroTitle}
[도전 중인 목표들]
${goals && goals.length > 0 ? goals.map((g: any) => `- ${g.name}`).join("\\n") : "정해진 목표 없이 끝없는 모험을 즐기는 중"}
[수행 기록] 누적 경험치: ${stats.xp}XP, 연속 수련: ${stats.streak}일`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a bard from a fantasy world writing a single, poetic, epic line of description for a hero that implies their real-world goals and stats.",
      }
    });"""

server_content = server_content.replace(old_prompt, new_prompt)

with open("server.ts", "w") as f:
    f.write(server_content)
