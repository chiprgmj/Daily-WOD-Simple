import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Add Hero interface
hero_interface = """
interface Hero {
  id: string;
  title: string;
  avatar: string;
  town: string;
  xp: number;
  level: number;
  reincarnatedAt: string;
}
"""

# Insert interface before const C
content = content.replace("const C = {", hero_interface + "\nconst C = {")

# Add state
state_search = 'const [calYear, setCalYear] = useState<number>(new Date().getFullYear());'
state_replace = state_search + '\n  const [heroes, setHeroes] = useState<Hero[]>([]);\n  const [shareModal, setShareModal] = useState<boolean>(false);\n  const [shareQuote, setShareQuote] = useState<string>("");\n  const shareRef = useRef<HTMLDivElement>(null);'
content = content.replace(state_search, state_replace)

# Add to sync logic (localStorage)
content = content.replace('setItems(s.items || {});', 'setItems(s.items || {});\n          setHeroes(s.heroes || []);')
content = content.replace('items,', 'items,\n      heroes,')

# Add to sync logic (Firestore)
content = content.replace('setItems(s.items || {});', 'setItems(s.items || {});\n            setHeroes(s.heroes || []);')

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Updated State and Sync")
