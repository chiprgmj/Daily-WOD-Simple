import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace("heroes, soundOn, loaded, user]);", "heroes, soundOn, loaded, user, isFetchingCloud]);")

with open("src/App.tsx", "w") as f:
    f.write(content)
