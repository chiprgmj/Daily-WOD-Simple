with open("src/App.tsx", "r") as f:
    lines = f.readlines()

start_idx = -1
for i, line in enumerate(lines):
    if '  const renderTodayWOD = () => (' in line:
        start_idx = i
        break

end_idx = -1
for i in range(start_idx, len(lines)):
    if '  );' in lines[i]:
        end_idx = i
        break

if start_idx == -1 or end_idx == -1:
    print("Could not find renderTodayWOD block")
    exit(1)

block = lines[start_idx:end_idx+1]
del lines[start_idx:end_idx+1]

# Now we need to insert the block right before `  return (` around line 1260
# wait, after we deleted the block, the indices changed.
insert_idx = -1
for i, line in enumerate(lines):
    if '  return (' in line and 'div style={{ background: C.bg' in lines[i+1]:
        insert_idx = i
        break

if insert_idx == -1:
    print("Could not find return")
    exit(1)

lines = lines[:insert_idx] + block + lines[insert_idx:]

with open("src/App.tsx", "w") as f:
    f.writelines(lines)

print("Fixed")
