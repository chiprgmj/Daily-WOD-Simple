import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace("return BGM_TRACKS[Math.min(reincarnationCount, BGM_TRACKS.length - 1)];", "return encodeURI(BGM_TRACKS[Math.min(reincarnationCount, BGM_TRACKS.length - 1)]);")

with open("src/App.tsx", "w") as f:
    f.write(content)
