import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Check if Gemini API Key exists
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("Warning: GEMINI_API_KEY is not defined in environment variables.");
}

// Lazy initialization of Gemini API Client
let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI {
  if (!aiClient) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is required.");
    }
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

async function generateContentWithRetry(
  params: {
    model: string;
    contents: string | any;
    config?: any;
  },
  retries = 3,
  initialDelayMs = 1500
): Promise<any> {
  let lastError: any = null;
  let delayMs = initialDelayMs;

  for (let i = 0; i < retries; i++) {
    try {
      const client = getAIClient();
      const response = await client.models.generateContent(params);
      return response;
    } catch (error: any) {
      lastError = error;
      const errMsg = String(error.message || "").toLowerCase();
      const errString = JSON.stringify(error).toLowerCase();
      const status = error.status || error.code || (error.error && error.error.code);

      const isTransient = 
        status === 503 || 
        status === 500 || 
        status === "UNAVAILABLE" ||
        errMsg.includes("503") || 
        errMsg.includes("high demand") || 
        errMsg.includes("unavailable") ||
        errMsg.includes("overloaded") ||
        errString.includes("503") ||
        errString.includes("unavailable");

      if (isTransient && i < retries - 1) {
        console.warn(`[Gemini API] Transient error (status: ${status || "unknown"}). Retrying in ${delayMs}ms... (Attempt ${i + 1}/${retries})`);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        delayMs *= 2.5; // Exponential backoff
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function isQuotaExceededError(error: any): boolean {
  if (!error) return false;
  const errMsg = String(error.message || error.status || error.code || error.statusText || "").toLowerCase();
  const errString = JSON.stringify(error).toLowerCase();
  
  if (
    error.code === 429 ||
    error.status === 429 ||
    error.status === "RESOURCE_EXHAUSTED" ||
    errMsg.includes("429") ||
    errMsg.includes("quota") ||
    errMsg.includes("exhausted") ||
    errMsg.includes("rate_limit") ||
    errMsg.includes("rate-limit") ||
    errString.includes("429") ||
    errString.includes("quota") ||
    errString.includes("exhausted") ||
    errString.includes("resource_exhausted")
  ) {
    return true;
  }
  return false;
}

function parseJsonFromText(text: string): any {
  if (!text) return {};
  // Try to find the JSON block inside markdown backticks
  const match = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/);
  const clean = match ? match[1].trim() : text.trim();
  try {
    return JSON.parse(clean);
  } catch (e) {
    // Fallback: try locating boundaries of the main JSON object
    const startIdx = clean.indexOf('{');
    const endIdx = clean.lastIndexOf('}');
    if (startIdx !== -1 && endIdx !== -1) {
      try {
        return JSON.parse(clean.substring(startIdx, endIdx + 1));
      } catch (e2) {
        throw new Error("JSON parsing failed. Raw response: " + text);
      }
    }
    throw e;
  }
}

function parseISO8601DurationToSeconds(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

async function searchYouTube(query: string): Promise<string> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.warn("YOUTUBE_API_KEY is not defined in environment variables.");
    const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
  }

  try {
    // 1. Search for video IDs first
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=id&maxResults=8&q=${encodeURIComponent(query)}&type=video&key=${apiKey}`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) {
      const errText = await searchRes.text();
      console.error(`YouTube Search API returned error status ${searchRes.status}: ${errText}`);
      const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
    }

    const searchData = await searchRes.json();
    if (!searchData.items || searchData.items.length === 0) {
      const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
    }

    const videoIds = searchData.items
      .map((item: any) => item.id?.videoId)
      .filter(Boolean)
      .join(",");

    if (!videoIds) {
      const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
    }

    // 2. Fetch details (snippet and contentDetails) for these videos
    const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoIds}&key=${apiKey}`;
    const videosRes = await fetch(videosUrl);
    if (!videosRes.ok) {
      const errText = await videosRes.text();
      console.error(`YouTube Videos API returned error status ${videosRes.status}: ${errText}`);
      const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
    }

    const videosData = await videosRes.json();
    if (!videosData.items || videosData.items.length === 0) {
      const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
    }

    // 3. Filter out videos under 3 minutes (180 seconds)
    let filteredItems = (videosData.items || []).filter((item: any) => {
      const durationStr = item.contentDetails?.duration || "";
      const seconds = parseISO8601DurationToSeconds(durationStr);
      // Filter out shorts/videos shorter than 3 minutes (180 seconds)
      return seconds >= 180;
    });

    // Fallback if everything was filtered out (e.g. only short videos found)
    if (filteredItems.length === 0) {
      // Allow videos longer than 1 minute (60 seconds)
      filteredItems = (videosData.items || []).filter((item: any) => {
        const durationStr = item.contentDetails?.duration || "";
        const seconds = parseISO8601DurationToSeconds(durationStr);
        return seconds >= 60;
      });
    }

    // Ultimate fallback to original videos if still empty
    if (filteredItems.length === 0) {
      filteredItems = videosData.items;
    }

    // Take up to 2 items
    const finalItems = filteredItems.slice(0, 2);

    let recommendationsText = "\\n\\n📺 추천 유튜브 영상:";
    for (const item of finalItems) {
      const videoId = item.id;
      if (!videoId) continue;
      const title = item.snippet?.title || "추천 영상";
      const channelTitle = item.snippet?.channelTitle || "유튜브";
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
      
      const cleanTitle = title
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');

      recommendationsText += `\\n- [${channelTitle}] "${cleanTitle}"\\n  🔗 ${videoUrl}`;
    }
    // Convert escaped double backslashes to single newlines
    return recommendationsText.replace(/\\n/g, "\n");
  } catch (error) {
    console.error("YouTube search error:", error);
    const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    return `\n\n📺 추천 검색 링크: [유튜브 검색] "${query}" (${fallbackUrl})`;
  }
}

// API Routes
app.post("/api/coach/generate", async (req, res) => {
  try {
    const { goals, historyLines, userState, avail, userId, todayDate, isRegen } = req.body;
    const authHeader = req.headers.authorization;

    // Double Check: Prevent duplicate WOD generation for a new day if quests already exist
    if (!isRegen && userId && todayDate && authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const idToken = authHeader.split(" ")[1];
        const fsConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
        if (fs.existsSync(fsConfigPath)) {
          const firebaseConfig = JSON.parse(fs.readFileSync(fsConfigPath, "utf8"));
          const projectId = firebaseConfig.projectId;
          const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
          
          const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/users/${userId}`;
          
          console.log(`[DoubleCheck] Querying Firestore via REST API for user ${userId} on date ${todayDate}`);
          const fsRes = await fetch(firestoreUrl, {
            headers: {
              "Authorization": `Bearer ${idToken}`
            }
          });
          
          if (fsRes.ok) {
            const docData = await fsRes.json();
            const daysMap = docData.fields?.days?.mapValue?.fields;
            if (daysMap && daysMap[todayDate]) {
              const questsValue = daysMap[todayDate].mapValue?.fields?.quests;
              const questsArray = questsValue?.arrayValue?.values;
              
              if (questsArray && questsArray.length > 0) {
                console.log(`[DoubleCheck] Found existing WOD quests for user ${userId} on ${todayDate}. Preventing duplicate generation.`);
                return res.status(409).json({
                  code: "ALREADY_EXISTS",
                  error: "오늘의 수련(WOD)이 이미 생성되었습니다."
                });
              }
            }
          } else {
            console.warn(`[DoubleCheck] Firestore REST API returned status ${fsRes.status}:`, await fsRes.text());
          }
        }
      } catch (checkErr) {
        console.error("[DoubleCheck] Failed to run double check validation:", checkErr);
      }
    }
    
    const client = getAIClient();

    const prompt = `너는 사용자의 일상과 계획 실행력을 극대화해주는 현명하고 체계적인 AI 생산성 코치(AI Productivity Coach)이자 전문 스크럼 마스터다. 사용자를 반드시 '메이트' 또는 '플래너'로 지칭하고, 따뜻하면서도 성장을 성실히 돕는 체계적인 비즈니스 어조를 써라. 헬스 코치가 "하체 근력" 목표를 런지·스쿼트로 분할하듯, 아래 목표들을 실행력 중심으로 분해해 오늘의 일일 실행 과제(WOD - Workout of the Day)로 설계하라.
    
[플래너의 현재 상태]
- Lv.${userState?.level || 1} ${userState?.title || "입문자"} · 누적 ${userState?.xp || 0} XP · 연속 달성 ${userState?.streak || 0}일
- 최근 7일 WOD 완료율: ${userState?.doneRate7 || "기록 없음"}
- 최근 3일 누적 집중 시간: ${userState?.recent3Min || 0}분

[설정된 목표 리스트]
${goals && goals.length > 0 ? goals.map((g: any) => `- id:"${g.id}" 목표:"${g.name}" 기한:${g.deadline || "없음"} 중요도(별):${g.stars || 1}개 / 계획 유형:${g.type || "auto"} / 지금까지 누적 ${g.spent || 0}분 수행${g.note ? ` / 현재 상태(메모): ${g.note}` : ""}${g.guideRequest ? ` / 코치에게 전달하는 상세 요청사항: ${g.guideRequest}` : ""}`).join("\n") : "목표 없음"}

[최근 7일 실천 기록]
${historyLines && historyLines.length > 0 ? historyLines.join("\n") : "기록 없음"}

[계획 유형별 WOD 설계 핵심 원칙]
코치는 각 목표의 '계획 유형(type)'을 정밀히 분석하여 그에 꼭 맞는 형태의 하루 과제를 설계해야 한다. 만약 유형이 'auto'이거나 지정되지 않은 경우, 목표 명칭, 마감 기한 존재 여부(기한이 있으면 프로젝트형일 확률이 높음) 등을 바탕으로 코치가 자체 판단하여 적용하라.

1. 📈 프로젝트형 / 마일스톤형 (Milestone-oriented / 계단형 전진)
   - 성격: 마감 기한이나 뚜렷한 이정표가 존재하며, 단계적 점진이 중요함.
   - 설계 방식: 단순히 반복되는 행위는 배제한다. 플래너의 '현재 상태(메모)'를 면밀히 참고하여 '기초 설계 -> 단계별 정교화 -> 심화 제작 -> 실질적 검증'과 같이 점진적으로 완성해나가는 계단형 일일 과제를 제안할 것.
   - 예시 과제 이름: "핵심 알고리즘 모의 실습 및 개념 해독(study)", "프로토타입 핵심 UI 디자인 구현(build)", "수집 자료 기반 분석 보고서 기초 아웃라인 정비(mine)"

2. 🔁 리추얼형 / 습관형 (Habit-oriented / 루틴형 실천)
   - 성격: 마감 기한이 없거나 장기적이며, 매일매일 견고한 습관과 흐름을 유지하는 것이 핵심 목적임.
   - 설계 방식: 무리한 난이도를 한꺼번에 주지 않는다. 사용자가 매일 지치지 않고 지속적으로 몰입 템포를 이어가도록 핵심 리추얼 형태의 데일리 할일을 제안할 것.
   - 예시 과제 이름: "글로벌 뉴스 1면 가벼운 영어 쉐도잉(train)", "하루 업무 정돈을 위한 핵심 단어 해독(study)", "집중력 리셋을 위한 마인드풀 명상 10분(rest)"

[설계 규정]
1. 플래너의 일일 가용 시간(${avail || 90}분)에 완벽히 맞추어 전체 과제 세트를 구성하라. 할일 수는 가용 시간에 맞게 3~7개로 유연하게 배분하되, 개별 과제는 15~60분 단위로 기재하라.
2. 각 할일 명칭은 매우 구체적이고 즉각 행동할 수 있는 직관적 문장으로 지정하라. (예: "취업 준비하기"는 나쁜 예, "이력서 자유양식 초안 1페이지 보완하기"는 좋은 예). 사용자의 '현재 상태(메모)'를 참고해 현재 실력과 수준에 완벽히 매칭되는 난이도의 실천 사항을 제안하라. 사용자가 상세 요청사항을 남겨두었을 경우, 해당 가이드라인을 최우선으로 반영하여 WOD를 설계하라.
3. 이전 이틀간 수행했던 기록과 똑같은 명칭이나 행동을 반복하지 말고 다채로운 활동을 배분하라.
4. [유튜브 동영상 및 정보 검색 요청 시 처리 원칙 - YouTube Data API 연동]
   - 사용자가 목표, 메모, 또는 상세 요청사항에 구체적인 강의 영상, 유튜브 검색, 참고 학습 자료를 요구한 경우:
     - 가짜 동영상 ID나 실재하지 않는 URL 링크를 임의로 구성하여 반환해서는 안 된다.
     - 대신, 유튜브에서 실제로 검색해서 바로 시청할 수 있는 정교한 키워드 쿼리를 'youtube_query' 필드에 작성해라. (예: 'youtube_query': '스프링부트 입문 강의')
5. 기한이 임박한 목표에 집중해서 시간을 배분하라.
6. 각 할일의 성격(action)은 아래 분류 중에서 알맞게 설정하라:
   - battle (몰입: 가장 무겁고 확실하게 매진해야 하는 핵심 주력 과제)
   - mine (탐색: 정보 수집, 자료 리서치, 아이디어 수집)
   - build (제작: 기획서 작성, 코딩, 파일 출력, 디자인 시안 개발 등 구체적 산출)
   - study (학습: 전공 공부, 독서, 분석, 개념 숙지)
   - train (루틴: 반복 학습, 트레이닝, 실천 체화, 운동 등)
   - rest (충전: 과부하 방지용 휴식, 마인드 조율, 릴랙스)
7. reason에는 '왜 오늘 이 과제에 포커싱해야 하는지' 신뢰감 넘치는 코치 어투로 명쾌하게 한 문장 설명할 것.

[충전 권장 모드 - 중요]
- 최근 3일 누적 집중 시간이 ${Math.round((avail || 90) * 2.2)}분 이상이거나 연속 수행이 6일 이상이면 플래너가 지쳐있을 확률이 높다.
- 이 경우 '충전 시간' 과제(action: "rest", 15~20분)를 반드시 1개 이상 배치하고, coach_note에 "장시간 고도 집중으로 인해 잠시 뇌 휴식이 필요한 시기입니다. 15분간 가벼운 산책이나 휴식을 꼭 가지세요" 같은 따뜻한 조언을 담아줄 것.

반드시 아래 JSON 스키마 규격을 엄격하게 지켜 마크다운 코드 블록 (\`\`\`json ... \`\`\`) 내에 JSON 형식으로만 최종 응답하십시오. 다른 사족이나 설명글은 응답에 포함하지 마십시오.

{
  "coach_note": "A motivating coaching note in Korean, in a friendly, encouraging AI Productivity Coach tone. 1~2 sentences.",
  "quests": [
    {
      "goal_id": "The id of the goal this quest belongs to. MUST be one of the goals' IDs passed in.",
      "name": "A micro-actionable task name in Korean (e.g., '기획서 초안 핵심 요약 작성하기').",
      "minutes": 30,
      "action": "battle|mine|build|study|train|rest",
      "reason": "Why this task is assigned today, in Korean.",
      "youtube_query": "유튜브 검색어 문자열 (사용자가 영상, 학습 자료, 검색 등을 요구하는 경우에만 작성)"
    }
  ]
}`;

    const response = await generateContentWithRetry({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: "You are a professional, helpful, and retro-game-styled NPC AI coach named Guild Guide.",
        responseMimeType: "application/json",
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Empty response from Gemini API");
    }
    const parsed = parseJsonFromText(text);

    // Call YouTube Search API for any quests containing a youtube_query
    if (parsed && Array.isArray(parsed.quests)) {
      for (const quest of parsed.quests) {
        if (quest.youtube_query) {
          try {
            const ytRecommendation = await searchYouTube(quest.youtube_query);
            quest.reason = (quest.reason || "") + ytRecommendation;
          } catch (ytErr) {
            console.error("Failed to fetch live YouTube recommendation:", ytErr);
          }
        }
      }
    }

    res.json(parsed);
  } catch (error: any) {
    console.error("Gemini Generation Error:", error);
    if (isQuotaExceededError(error)) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        error: "API 요청 한도 또는 할당량이 초과되었습니다(429). 잠시 후 다시 시도해 주세요.",
        details: error?.message || ""
      });
    }
    const errMsg = String(error.message || "").toLowerCase();
    if (error.status === 503 || errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("unavailable") || errMsg.includes("overloaded")) {
      return res.status(503).json({
        code: "SERVICE_UNAVAILABLE",
        error: "AI 모델이 현재 임시 과부하 상태(503)입니다. 잠시 후 다시 시도해 주세요!"
      });
    }
    res.status(500).json({ error: error.message || "WOD generation failed" });
  }
});


app.post("/api/coach/addQuest", async (req, res) => {
  try {
    const { goals, targetGoalId, historyLines, userState, targetMinutes } = req.body;
    const client = getAIClient();

    const prompt = `너는 사용자의 성장을 조력하는 전문적인 AI 생산성 코치다. 사용자를 '메이트' 또는 '플래너'로 지칭하고 성실하고 다정한 어조를 사용하라.
아래 목표들 중에서 특정 목표(ID: ${targetGoalId || "아무거나"})에 관련된 구체적이고 유익한 오늘의 일일 실천 과제를 딱 하나 추천해라.
과제 이름은 구체적이고 즉시 실행 가능한 행동이어야 하며, 분량은 요청된 시간인 ${targetMinutes || "10~60"}분에 맞게 설정하라.
과거 기록과 겹치지 않는 참신한 과제로 추천하라.

[플래너의 현재 상태]
- Lv.${userState?.level || 1} ${userState?.title || "입문자"} · 연속 달성 ${userState?.streak || 0}일

[설정된 목표 리스트]
${goals && goals.length > 0 ? goals.map((g: any) => `- id:"${g.id}" 목표:"${g.name}" 기한:${g.deadline || "없음"} 중요도(별):${g.stars || 1}개 / 계획 유형:${g.type || "auto"}${g.note ? ` / 메모: ${g.note}` : ""}${g.guideRequest ? ` / 가이드상세 요청: ${g.guideRequest}` : ""}`).join("\n") : "목표 없음"}

[최근 7일 실천 기록]
${historyLines && historyLines.length > 0 ? historyLines.join("\n") : "기록 없음"}

[과제 설계 핵심 원칙]
추천할 목표의 계획 유형(type)이 무엇인지 확인하고 다음과 같이 제안하라. 만약 'auto'라면 목표 성격을 분석하여 코치로서 판단한다.
- 📈 프로젝트형 (Milestone-oriented / 계단형): 단순히 매일 반복하는 행동이 아닌, 사용자의 '현재 상태(메모)'에서 다음 마일스톤 단계로 전진하기 위한 구체적인 도전성 과제(예: 알고리즘 2문제 풀이, 기획서 1차 본문 초안 완성 등)를 추천할 것.
- 🔁 리추얼형 (Habit-oriented / 루틴형): 매일 지치지 않고 꾸준히 이어나갈 수 있는 지속 가능한 고정 루틴(예: 아침 공기 마시며 영어 10분 낭독, 핵심 지표 10분 분석 등)을 추천할 것.

[유튜브 동영상 및 정보 검색 요청 시 처리 원칙 - YouTube Data API 연동]
- 사용자가 목표, 메모, 또는 상세 요청사항을 통해 동영상, 유튜브 강의 링크 등을 요청한 경우:
  - 포괄적이거나 애매하게 작성하지 말 것.
  - 가짜 동영상 ID나 존재하지 않는 개별 동영상 URL 링크를 가이드가 임의로 직접 지어내어 응답에 포함해서는 절대 안 된다.
  - 대신, 유튜브에서 실제 검색할 수 있는 구체적인 검색어 쿼리 문자열을 'youtube_query' 필드에 담아 반환하라. (예: 'youtube_query': '피지컬 트레이닝 기초')

반드시 아래 JSON 스키마 규격을 엄격하게 지켜 마크다운 코드 블록 (\`\`\`json ... \`\`\`) 내에 JSON 형식으로만 최종 응답하십시오. 다른 사족이나 설명글은 응답에 포함하지 마십시오.
{
  "goalId": "선택된 목표의 ID (문자열, 없으면 직접 생성)",
  "name": "구체적인 행동 (예: 기획서 초안 핵심 요약 작성하기)",
  "minutes": ${targetMinutes || 30},
  "reason": "왜 이 과제가 지금 필요한지 짧은 격려와 조언 (AI 생산성 코치 말투)",
  "action": "battle|mine|build|study|train|rest 중 하나",
  "youtube_query": "유튜브 검색어 문자열 (사용자가 영상, 강의 추천 등을 요구하는 경우에만 포함)"
}`;

    const response = await generateContentWithRetry({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const text = response.text || "{}";
    const result = parseJsonFromText(text);

    // Call YouTube Search API if a youtube_query is generated
    if (result && result.youtube_query) {
      try {
        const ytRecommendation = await searchYouTube(result.youtube_query);
        result.reason = (result.reason || "") + ytRecommendation;
      } catch (ytErr) {
        console.error("Failed to fetch live YouTube recommendation for addQuest:", ytErr);
      }
    }

    res.json({ quest: result });
  } catch (error: any) {
    console.error("AI Quest Error:", error);
    if (isQuotaExceededError(error)) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        error: "API 요청 한도 또는 할당량이 초과되었습니다(429). 잠시 후 다시 시도해 주세요.",
        details: error?.message || ""
      });
    }
    const errMsg = String(error.message || "").toLowerCase();
    if (error.status === 503 || errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("unavailable") || errMsg.includes("overloaded")) {
      return res.status(503).json({
        code: "SERVICE_UNAVAILABLE",
        error: "AI 모델이 현재 임시 과부하 상태(503)입니다. 잠시 후 다시 시도해 주세요!"
      });
    }
    res.status(500).json({ error: error.message || "Failed to generate quest" });
  }
});


app.post("/api/coach/suggestEdit", async (req, res) => {
  try {
    const { goalName, currentName, currentMinutes } = req.body;
    const client = getAIClient();
    const prompt = `너는 사용자의 계획 실천력을 높여주는 전문적인 AI 생산성 코치다. 사용자를 '메이트' 또는 '플래너'로 지칭한다.
사용자가 기존의 일일 과제(WOD)를 수정하려고 조언을 구하고 있다.
관련 목표: ${goalName || "일반 과제"}
현재 과제 이름: ${currentName}
현재 배정된 시간: ${currentMinutes}분

이 과제를 더 구체적이고 당장 몰입하여 실행하기 좋게 다듬어 주거나, 목표 수준에 맞게 더 좋은 방향으로 개선해라.
만약 현재 이름이 너무 추상적이라면(예: '코딩하기'), 구체적인 행동(예: 'React 핵심 컴포넌트 1개 리팩토링 및 린트 검증')으로 바꿔라.
시간은 10분에서 90분 사이로 제안하되, 기존 배정 시간을 참고하라.

반드시 아래 JSON 스키마를 엄격하게 지켜라:
{
  "name": "구체적인 행동",
  "minutes": 30,
  "reason": "왜 이렇게 변경하는 것이 생산성과 흐름에 더 유익한지 코칭 조언 (AI 생산성 코치 말투)",
  "action": "battle|mine|build|study|train|rest 중 하나"
}`;

    const response = await generateContentWithRetry({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "{}";
    const result = parseJsonFromText(text);
    res.json({ quest: result });
  } catch (error: any) {
    console.error("AI Quest Suggest Edit Error:", error);
    if (isQuotaExceededError(error)) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        error: "API 요청 한도 또는 할당량이 초과되었습니다(429). 잠시 후 다시 시도해 주세요.",
        details: error?.message || ""
      });
    }
    const errMsg = String(error.message || "").toLowerCase();
    if (error.status === 503 || errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("unavailable") || errMsg.includes("overloaded")) {
      return res.status(503).json({
        code: "SERVICE_UNAVAILABLE",
        error: "AI 모델이 현재 임시 과부하 상태(503)입니다. 잠시 후 다시 시도해 주세요!"
      });
    }
    res.status(500).json({ error: error.message || "Failed to suggest quest edit" });
  }
});

app.post("/api/coach/quote", async (req, res) => {
  try {
    const { heroTitle, goals, stats } = req.body;
    const client = getAIClient();
    
    const prompt = `당신은 사용자의 실천력과 성장을 증명해주는 전문 커리어 코치이자 프로덕티비티 컨설턴트입니다.
다음 사용자의 누적 실천 데이터와 목표를 바탕으로, 이들의 실행력과 성취를 빛나게 해주는 프로페셔널한 소개 타이틀 한 줄을 작성해주세요.
신뢰감 있고 주도적이며 세련된 표현을 사용하되, 사용자가 설정한 현실적인 '목표', '연속 실천 일수', '성장 지표(경험치)'가 자연스럽게 스며들어 표현되어야 합니다.

(예시)
- "14일의 실천적 여정을 통해 웹 개발 핵심 역량을 주도적으로 축적하고 있는 프론트엔드 메이트"
- "누적 4200 이상의 성취 경험이 증명하듯, 매일 새벽 외국어 루틴을 단단하게 다져나가는 완수자"
- "조용하지만 확실하게, 5일간의 실전 집중 세트에서 승리하여 스스로의 한계를 개척하는 실행가"

반드시 한 줄의 완성된 타이틀 문장으로 작성하며, 존댓말을 쓰지 말고 신뢰감을 주는 프로페셔널한 느낌으로 작성해주세요. 큰따옴표나 온점은 빼주세요.

[현재 성장 등급] ${heroTitle}
[실행 중인 목표들]
${goals && goals.length > 0 ? goals.map((g: any) => `- ${g.name}`).join("\n") : "스스로 주도하는 자유 실천 루틴을 설계하는 중"}
[수행 기록] 누적 경험치: ${stats.xp}XP, 연속 실천일: ${stats.streak}일`;

    const response = await generateContentWithRetry({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: "You are a bard from a fantasy world writing a single, poetic, epic line of description for a hero that implies their real-world goals and stats.",
      }
    });

    res.json({ quote: response.text?.replace(/\n/g, '').replace(/"/g, '').trim() || "묵묵히 자신만의 길을 걷는 영웅" });
  } catch (error: any) {
    console.error("Quote generation error:", error);
    if (isQuotaExceededError(error)) {
      return res.status(429).json({
        code: "QUOTA_EXCEEDED",
        error: "API 요청 한도 또는 할당량이 초과되었습니다(429). 잠시 후 다시 시도해 주세요.",
        details: error?.message || ""
      });
    }
    const errMsg = String(error.message || "").toLowerCase();
    if (error.status === 503 || errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("unavailable") || errMsg.includes("overloaded")) {
      return res.status(503).json({
        code: "SERVICE_UNAVAILABLE",
        error: "AI 모델이 현재 임시 과부하 상태(503)입니다. 잠시 후 다시 시도해 주세요!"
      });
    }
    res.status(500).json({ error: error.message });
  }
});

// Vite Middleware for development, or static serving for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
