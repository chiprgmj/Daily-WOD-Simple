with open("src/App.tsx", "r") as f:
    content = f.read()

import re

# Add state
if "const [showAllItems" not in content:
    state_match = re.search(r'const \[disassembleModal.*?\];', content)
    if state_match:
        content = content.replace(state_match.group(0), state_match.group(0) + '\n  const [showAllItems, setShowAllItems] = useState(false);')

# replace map
content = content.replace("{ITEMS.map((it) => {", "{(showAllItems ? ITEMS : ITEMS.slice(0, 28)).map((it) => {")

# add button after grid
target_divs = """                  </div>
                </div>
              </div>
            )}
          </section>"""

new_divs = """                  </div>
                  {!showAllItems && ITEMS.length > 28 && (
                    <button 
                      onClick={() => setShowAllItems(true)}
                      className="w-full mt-4 py-3 rounded-xl border border-[#2E3650] text-[#8B93A7] hover:text-[#EDEAE0] hover:bg-[#2E3650] transition-colors text-sm font-bold tracking-widest uppercase">
                      + 전체보기
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>"""

if target_divs in content:
    content = content.replace(target_divs, new_divs)
else:
    print("Could not find target_divs")

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Grid fix applied")
