import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace("const COST = { EDIT: 20, ADD: 10, DELETE: 25, REGEN: 15 };", "const COST = { EDIT: 10, ADD: 5, DELETE: 15, REGEN: 20 };")

with open("src/App.tsx", "w") as f:
    f.write(content)
