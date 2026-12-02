import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# 1. Replace text
content = content.replace("⚠️ 미완료 퀘스트는 다음 날 1개당 -{PENALTY.PER_QUEST}P 차감 (하루 최대 -{PENALTY.DAILY_CAP}P) · 설정 변경은 다음 WOD 설계부터 반영됩니다.", "⚠️ 미완료 퀘스트는 다음 날 1개당 -{PENALTY.PER_QUEST}P 차감 (하루 최대 -{PENALTY.DAILY_CAP}P) · 목표 및 수련 시간 설정 변경은 다음 WOD 설계부터 반영됩니다.")

# 2. Swap the blocks
# Block A
block_a_start_text = "{/* 수련 가능 시간 설정 */}"
block_b_start_text = "{/* 기존 목표 리스트 */}"
block_c_end_text = """                  )}
                </div>
              </div>
            )}
          </section>"""

# Using string split to locate them reliably
part_before_a, rest_after_a = content.split("                {/* 수련 가능 시간 설정 */}\n", 1)
block_a_content, rest_after_b = rest_after_a.split("                {/* 기존 목표 리스트 */}\n", 1)

# Now we need to find where block_b ends inside rest_after_b. It ends right before block_c_end_text.
# Wait, `</div>\n              </div>\n            )}\n          </section>`
block_b_content, part_after_b = rest_after_b.split("              </div>\n            )}\n          </section>", 1)

# So the new layout is: part_before_a + block_b_content + block_a_content + end part
# Let's adjust spacing.
new_content = (
    part_before_a +
    "                {/* 기존 목표 리스트 */}\n" +
    block_b_content +
    "                {/* 수련 가능 시간 설정 */}\n" +
    block_a_content +
    "              </div>\n            )}\n          </section>" +
    part_after_b
)

# 3. Apply conditional wrapping for the gaps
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
new_content = new_content.replace(old_desktop, new_desktop)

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
new_content = new_content.replace(old_mobile, new_mobile)


with open("src/App.tsx", "w") as f:
    f.write(new_content)
    
print("Fixes applied successfully")
