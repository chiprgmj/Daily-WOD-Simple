import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Extract the Mobile ONLY block
mobile_block_match = re.search(r'          {/\* Mobile ONLY: Today WOD \*/}\n          {tab === "today" && \(\n            <div className="flex lg:hidden w-full flex-col gap-6">\n              {renderTodayWOD\(\)}\n            </div>\n          \)}\n\n', content)

if mobile_block_match:
    mobile_block = mobile_block_match.group(0)
    # Remove it from its original place
    content = content.replace(mobile_block, '')
    
    # Place it right AFTER the nav element
    # Find the end of the nav element.
    # The nav element ends with "          </nav>\n\n" or similar.
    # We can just insert it before the Center Column.
    center_column_marker = "          {/* Center Column: Active Tab Content */}"
    
    content = content.replace(center_column_marker, mobile_block + center_column_marker)
    
    with open("src/App.tsx", "w") as f:
        f.write(content)
    print("Layout fixed")
else:
    print("Mobile block not found")
