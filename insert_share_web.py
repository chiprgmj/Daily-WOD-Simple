import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_share_button = """            <button onClick={handleShareImage} className="w-full py-4 rounded-2xl bg-[#E8B44C] text-[#1A1408] font-bold text-lg hover:bg-[#F2C76E] transition-all shadow-[0_0_20px_rgba(232,180,76,0.3)]">
              📸 이미지로 저장하기
            </button>"""

new_share_button = """            <div className="grid grid-cols-2 gap-3 w-full">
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

content = content.replace(old_share_button, new_share_button)

with open("src/App.tsx", "w") as f:
    f.write(content)

