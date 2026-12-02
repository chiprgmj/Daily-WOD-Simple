import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_select = """                          <div className="flex items-center gap-2 mb-2">
                            <select value={addGoalId} onChange={(e) => setAddGoalId(e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]">"""

new_select = """                          <div className="flex items-center gap-2 mb-2 w-full">
                            <select value={addGoalId} onChange={(e) => setAddGoalId(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650] overflow-hidden text-ellipsis whitespace-nowrap">"""

if old_select in content:
    content = content.replace(old_select, new_select)

with open("src/App.tsx", "w") as f:
    f.write(content)
