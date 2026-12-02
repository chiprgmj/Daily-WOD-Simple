import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add BGM button next to soundOn button
old_buttons = """              <button onClick={() => { const next = !soundOn; setSoundOn(next); if (next) { soundOnRef.current = true; play("resume"); } }}
                title={soundOn ? "소리 끄기" : "소리 켜기"}
                className="w-10 h-10 rounded-xl bg-[#1C2130] hover:bg-[#232A3D] border flex items-center justify-center text-lg transition-all"
                style={{ borderColor: soundOn ? "#E8B44C" : "#2E3650" }}>
                {soundOn ? "🔊" : "🔇"}
              </button>"""
new_buttons = """              <button onClick={() => setBgmEnabled(!bgmEnabled)}
                title={bgmEnabled ? "배경음 끄기" : "배경음 켜기"}
                className="w-10 h-10 rounded-xl bg-[#1C2130] hover:bg-[#232A3D] border flex items-center justify-center text-lg transition-all"
                style={{ borderColor: bgmEnabled ? "#E8B44C" : "#2E3650" }}>
                {bgmEnabled ? "🎵" : "🤫"}
              </button>
              <button onClick={() => { const next = !soundOn; setSoundOn(next); if (next) { soundOnRef.current = true; play("resume"); } }}
                title={soundOn ? "효과음 끄기" : "효과음 켜기"}
                className="w-10 h-10 rounded-xl bg-[#1C2130] hover:bg-[#232A3D] border flex items-center justify-center text-lg transition-all"
                style={{ borderColor: soundOn ? "#E8B44C" : "#2E3650" }}>
                {soundOn ? "🔊" : "🔇"}
              </button>"""
content = content.replace(old_buttons, new_buttons)

with open("src/App.tsx", "w") as f:
    f.write(content)
