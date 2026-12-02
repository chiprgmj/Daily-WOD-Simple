import re

with open("src/App.tsx", "r") as f:
    content = f.read()

heroes_tab_ui = """
            {/* 영웅의 전당 (heroes tab) */}
            {tab === "heroes" && (
              <div className="w-full flex flex-col gap-6">
                <div className="rounded-2xl p-6 bg-[#12151F] border border-[#2E3650]">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold tracking-tight text-[#E8B44C]">명예의 전당</h2>
                    {info.level >= 20 && (
                      <button onClick={reincarnateHero} className="px-4 py-2 bg-[#E8B44C] text-[#1A1408] rounded-xl font-bold hover:brightness-110 transition-all shadow-[0_0_15px_rgba(232,180,76,0.3)]">
                        기록하고 환생하기
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-[#8B93A7] mb-6">
                    최고 레벨(20)에 도달한 영웅들을 이곳에 기록하고, 새로운 클래스로 전생하여 끝없는 모험을 이어가십시오. 
                    {heroes.length > 0 && ` 현재 ${heroes.length}명의 영웅이 전당에 기록되어 전역 XP 버프(+${heroes.length * 5}%)가 적용 중입니다!`}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {heroes.length === 0 ? (
                      <div className="col-span-1 md:col-span-2 text-center p-8 text-[#8B93A7] bg-[#1C2130] rounded-xl border border-[#2E3650] italic">
                        아직 명예의 전당에 등록된 영웅이 없습니다. 20레벨을 달성하고 영웅을 기록해보세요!
                      </div>
                    ) : (
                      heroes.map((h, i) => (
                        <div key={h.id} className="bg-[#1C2130] rounded-xl p-5 flex items-center gap-4 border border-[#2E3650] relative overflow-hidden transition-transform hover:-translate-y-1">
                          <div className="absolute -top-6 -right-6 text-[100px] opacity-5 select-none">{h.avatar}</div>
                          <div className="w-16 h-16 shrink-0 bg-[#0C0F16] rounded-xl border-2 border-[#E8B44C] flex items-center justify-center p-1 shadow-[0_0_10px_rgba(232,180,76,0.2)] z-10">
                            <PixelHero tier={5} className="w-full h-full drop-shadow-md" />
                          </div>
                          <div className="flex flex-col z-10">
                            <div className="text-xs text-[#E8B44C] font-bold tracking-widest mb-1">{i + 1}대 영웅</div>
                            <div className="text-lg font-bold text-[#EDEAE0]">{h.title}</div>
                            <div className="text-xs text-[#8B93A7] mt-1">📍 {h.town}</div>
                            <div className="text-[10px] text-[#8B93A7] opacity-60 mt-2 mono">{new Date(h.reincarnatedAt).toLocaleDateString()}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
"""

content = content.replace("          </section>", heroes_tab_ui + "\n          </section>")

share_modal_ui = """
      {shareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShareModal(false)}>
          <div className="relative w-full max-w-sm flex flex-col items-center gap-6" onClick={(e) => e.stopPropagation()}>
            <div ref={shareRef} className="w-full bg-[#0C0F16] rounded-3xl p-8 border border-[#2E3650] flex flex-col items-center justify-center text-center shadow-[0_0_40px_rgba(232,180,76,0.15)] relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[#E8B44C]11 to-transparent opacity-30"></div>
              
              <div className="w-24 h-24 rounded-2xl border-2 border-[#E8B44C] bg-[#1C2130] flex items-center justify-center p-2 shadow-[0_0_20px_rgba(232,180,76,0.3)] relative z-10 mb-6">
                <PixelHero tier={getHeroTier(info.level)} className="w-full h-full drop-shadow-lg" />
              </div>

              <div className="relative z-10 w-full">
                <div className="text-[#E8B44C] font-bold text-lg tracking-tight uppercase mb-1">Lv.{info.level} {info.title}</div>
                <div className="text-sm font-bold text-[#7BC98F] mb-4">📍 {(info as any).town}</div>
                
                <div className="text-sm text-[#EDEAE0] leading-relaxed px-4 py-3 bg-[#1C2130] rounded-xl border border-[#2E3650] italic">
                  "{shareQuote}"
                </div>
              </div>
            </div>

            <button onClick={handleShareImage} className="w-full py-4 rounded-2xl bg-[#E8B44C] text-[#1A1408] font-bold text-lg hover:bg-[#F2C76E] transition-all shadow-[0_0_20px_rgba(232,180,76,0.3)]">
              📸 이미지로 저장하기
            </button>
          </div>
        </div>
      )}
"""

content = content.replace("    </div>\n  );\n}\n", share_modal_ui + "    </div>\n  );\n}\n")

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Inserted UI")
