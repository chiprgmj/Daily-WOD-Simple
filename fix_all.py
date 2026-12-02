import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Fix double declaration of heroes
content = content.replace("  const [heroes, setHeroes] = useState<Hero[]>([]);\n  const [heroes, setHeroes] = useState<Hero[]>([]);", "  const [heroes, setHeroes] = useState<Hero[]>([]);")
# Just in case they are separated
content = re.sub(r'  const \[heroes, setHeroes\] = useState<Hero\[\]>\(\[\]\);\n(.*?)  const \[heroes, setHeroes\] = useState<Hero\[\]>\(\[\]\);', r'  const [heroes, setHeroes] = useState<Hero[]>([]);\n\1', content, flags=re.DOTALL)

# 2. Insert methods
methods = """
  // ── 영웅 환생 로직 ──
  const reincarnateHero = () => {
    if (info.level < 20) return;
    const newHero: Hero = {
      id: uid(),
      title: info.title,
      avatar: info.avatar,
      town: (info as any).town || "알 수 없는 마을",
      xp: xp,
      level: info.level,
      reincarnatedAt: new Date().toISOString()
    };
    const nextHeroes = [...heroes, newHero];
    setHeroes(nextHeroes);
    setXp(0);
    showToast("영웅이 명예의 전당에 기록되었습니다! 새로운 전생을 시작합니다. 🌟", 4000);
  };

  // ── 한 줄 소개 생성 및 공유 모달 ──
  const openShareModal = () => {
    const quotes = [
      `끝없는 모험을 갈망하는 ${info.title}`,
      `매일 스스로의 한계를 시험하는 자`,
      `조용한 수련 속에 날을 세우는 ${info.title}`,
      `오늘도 한 걸음 내딛는 끈기의 상징`
    ];
    let selectedQuote = quotes[Math.floor(Math.random() * quotes.length)];
    
    if (goals.length > 0) {
      const g = goals[Math.floor(Math.random() * goals.length)];
      const goalQuotes = [
        `목표 [${g.name}]을(를) 향해 나아가는 ${info.title}!`,
        `[${g.name}] 달성을 위해 매일 퀘스트를 수행하는 자`,
        `[${g.name}]의 끝을 보려는 ${info.title}`
      ];
      selectedQuote = goalQuotes[Math.floor(Math.random() * goalQuotes.length)];
    }
    
    setShareQuote(selectedQuote);
    setShareModal(true);
  };

  const handleShareImage = async () => {
    if (!shareRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(shareRef.current, { cacheBust: true, backgroundColor: "#0C0F16" });
      const link = document.createElement("a");
      link.download = `hero_profile_${new Date().getTime()}.png`;
      link.href = dataUrl;
      link.click();
      showToast("이미지가 성공적으로 저장되었습니다!");
    } catch (err) {
      console.error(err);
      showToast("이미지 저장에 실패했습니다.");
    }
  };
"""

if "reincarnateHero" not in content:
    content = content.replace("const info = levelInfo(xp);", "const info = levelInfo(xp);\n" + methods)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Fixed")
