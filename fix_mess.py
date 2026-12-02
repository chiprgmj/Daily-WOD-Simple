import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Fix the broken useState
broken_state = "const [items,\n      heroes, setItems] = useState<ItemsMap>({});"
fixed_state = "const [items, setItems] = useState<ItemsMap>({});"
content = content.replace(broken_state, fixed_state)

# Remove the extra setHeroes if there are duplicates
content = content.replace("            setHeroes(s.heroes || []);\n          setHeroes(s.heroes || []);", "            setHeroes(s.heroes || []);")

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Fixed mess")
