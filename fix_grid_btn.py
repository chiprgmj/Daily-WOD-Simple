with open("src/App.tsx", "r") as f:
    content = f.read()

target = """                  </div>
                </div>
              </div>
            )}

            {/* 목표 관리"""

new = """                  </div>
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

            {/* 목표 관리"""

content = content.replace(target, new)
with open("src/App.tsx", "w") as f:
    f.write(content)
print("Button injected")
