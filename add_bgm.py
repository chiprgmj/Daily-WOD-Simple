import re

with open("src/App.tsx", "r") as f:
    content = f.read()

bgm_mapping_code = """const TOWNS = ["""

bgm_mapping_replacement = """const BGM_TRACKS = [
  "/1.Hidden Village at Dawn.mp3",
  "/2.Campfire Chronicles.mp3",
  "/3.Pixel Campfire Tales.mp3",
  "/4.Mercenary Guild.mp3"
];

const getBGM = (reincarnationCount: number) => {
  return BGM_TRACKS[Math.min(reincarnationCount, BGM_TRACKS.length - 1)];
};

const TOWNS = ["""

content = content.replace(bgm_mapping_code, bgm_mapping_replacement)


# We also need a BGM toggle state and an Audio element in the App.
state_code = """  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());"""
state_replacement = """  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current) {
      if (bgmEnabled) {
        audioRef.current.play().catch(() => {
          // Auto-play might be blocked
          setBgmEnabled(false);
        });
      } else {
        audioRef.current.pause();
      }
    }
  }, [bgmEnabled, heroes.length]);
"""
content = content.replace(state_code, state_replacement)


audio_element = """      <div className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row gap-6 relative z-10">"""
audio_element_replacement = """      <div className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row gap-6 relative z-10">
        {/* Background Music Player */}
        <audio
          ref={audioRef}
          src={getBGM(heroes.length)}
          loop
        />"""
content = content.replace(audio_element, audio_element_replacement)

# Adding the toggle button somewhere, maybe in the top right near the title or stats. Let's put it in the top navigation/header.
header_code = """          <div className="flex flex-col mb-4">
            <h1 className="text-3xl font-extrabold text-[#EDEAE0] tracking-tight drop-shadow-md flex items-center gap-2">
              <span className="text-4xl text-[#E8B44C] animate-pulse">⚔️</span>
              WOD <span className="text-[#8B93A7] font-light">Hero</span>
            </h1>
          </div>"""
header_replacement = """          <div className="flex flex-col mb-4 relative">
            <div className="flex items-center justify-between w-full">
              <h1 className="text-3xl font-extrabold text-[#EDEAE0] tracking-tight drop-shadow-md flex items-center gap-2">
                <span className="text-4xl text-[#E8B44C] animate-pulse">⚔️</span>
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
content = content.replace(header_code, header_replacement)

with open("src/App.tsx", "w") as f:
    f.write(content)
