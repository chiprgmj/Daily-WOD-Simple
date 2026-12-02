import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add handleNativeShare
old_handleShareImage = """  const handleShareImage = async () => {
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
  };"""

new_handleShareImage = """  const handleShareImage = async () => {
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

  const handleNativeShare = async () => {
    if (!shareRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(shareRef.current, { cacheBust: true, backgroundColor: "#0C0F16" });
      
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `hero_profile_${new Date().getTime()}.png`, { type: blob.type });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Lv.${info.level} ${info.title}`,
          text: `"${shareQuote}"\\n📍 ${getTown(heroes.length)}`,
        });
        showToast("공유 성공!");
      } else {
        handleShareImage();
      }
    } catch (err) {
      console.error(err);
      if (err instanceof Error && err.name !== "AbortError") {
        showToast("공유 중 오류가 발생했습니다.");
      }
    }
  };"""

content = content.replace(old_handleShareImage, new_handleShareImage)

# Update buttons
old_buttons = """            <div className="grid grid-cols-2 gap-3 w-full">
              <button onClick={handleShareImage} className="py-4 rounded-2xl bg-[#2E3650] text-[#EDEAE0] font-bold text-[15px] hover:bg-[#3d4766] transition-all">
                📸 이미지로 저장
              </button>
              <button onClick={async () => {
                if (navigator.share) {
                  try {
                    await navigator.share({
                      title: `Lv.${info.level} ${info.title}`,
                      text: `"${shareQuote}"\\n📍 ${getTown(heroes.length)}`,
                      url: window.location.href,
                    });
                    showToast("공유 성공!");
                  } catch (e) {
                    // ignore abort
                  }
                } else {
                  showToast("지원하지 않는 브라우저입니다. 📸 이미지 저장을 이용해주세요.");
                }
              }} className="py-4 rounded-2xl bg-[#E8B44C] text-[#1A1408] font-bold text-[15px] hover:bg-[#F2C76E] transition-all shadow-[0_0_20px_rgba(232,180,76,0.3)]">
                🚀 링크로 공유하기
              </button>
            </div>"""

new_buttons = """            <div className="grid grid-cols-2 gap-3 w-full">
              <button onClick={handleShareImage} className="py-4 rounded-2xl bg-[#2E3650] text-[#EDEAE0] font-bold text-[15px] hover:bg-[#3d4766] transition-all">
                📸 기기에 저장
              </button>
              <button onClick={handleNativeShare} className="py-4 rounded-2xl bg-[#E8B44C] text-[#1A1408] font-bold text-[15px] hover:bg-[#F2C76E] transition-all shadow-[0_0_20px_rgba(232,180,76,0.3)]">
                🚀 이미지로 공유
              </button>
            </div>"""

content = content.replace(old_buttons, new_buttons)

with open("src/App.tsx", "w") as f:
    f.write(content)

