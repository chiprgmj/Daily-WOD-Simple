import re

with open("src/App.tsx", "r") as f:
    content = f.read()

# Fix header title
old_header_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</span>'
new_header_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span></span>'
content = content.replace(old_header_title, new_header_title)

# Fix profile title
old_profile_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</span>'
new_profile_title = '<span className="text-[#E8B44C] font-bold text-lg md:text-xl tracking-tight uppercase">Lv.{info.level} {info.title} <span className="text-sm ml-1 text-[#7BC98F]">(환생 {heroes.length}회차)</span></span>'
content = content.replace(old_profile_title, new_profile_title)

# Fix modal title
old_modal_title = '<div className="text-[#E8B44C] font-bold text-lg tracking-tight uppercase mb-1">Lv.{info.level} {info.title} {heroes.length > 0 && <span className="text-[#7BC98F]">(환생 {heroes.length}회차)</span>}</div>'
new_modal_title = '<div className="text-[#E8B44C] font-bold text-lg tracking-tight uppercase mb-1">Lv.{info.level} {info.title} <span className="text-[#7BC98F]">(환생 {heroes.length}회차)</span></div>'
content = content.replace(old_modal_title, new_modal_title)

# Also fix the generated quote logic to include (환생 0회차)
old_quote_title_str = 'const titleStr = heroes.length > 0 ? `${info.title} (환생 ${heroes.length}회차)` : info.title;'
new_quote_title_str = 'const titleStr = `${info.title} (환생 ${heroes.length}회차)`;'
content = content.replace(old_quote_title_str, new_quote_title_str)

with open("src/App.tsx", "w") as f:
    f.write(content)

print("Fixed title display")
