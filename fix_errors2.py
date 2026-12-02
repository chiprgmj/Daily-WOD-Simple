import re

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace('console.error', 'console.warn')

with open("src/App.tsx", "w") as f:
    f.write(content)
