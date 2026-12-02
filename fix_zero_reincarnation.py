import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Make (환생 0회차) visible
old1 = '{heroes.length > 0 && <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>}'
new1 = '<span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>'
content = content.replace(old1, new1)

old2 = '{heroes.length > 0 && <span className="text-[#7BC98F]">(환생 {heroes.length}회차)</span>}'
new2 = '<span className="text-[#7BC98F]">(환생 {heroes.length}회차)</span>'
content = content.replace(old2, new2)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Fixed zero reincarnation")
