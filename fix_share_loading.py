import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Add isShareLoading state
old_state = """  const [shareModal, setShareModal] = useState<boolean>(false);
  const [shareQuote, setShareQuote] = useState<string>("");"""
new_state = """  const [shareModal, setShareModal] = useState<boolean>(false);
  const [shareQuote, setShareQuote] = useState<string>("");
  const [isShareLoading, setIsShareLoading] = useState<boolean>(false);"""
content = content.replace(old_state, new_state)

# 2. Update openShareModal
old_open_share = """  const openShareModal = async () => {
    setShareModal(true);
    setShareQuote("운명의 예언을 듣는 중...");
    
    try {
      const titleStr = `${info.title} (환생 ${heroes.length}회차)`;
      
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

new_open_share = """  const openShareModal = async () => {
    setShareModal(true);
    setIsShareLoading(true);
    setShareQuote("");
    
    try {
      const titleStr = `${info.title} (환생 ${heroes.length}회차)`;
      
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
    } finally {
      setIsShareLoading(false);
    }
  };"""
content = content.replace(old_open_share, new_open_share)

# 3. Update the modal UI
old_modal_ui = """                <div className="text-sm text-[#EDEAE0] leading-relaxed px-4 py-3 bg-[#1C2130] rounded-xl border border-[#2E3650] italic">
                  "{shareQuote}"
                </div>"""

new_modal_ui = """                <div className="text-sm text-[#EDEAE0] leading-relaxed px-4 py-3 bg-[#1C2130] rounded-xl border border-[#2E3650] italic min-h-[4rem] flex items-center justify-center">
                  {isShareLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-[#E8B44C] border-t-transparent animate-spin"></div>
                      <span className="text-[#8B93A7] text-xs">운명의 예언을 듣는 중...</span>
                    </div>
                  ) : (
                    `"${shareQuote}"`
                  )}
                </div>"""
content = content.replace(old_modal_ui, new_modal_ui)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Fixed share loading")
