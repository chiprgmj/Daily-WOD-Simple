import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Update reincarnateHero for title
old_reincarnate = """  // ── 영웅 환생 로직 ──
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
  };"""

new_reincarnate = """  // ── 영웅 환생 로직 ──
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
    showToast(`위대한 영웅이 명예의 전당에 기록되었습니다! (환생 ${nextHeroes.length}회차) 새로운 서사시가 시작됩니다. 🌟`, 4500);
  };"""

content = content.replace(old_reincarnate, new_reincarnate)

# 2. Update openShareModal to call API
old_open_share = """  // ── 한 줄 소개 생성 및 공유 모달 ──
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
  };"""

new_open_share = """  // ── 한 줄 소개 생성 및 공유 모달 ──
  const openShareModal = async () => {
    setShareModal(true);
    setShareQuote("운명의 예언을 듣는 중...");
    
    try {
      const titleStr = heroes.length > 0 ? `${info.title} (환생 ${heroes.length}회차)` : info.title;
      
      const res = await fetch("/api/coach/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heroTitle: titleStr,
          goals: goals,
          stats: {
            xp,
            streak: 0
          }
        })
      });
      const data = await res.json();
      if (data.quote) {
        setShareQuote(data.quote);
      } else {
        setShareQuote("운명의 속삭임이 닿지 않았습니다. 다시 시도해주세요.");
      }
    } catch (e) {
      setShareQuote(`마나 부족: 예언을 수신할 수 없습니다.`);
    }
  };"""

content = content.replace(old_open_share, new_open_share)

# 3. Fix the info.title rendering everywhere to append (환생 N회차)
old_header_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Level {info.level} · {info.title}</span>'
new_header_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</span>'

content = content.replace(old_header_title, new_header_title)

old_profile_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title}</span>'
new_profile_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</span>'

content = content.replace(old_profile_title, new_profile_title)

old_modal_title = '<div className="text-[#E8B44C] font-bold text-lg tracking-tight uppercase mb-1">Lv.{info.level} {info.title}</div>'
new_modal_title = '<div className="text-[#E8B44C] font-bold text-lg tracking-tight uppercase mb-1">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</div>'

content = content.replace(old_modal_title, new_modal_title)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated methods and UI for Reincarnation & AI Quotes")
