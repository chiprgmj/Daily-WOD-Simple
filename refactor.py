with open("src/App.tsx", "r") as f:
    lines = f.readlines()

start_idx = -1
end_idx = -1
for i, line in enumerate(lines):
    if '{/* 오늘의 WOD (today tab) */}' in line:
        start_idx = i
    if start_idx != -1 and i > start_idx + 10:
        if '            {/* 성장 기록 (stats tab) */}' in line:
            end_idx = i
            break

if start_idx == -1 or end_idx == -1:
    print("Could not find bounds", start_idx, end_idx)
    exit(1)

today_lines = lines[start_idx:end_idx]

# Remove the wrapper
# line 0 is {/* 오늘의 WOD...
# line 1 is {tab === "today" && (
# ...
# line -2 is )}
# line -1 is empty or something?
today_lines[1] = ""
today_lines[-2] = "" # )}
today_lines[-1] = "" # \n

inner_str = "".join(today_lines[2:])
# remove the closing )} at the end of inner_str
inner_str = inner_str.rstrip()
if inner_str.endswith(")}"):
    inner_str = inner_str[:-2]

render_function = "  const renderTodayWOD = () => (\n" + inner_str + "\n  );\n"

# find return
return_idx = -1
for i, line in enumerate(lines):
    if '  return (' in line and 'div style={{ background: C.bg' in lines[i+1]:
        return_idx = i
        break

if return_idx == -1:
    print("Could not find return")
    exit(1)

# Modify the navigation
for i, line in enumerate(lines):
    if '{ key: "today", label: "⚔️ 오늘의 WOD", badge: todayQuests.filter(q => !q.done).length },' in line:
        lines[i] = line.replace('},', ', hiddenMobile: true },')
    if 'className="w-full py-3 px-4 rounded-xl font-bold text-left flex items-center justify-between transition-all"' in line:
        lines[i] = line.replace('className="', 'className={`').replace('transition-all"', 'transition-all ${item.hiddenMobile ? "hidden lg:flex" : ""}`}')

desktop_usage = '            {/* Desktop ONLY: Today WOD */}\n            <div className="hidden lg:flex w-full flex-col gap-6">\n              {tab === "today" && renderTodayWOD()}\n            </div>\n'

mobile_usage = '          {/* Mobile ONLY: Today WOD */}\n          <div className="flex lg:hidden w-full flex-col gap-6">\n            {renderTodayWOD()}\n          </div>\n\n'

nav_idx = -1
for i, line in enumerate(lines):
    if '{/* Left Column: Navigation & Goals Preview */}' in line:
        nav_idx = i
        break

lines.insert(nav_idx, mobile_usage)
# because we inserted, indices shifted
return_idx += 1
start_idx += 1
end_idx += 1

lines[start_idx:end_idx] = [desktop_usage]

lines.insert(return_idx, render_function)

with open("src/App.tsx", "w") as f:
    f.writelines(lines)

print("Refactoring done")
