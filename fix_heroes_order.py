import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_code = """  useEffect(() => {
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
  }, [bgmEnabled, heroes.length]);

  const [heroes, setHeroes] = useState<Hero[]>([]);"""

new_code = """  const [heroes, setHeroes] = useState<Hero[]>([]);

  useEffect(() => {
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
  }, [bgmEnabled, heroes.length]);"""

content = content.replace(old_code, new_code)

with open("src/App.tsx", "w") as f:
    f.write(content)
