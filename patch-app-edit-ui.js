import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldUI = `                                <div className="flex items-center gap-2">
                                  <input type="number" value={editMin} min={10} max={90} step={5} onChange={(e) => setEditMin(e.target.value)}
                                    className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                                  <span className="text-xs text-[#8B93A7]">분</span>
                                  <div className="flex-1" />
                                  <button onClick={saveEdit} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#E8B44C] text-[#1A1408]">
                                    저장 (-{COST.EDIT}P)
                                  </button>
                                  <button onClick={() => setEditingId(null)} className="px-3 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650]">
                                    취소
                                  </button>
                                </div>`;

const newUI = `                                <div className="text-[10px] text-[#7BC98F] mb-2">
                                  {editReason !== "직접 수정한 퀘스트" && <span>💡 {editReason}</span>}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <input type="number" value={editMin} min={10} max={90} step={5} onChange={(e) => setEditMin(e.target.value)}
                                    className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                                  <span className="text-xs text-[#8B93A7]">분</span>
                                  <button onClick={() => suggestEdit(q)} disabled={generating} className="ml-1 px-3 py-2 rounded-lg text-xs font-bold bg-[#6FA8DC] text-[#0C0F16] disabled:opacity-50">
                                    ✨ 가이드 추천 (무료)
                                  </button>
                                  <div className="flex-1" />
                                  <button onClick={saveEdit} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#E8B44C] text-[#1A1408]">
                                    저장 (-{COST.EDIT}P)
                                  </button>
                                  <button onClick={() => setEditingId(null)} className="px-3 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650]">
                                    취소
                                  </button>
                                </div>`;

content = content.replace(oldUI, newUI);
fs.writeFileSync('src/App.tsx', content);
