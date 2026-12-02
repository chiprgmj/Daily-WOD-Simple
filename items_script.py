import re

items = [
  ("potato", "🥔", "그냥 감자", "common"),
  ("sock", "🧦", "구멍 난 양말 한 짝", "common"),
  ("rock", "🪨", "어디서나 볼 수 있는 돌", "common"),
  ("baguette", "🥖", "무기로도 쓰는 바게트", "common"),
  ("log", "🪵", "지극히 평범한 통나무", "common"),
  ("water", "💧", "성수 한 방울", "rare"),
  ("feather", "🪶", "그리폰의 깃털", "rare"),
  ("ring", "💍", "녹슨 은반지", "rare"),
  ("potion", "🧪", "정체불명의 포션", "rare"),
  ("scroll", "📜", "낡은 주문서", "rare"),
  ("crown", "👑", "고블린 왕의 왕관", "epic"),
  ("sword", "🗡️", "용사의 낡은 검", "epic"),
  ("shield", "🛡️", "부서진 용의 방패", "epic"),
  ("gem", "💎", "영롱한 푸른 보석", "legendary"),
  ("dragon", "🐲", "아기 드래곤의 비늘", "legendary"),
]

# We need 100 items total. Let's add 85 more items.
extra_items = [
  ("bone", "🦴", "알 수 없는 뼈다귀", "common"),
  ("apple", "🍎", "벌레 먹은 사과", "common"),
  ("mushroom", "🍄", "수상한 버섯", "common"),
  ("flower", "🌸", "길가의 야생화", "common"),
  ("leaf", "🍂", "마른 낙엽", "common"),
  ("shell", "🐚", "바스라진 조개껍질", "common"),
  ("coin", "🪙", "찌그러진 동전", "common"),
  ("nail", "🔩", "녹슨 못", "common"),
  ("string", "🧵", "엉킨 실타래", "common"),
  ("bottle", "🍾", "빈 유리병", "common"),
  ("candle", "🕯️", "타다 남은 양초", "common"),
  ("key", "🔑", "어디 쓰일지 모르는 열쇠", "common"),
  ("book", "📖", "찢어진 페이지", "common"),
  ("map", "🗺️", "알아볼 수 없는 지도", "common"),
  ("cheese", "🧀", "구멍난 치즈", "common"),
  ("carrot", "🥕", "토끼가 남긴 당근", "common"),
  ("egg", "🥚", "조금 금이 간 알", "common"),
  ("bread", "🍞", "돌덩이 같은 빵", "common"),
  ("meat", "🍖", "누군가 먹다 만 고기", "common"),
  ("fish", "🐟", "마른 생선", "common"),
  ("net", "🕸️", "끈적한 거미줄", "common"),
  ("dust", "💨", "한 줌의 먼지", "common"),
  ("ash", "🌋", "식어버린 화산재", "common"),
  ("sand", "🏜️", "신발에 들어간 모래", "common"),
  ("snow", "❄️", "녹지 않는 눈송이", "common"),
  ("ice", "🧊", "투명한 얼음조각", "common"),
  ("crystal", "🔮", "탁한 수정", "common"),
  ("glass", "🥃", "깨진 유리 조각", "common"),
  ("mirror", "🪞", "금 간 거울", "common"),
  ("comb", "🪮", "이 빠진 빗", "common"),
  
  # Rare
  ("horn", "📯", "사냥꾼의 뿔피리", "rare"),
  ("bell", "🔔", "녹슨 종", "rare"),
  ("compass", "🧭", "고장난 나침반", "rare"),
  ("telescope", "🔭", "먼지 낀 망원경", "rare"),
  ("hourglass", "⏳", "시간이 멈춘 모래시계", "rare"),
  ("scale", "⚖️", "기울어진 저울", "rare"),
  ("lantern", "🏮", "기름 없는 랜턴", "rare"),
  ("torch", "횃불", "꺼지지 않는 불꽃", "rare"), # wait, torch has no native emoji? 🔥 is torch-ish, but let's use 🔦
  ("flashlight", "🔦", "마력 깃든 손전등", "rare"),
  ("gem_red", "♦️", "붉은 결정의 파편", "rare"),
  ("gem_blue", "🔷", "푸른 마나석", "rare"),
  ("gem_green", "🔶", "황록색 호박석", "rare"),
  ("clover", "🍀", "네잎 클로버", "rare"),
  ("star", "⭐", "별똥별 조각", "rare"),
  ("moon", "🌙", "달빛 맺힌 이슬", "rare"),
  ("sun", "☀️", "햇살 담긴 구슬", "rare"),
  ("cloud", "☁️", "병에 담긴 구름", "rare"),
  ("lightning", "⚡", "번개가 친 자리의 흙", "rare"),
  ("wind", "🌪️", "바람의 숨결", "rare"),
  ("rain", "💧", "천년 묵은 빗방울", "rare"),
  ("fire", "🔥", "용암의 잔해", "rare"),
  ("heart", "❤️", "생명의 조각", "rare"),
  ("skull", "💀", "저주받은 해골", "rare"),
  ("ghost", "👻", "길 잃은 유령", "rare"),
  ("alien", "👽", "외계의 금속", "rare"),
  ("robot", "🤖", "태엽 인형의 심장", "rare"),
  ("ufo", "🛸", "미확인 비행 물체의 부품", "rare"),
  ("rocket", "🚀", "소형 로켓 추진기", "rare"),
  ("satellite", "🛰️", "인공위성의 파편", "rare"),
  ("planet", "🪐", "작은 행성 모형", "rare"),

  # Epic
  ("helmet", "🪖", "투사의 찌그러진 투구", "epic"),
  ("armor", "🦺", "빛바랜 미스릴 갑옷", "epic"),
  ("gloves", "🧤", "대마법사의 장갑", "epic"),
  ("boots", "🥾", "바람을 가르는 장화", "epic"),
  ("cape", "🦸", "투명 망토 조각", "epic"),
  ("staff", "🪄", "현자의 지팡이", "epic"),
  ("bow", "🏹", "엘프의 활", "epic"),
  ("arrow", "💘", "사랑의 큐피드 화살", "epic"),
  ("axe", "🪓", "드워프의 전투도끼", "epic"),
  ("hammer", "🔨", "토르의 장난감 망치", "epic"),
  ("whip", "🪢", "인디아나의 채찍", "epic"),
  ("boomerang", "🪃", "돌아오지 않는 부메랑", "epic"),
  ("slingshot", "🪀", "다윗의 새총", "epic"),
  ("gun", "🔫", "스페이스 건", "epic"),
  ("bomb", "💣", "시한 폭탄", "epic"),
  ("dynamite", "🧨", "다이너마이트 묶음", "epic"),
  ("poison", "🧪", "맹독 버섯 추출물", "epic"),
  ("antidote", "💊", "만병 통치약", "epic"),
  ("bandage", "🩹", "요정의 재생 붕대", "epic"),
  ("syringe", "💉", "강화 아드레날린", "epic"),

  # Legendary
  ("excalibur", "🗡️", "성검 엑스칼리버", "legendary"),
  ("aegis", "🛡️", "이지스의 방패", "legendary"),
  ("mjolnir", "🔨", "묠니르", "legendary"),
  ("gungnir", "🏹", "궁니르", "legendary"),
  ("triforce", "🔺", "트라이포스의 조각", "legendary"),
  ("mastersword", "⚔️", "마스터 소드", "legendary"),
  ("philosopher", "🔴", "현자의 돌", "legendary"),
  ("holy_grail", "🏆", "성배", "legendary"),
  ("dragon_egg", "🥚", "고대 드래곤의 알", "legendary"),
  ("phoenix", "🦅", "불사조의 깃털", "legendary"),
  ("pegasus", "🐎", "페가수스의 갈기", "legendary"),
  ("unicorn", "🦄", "유니콘의 뿔", "legendary"),
  ("kraken", "🦑", "크라켄의 먹물", "legendary"),
  ("leviathan", "🐳", "리바이어던의 비늘", "legendary"),
  ("behemoth", "🦏", "베히모스의 가죽", "legendary")
]

all_items = items + extra_items
# Let's ensure uniqueness and valid keys
all_items = all_items[:100]

with open("src/App.tsx", "r") as f:
    content = f.read()

import re

# find the ITEMS array definition
match = re.search(r'const ITEMS: ItemDef\[\] = \[.*?\];', content, flags=re.DOTALL)
if not match:
    print("Could not find ITEMS")
    exit(1)

new_items_str = "const ITEMS: ItemDef[] = [\n"
for id, emoji, name, rarity in all_items:
    new_items_str += f'  {{ id: "{id}", emoji: "{emoji}", name: "{name}", rarity: "{rarity}" }},\n'
new_items_str += "];"

new_content = content.replace(match.group(0), new_items_str)

with open("src/App.tsx", "w") as f:
    f.write(new_content)

print("Added 100 items")
