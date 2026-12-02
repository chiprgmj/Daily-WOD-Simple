import re

with open("src/App.tsx", "r") as f:
    content = f.read()

header_code = """          <div className="flex flex-col mb-4">
            <h1 className="text-3xl font-extrabold text-[#EDEAE0] tracking-tight drop-shadow-md flex items-center gap-2">
              <span className="text-4xl animate-pulse">⚡</span>
              WOD <span className="text-[#8B93A7] font-light">Hero</span>
            </h1>
          </div>"""
          
header_replacement = """          <div className="flex flex-col mb-4 relative">
            <div className="flex items-center justify-between w-full">
              <h1 className="text-3xl font-extrabold text-[#EDEAE0] tracking-tight drop-shadow-md flex items-center gap-2">
                <span className="text-4xl animate-pulse">⚡</span>
                WOD <span className="text-[#8B93A7] font-light">Hero</span>
              </h1>
              <button
                onClick={() => setBgmEnabled(!bgmEnabled)}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-[#1C2130] border border-[#2E3650] hover:bg-[#2E3650] transition-colors"
                title="배경음악 재생/정지"
              >
                {bgmEnabled ? "🔊" : "🔈"}
              </button>
            </div>
          </div>"""

if header_code in content:
    content = content.replace(header_code, header_replacement)
else:
    # try another match
    header_code2 = """          <div className="flex flex-col mb-4">
            <h1 className="text-3xl font-extrabold text-[#EDEAE0] tracking-tight drop-shadow-md flex items-center gap-2">
              <span className="text-4xl text-[#E8B44C] animate-pulse">⚔️</span>
              WOD <span className="text-[#8B93A7] font-light">Hero</span>
            </h1>
          </div>"""
    if header_code2 in content:
        content = content.replace(header_code2, header_replacement)

with open("src/App.tsx", "w") as f:
    f.write(content)
