import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_wrapper = """      <div className="w-full max-w-6xl mx-auto px-4 pt-6 flex flex-col gap-6">"""
new_wrapper = """      <div className="w-full max-w-6xl mx-auto px-4 pt-6 flex flex-col gap-6">
        <audio
          ref={bgmAudioRef}
          src={getBGM(heroes.length)}
          loop
        />"""

if old_wrapper in content:
    content = content.replace(old_wrapper, new_wrapper)
else:
    print("Not found!")

with open("src/App.tsx", "w") as f:
    f.write(content)
