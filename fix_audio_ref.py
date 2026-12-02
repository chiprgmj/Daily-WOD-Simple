import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace("const audioRef = useRef<HTMLAudioElement | null>(null);", "const bgmAudioRef = useRef<HTMLAudioElement | null>(null);", 1)

content = content.replace("""  useEffect(() => {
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
  }, [bgmEnabled, heroes.length]);""", """  useEffect(() => {
    if (bgmAudioRef.current) {
      if (bgmEnabled) {
        bgmAudioRef.current.play().catch(() => {
          // Auto-play might be blocked
          setBgmEnabled(false);
        });
      } else {
        bgmAudioRef.current.pause();
      }
    }
  }, [bgmEnabled, heroes.length]);""")

content = content.replace("""        <audio
          ref={audioRef}
          src={getBGM(heroes.length)}
          loop
        />""", """        <audio
          ref={bgmAudioRef}
          src={getBGM(heroes.length)}
          loop
        />""")

with open("src/App.tsx", "w") as f:
    f.write(content)
