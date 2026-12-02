import re
with open("src/App.tsx", "r") as f:
    content = f.read()

# find `const [tab, setTab]` and insert our state after it.
content = content.replace('const [tab, setTab] = useState<string>("today");', 
                          'const [tab, setTab] = useState<string>("today");\n  const [showAllItems, setShowAllItems] = useState(false);')

with open("src/App.tsx", "w") as f:
    f.write(content)
print("State added")
