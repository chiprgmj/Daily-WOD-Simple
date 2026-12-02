import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Fix text
content = content.replace("설정 변경은 다음 WOD 설계부터 반영됩니다.", "목표 및 수련 시간 설정 변경은 다음 WOD 설계부터 반영됩니다.")

# 2. Fix layout gap issue
old_desktop = """            {/* Desktop ONLY: Today WOD */}
            <div className="hidden lg:flex w-full flex-col gap-6">
              {tab === "today" && renderTodayWOD()}
            </div>"""

new_desktop = """            {/* Desktop ONLY: Today WOD */}
            {tab === "today" && (
              <div className="hidden lg:flex w-full flex-col gap-6">
                {renderTodayWOD()}
              </div>
            )}"""
content = content.replace(old_desktop, new_desktop)

# Same for Mobile ONLY:
old_mobile = """          {/* Mobile ONLY: Today WOD */}
          <div className="flex lg:hidden w-full flex-col gap-6">
            {renderTodayWOD()}
          </div>"""

new_mobile = """          {/* Mobile ONLY: Today WOD */}
          {tab === "today" && (
            <div className="flex lg:hidden w-full flex-col gap-6">
              {renderTodayWOD()}
            </div>
          )}"""
content = content.replace(old_mobile, new_mobile)

# Let's extract the two blocks.
# Block A: 수련 가능 시간 설정
# Block B: 기존 목표 리스트
match_a = re.search(r'(\s*\{\/\*\s*수련 가능 시간 설정\s*\*\/\}.*?</div>\s*</div>\s*</div>\s*)(\s*\{\/\*\s*기존 목표 리스트\s*\*\/\})', content, flags=re.DOTALL)
if match_a:
    print("Found A")
else:
    print("Not found A")

