# Daily-WOD-Simple 🦉

**AI 코치가 큰 목표를 매일의 실천 과제(WOD, Workout of the Day)로 나눠 주는 데일리 플래너**

[Daily-WOD-Game](https://github.com/chiprgmj/Daily-WOD-Game)에서 레벨·아이템·캐릭터 같은 게임 요소를 덜어내고, 목표에 맞춘 AI 할 일 가이드만 남긴 간결한 버전입니다.

🔗 **웹서비스:** https://remix-daily-quest-wod-8089.ai.studio/

---

## 만든 이유

게임형 버전(Daily-WOD-Game)은 동기부여에는 좋았지만, 화면이 복잡해 "오늘 무엇을 해야 하는지"를 바로 보기 어려웠습니다.
그래서 같은 AI 코치 기능은 유지하되, 목표 → 오늘의 할 일 → 기록으로 이어지는 흐름에만 집중한 버전을 따로 만들었습니다.

## 주요 기능

| 메뉴 | 기능 |
|---|---|
| 📅 **오늘의 WOD** | 등록한 목표를 바탕으로 AI가 오늘 실천할 과제를 설계. 권장 수련 시간, 타이머·휴식 타이머, 직접 할 일 추가 |
| 🎯 **목표 관리** | 장기 프로젝트·마일스톤·시험 등 목표 유형별 등록과 우선순위 정렬 |
| 📈 **성과 분석** | 완수일수, 완료한 할 일, 성공률, 수행 이력 캘린더, 목표별 누적 시간 |
| 🏛️ **수련 보관소** | 지난 실천 기록 보관 |

- **AI 코치:** Gemini가 목표를 과제로 분해하고, 과제 추가·수정 제안과 오늘의 한마디를 제공
- **로그인 및 동기화:** Google 로그인 후 Firebase Firestore에 데이터 저장 (로그인 없이도 사용 가능)
- **공유:** 오늘의 성과를 이미지로 저장·공유
- **집중 도우미:** 배경 음악, 타이머 완료 알림

## 기술 스택

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Motion
- **Backend:** Express (`server.ts`), Gemini API (`@google/genai`)
- **Data / Auth:** Firebase Authentication, Cloud Firestore
- **개발 · 배포:** Google AI Studio Build 모드

## 로컬 실행

```bash
npm install
cp .env.example .env   # GEMINI_API_KEY 입력 (YOUTUBE_API_KEY는 선택)
npm run dev
```

---

### English

**Daily-WOD-Simple** is a daily planner where an AI coach breaks your big goals into small daily tasks (WODs).
It is a streamlined version of [Daily-WOD-Game](https://github.com/chiprgmj/Daily-WOD-Game): no levels, items or characters, just AI-generated to-do guides based on your goals, with timers, progress stats and Google sign-in sync.

Built with Google AI Studio, React, TypeScript, Gemini API and Firebase.
