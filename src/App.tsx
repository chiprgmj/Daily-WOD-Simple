import { useState, useEffect, useRef } from "react";
import { db, doc, setDoc, onSnapshot, getDoc, deleteDoc, auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, User } from "./firebase";

// ─────────────────────────────────────────────
// 데일리 퀘스트 WOD v2 — AI 코치가 큰 목표를 오늘의 퀘스트로 쪼개주는 앱
// ─────────────────────────────────────────────

interface Goal {
  id: string;
  name: string;
  deadline: string | null;
  note: string;
  color: string;
  stars?: number;
  guideRequest?: string;
  type?: "milestone" | "habit" | "auto";
  status?: "active" | "completed" | "failed";
}

interface Quest {
  id: string;
  goalId: string;
  name: string;
  minutes: number;
  action: string;
  reason: string;
  color: string;
  done: boolean;
}

interface DayEntry {
  quests: Quest[];
  coachNote: string;
  bonus: boolean;
  penalized?: boolean;
  freeAdds?: number;
  regenCount?: number;
  guideAddCount?: number;
}

const GOAL_COLORS = ["#E8B44C", "#7BC98F", "#6FA8DC", "#C08BD6", "#E07A6B", "#5FC9C0"];



// 퀘스트 액션: 코치가 퀘스트 성격에 맞게 지정하는 장면 (아이콘·효과음·라벨)
const ACTIONS: Record<string, { icon: string; label: string; sound: string }> = {
  battle: { icon: "⚡", label: "집중 실천", sound: "hit" },      // 도전적·어려운 과제
  mine:   { icon: "🔍", label: "자료조사/리서치", sound: "mine" }, // 자료 수집·리서치
  build:  { icon: "📝", label: "문서/기획 제작", sound: "build" }, // 문서·결과물 제작
  study:  { icon: "📖", label: "학습/리서치", sound: "study" },   // 공부·읽기
  train:  { icon: "🎯", label: "반복 훈련", sound: "train" },   // 반복 연습·훈련
  rest:   { icon: "☕", label: "휴식 시간", sound: "rest" },    // 회복의 시간
};

function renderTextWithLinks(text: string) {
  if (!text) return null;
  const regex = /(\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\))|(https?:\/\/[^\s\)]+)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  const localRegex = new RegExp(regex);
  while ((match = localRegex.exec(text)) !== null) {
    const matchIndex = match.index;
    if (matchIndex > lastIndex) {
      parts.push(text.substring(lastIndex, matchIndex));
    }
    if (match[1]) {
      const label = match[2];
      const url = match[3];
      const isYoutube = url.includes("youtube.com") || url.includes("youtu.be");
      parts.push(
        <a
          key={matchIndex}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--primary)] hover:underline font-extrabold break-all transition-all inline-flex items-center gap-1 bg-[var(--primary-dim)]/50 px-1.5 py-0.5 rounded"
        >
          {isYoutube ? "📺 " : "🔗 "}{label}
        </a>
      );
    } else {
      const url = match[4] || match[0];
      const isYoutube = url.includes("youtube.com") || url.includes("youtu.be");
      parts.push(
        <a
          key={matchIndex}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--primary)] hover:underline font-extrabold break-all transition-all inline-flex items-center gap-1 bg-[var(--primary-dim)]/50 px-1.5 py-0.5 rounded"
        >
          {isYoutube ? "📺 YouTube 링크" : "🔗 " + url}
        </a>
      );
    }
    lastIndex = localRegex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }
  return <>{parts}</>;
}

function todayKey(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getPoeticQuote(goals: any[], streak: number): string {
  const activeGoals = (goals || []).filter(g => g.status !== "completed" && g.status !== "failed");
  const primaryGoal = activeGoals.length > 0 ? activeGoals[0].name : "지속 가능한 성장";
  const templates = [
    `${streak > 0 ? `${streak}일간 묵묵히 실천을 이어가며 ` : ""}'${primaryGoal}'의 목표를 견고히 세워가는 중입니다.`,
    `매일 작은 실천들이 모여 '${primaryGoal}'이라는 의미 있는 열매를 맺어가고 있습니다.`,
    `치열하게 '${primaryGoal}'에 몰입하며 어제보다 나은 오늘의 길을 개척하는 아름다운 실천입니다.`,
    `${streak > 0 ? `${streak}일의 꾸준함과 집중력으로 ` : ""}'${primaryGoal}'의 단단한 성장의 토대를 닦고 있습니다.`,
    `오직 나만의 호흡과 리듬으로 '${primaryGoal}'을 향해 묵묵히 걸어나가고 있습니다.`,
    `${streak > 0 ? `${streak}일 동안 성실히 타오르는 열정으로 ` : ""}'${primaryGoal}'의 소중한 여정을 완성해 가고 있습니다.`
  ];
  
  const idx = (primaryGoal.length + streak) % templates.length;
  return templates[idx];
}





// 마감일까지 남은 일수 계산
function dday(deadline: string | null): number | null {
  if (!deadline) return null;
  const diff = Math.ceil((new Date(deadline + "T23:59:59").getTime() - new Date().getTime()) / 86400000);
  return diff;
}

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function isDeepEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!isDeepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) return false;
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
      if (!isDeepEqual(a[key], b[key])) return false;
    }
    return true;
  }
  return false;
}

function findQuestInDays(daysObj: any, qid: string): { quest: any; date: string } | null {
  if (!daysObj || typeof daysObj !== "object") return null;
  for (const date in daysObj) {
    const quests = daysObj[date]?.quests;
    if (Array.isArray(quests)) {
      const quest = quests.find((q: any) => q && q.id === qid);
      if (quest) return { quest, date };
    }
  }
  return null;
}

const STORAGE_KEY = "wod-state-v2";
const uid = (): string => Math.random().toString(36).slice(2, 9);

const formatGoalTime = (totalMinutes: number) => {
  if (totalMinutes <= 0) {
    return {
      formatted: "0분",
      literal: "0",
      d: 0, h: 0, m: 0
    };
  }

  const d = Math.floor(totalMinutes / (24 * 60));
  const h = Math.floor((totalMinutes % (24 * 60)) / 60);
  const m = totalMinutes % 60;
  
  // 0인 단위는 한글 표시에서 생략
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}일`);
  if (h > 0) parts.push(`${h}시간`);
  if (m > 0) parts.push(`${m}분`);
  const formatted = parts.join(" ") || "0분";

  // 기준 상한에 따라 리터럴 포맷 생략 설정 (ex. d가 0이면 h:mm만, h도 0이면 m만)
  let literal = "";
  if (d > 0) {
    const hh = String(h).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    literal = `${d}:${hh}:${mm}`;
  } else if (h > 0) {
    const mm = String(m).padStart(2, "0");
    literal = `${h}:${mm}`;
  } else {
    literal = `${m}`;
  }
  
  return {
    formatted,
    literal,
    d, h, m
  };
};

// Robust key-value storage helper with cloud and localStorage support
const storageHelper = {
  async get(key: string): Promise<string | null> {
    if (typeof window !== "undefined" && (window as any).storage?.get) {
      try {
        const res = await (window as any).storage.get(key);
        return res?.value || null;
      } catch (e) {
        console.warn("Platform storage get error:", e);
      }
    }
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    return null;
  },
  async set(key: string, value: string): Promise<void> {
    if (typeof window !== "undefined" && (window as any).storage?.set) {
      try {
        await (window as any).storage.set(key, value);
        return;
      } catch (e) {
        console.warn("Platform storage set error:", e);
      }
    }
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  }
};

export default function DailyQuestWOD() {
  // ── 전역 상태 ──
  const [loaded, setLoaded] = useState<boolean>(false);
  const [isFetchingCloud, setIsFetchingCloud] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  const [showIframeLoginWarning, setShowIframeLoginWarning] = useState<boolean>(false);
  const [theme, setTheme] = useState<"dark" | "light">("light");
  const isDark = theme === "dark";
  const C = {
    bg: isDark ? "#101216" : "#F2F4F6",
    card: isDark ? "#17191E" : "#FFFFFF",
    cardSoft: isDark ? "#22262E" : "#FFFFFF",
    line: isDark ? "#2C313D" : "#E5E8EB",
    gold: isDark ? "#3182F6" : "#3182F6", // Toss Blue Accent!
    goldDim: isDark ? "#1E293B" : "#E8F3FF", // Toss Blue Dim Accent!
    green: isDark ? "#10B981" : "#059669", // Emerald Green
    red: isDark ? "#F04452" : "#F04452", // Toss Warning Red
    blue: isDark ? "#3182F6" : "#3182F6", // Toss Blue
    text: isDark ? "#F9FAFB" : "#191F28", // Toss Typography Primary
    sub: isDark ? "#9CA3AF" : "#4E5968", // Toss Typography Secondary
  };
  const [goals, setGoals] = useState<Goal[]>([]);            // [{id, name, deadline, note, color}]
  const [weekdayMin, setWeekdayMin] = useState<number | string>(90);    // 평일 수련 가능 시간(분)
  const [weekendMin, setWeekendMin] = useState<number | string>(120);   // 주말 수련 가능 시간(분)
  const [days, setDays] = useState<Record<string, DayEntry>>({}); // { 'YYYY-MM-DD': {quests:[...], coachNote, bonus} }
  const [tab, setTab] = useState<string>("today");
  const [profileNickname, setProfileNickname] = useState<string>("오늘의 실천가");
  const [profileStatus, setProfileStatus] = useState<string>("오늘도 묵묵히 실천하기");
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [tempNickname, setTempNickname] = useState<string>("");
  const [tempStatus, setTempStatus] = useState<string>("");
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(false);
  const [notifyTime, setNotifyTime] = useState<string>("09:00");
  const [tempNotifyEnabled, setTempNotifyEnabled] = useState<boolean>(false);
  const [tempNotifyTime, setTempNotifyTime] = useState<string>("09:00");
  const [showHootyModal, setShowHootyModal] = useState<boolean>(false);
  const [showHootyGuide, setShowHootyGuide] = useState<boolean>(false);
  const isIAB = typeof navigator !== "undefined" && /kakaotalk|instagram|fb_iab|fbav|line/i.test(navigator.userAgent);
  const lastNotifiedDateRef = useRef<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [aiConnectionError, setAiConnectionError] = useState<{
    type: "wod" | "todo";
    isRegen?: boolean;
    existingQuests?: Quest[];
  } | null>(null);
  const [generating, setGenerating] = useState<boolean>(false);
  const generatingRef = useRef<boolean>(false);
  const autoGenAttemptedKeyRef = useRef<string | null>(null);
  const [quotaExceededModalOpen, setQuotaExceededModalOpen] = useState<boolean>(false);
  const [quotaErrorDetail, setQuotaErrorDetail] = useState<string>("");
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [calYear, setCalYear] = useState<number>(new Date().getFullYear());
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [showCompletedQuests, setShowCompletedQuests] = useState<boolean>(false);
  const [showQuestTransitionModal, setShowQuestTransitionModal] = useState<boolean>(false);
  const [pendingStartQuest, setPendingStartQuest] = useState<Quest | null>(null);
  const [shareModal, setShareModal] = useState<boolean>(false);
  const [shareQuote, setShareQuote] = useState<string>("");
  const [isShareLoading, setIsShareLoading] = useState<boolean>(false);
  const shareRef = useRef<HTMLDivElement>(null);
  const [calMonth, setCalMonth] = useState<number>(new Date().getMonth());
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);
  const [expandedQuests, setExpandedQuests] = useState<Record<string, boolean>>({});
  const [archiveFilter, setArchiveFilter] = useState<"all" | "completed" | "pending">("all");
  const [archivePage, setArchivePage] = useState<number>(1);
  const toggleQuestExpand = (uniqueKey: string) => {
    setExpandedQuests((prev) => ({
      ...prev,
      [uniqueKey]: !prev[uniqueKey],
    }));
  };

  // ── 타이머 상태 ──
  const [activeQuest, setActiveQuest] = useState<string | null>(null);
  const [deletingQuestId, setDeletingQuestId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [timerEndTime, setTimerEndTime] = useState<number | null>(null);
  const [timerPausedRemaining, setTimerPausedRemaining] = useState<number | null>(null);
  const tickRef = useRef<any>(null);

  // ── 휴식 타이머 ──
  const [breakPromptFor, setBreakPromptFor] = useState<string | null>(null);
  const [breakRemaining, setBreakRemaining] = useState<number>(0);
  const [breakRunning, setBreakRunning] = useState<boolean>(false);
  const breakTickRef = useRef<any>(null);

  // ── 폼 상태 ──
  const [goalName, setGoalName] = useState<string>("");
  const [goalDeadline, setGoalDeadline] = useState<string>("");
  const [goalNote, setGoalNote] = useState<string>("");
  const [goalStars, setGoalStars] = useState<number>(0);
  const [goalGuideRequest, setGoalGuideRequest] = useState<string>("");
  const [goalType, setGoalType] = useState<"milestone" | "habit" | "auto">("auto");
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalName, setEditGoalName] = useState<string>("");
  const [editGoalDeadline, setEditGoalDeadline] = useState<string>("");
  const [editGoalNote, setEditGoalNote] = useState<string>("");
  const [editGoalStars, setEditGoalStars] = useState<number>(0);
  const [editGoalGuideRequest, setEditGoalGuideRequest] = useState<string>("");
  const [editGoalType, setEditGoalType] = useState<"milestone" | "habit" | "auto">("auto");
  const [editingId, setEditingId] = useState<string | null>(null);  // 수정 중인 할일 id
  const [editName, setEditName] = useState<string>("");
  const [editMin, setEditMin] = useState<number | string>(30);
  const [editReason, setEditReason] = useState<string>("직접 수정한 할일");
  const [editAction, setEditAction] = useState<string>("");
  const [showAdd, setShowAdd] = useState<boolean>(false);     // 할일 추가 폼 표시
  const [addName, setAddName] = useState<string>("");
  const [addMin, setAddMin] = useState<number | string>(30);
  const [addGoalId, setAddGoalId] = useState<string>("");

  const lastSavedCloudPayloadRef = useRef<any>(null);
  const addAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let startTarget: Node | null = null;

    function handlePointerDown(event: PointerEvent) {
      startX = event.clientX;
      startY = event.clientY;
      startTarget = event.target as Node;
    }

    function handlePointerUp(event: PointerEvent) {
      if (!showAdd || !addAreaRef.current) return;

      const endX = event.clientX;
      const endY = event.clientY;
      const endTarget = event.target as Node;

      // 드래그나 스크롤 판정 (움직인 거리가 8px을 초과하면 닫지 않음)
      const dx = endX - startX;
      const dy = endY - startY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > 8) return;

      // 터치 시작점이나 끝점이 할일 추가 영역 내부라면 닫지 않음
      if (addAreaRef.current.contains(startTarget) || addAreaRef.current.contains(endTarget)) {
        return;
      }

      if (!document.body.contains(endTarget)) return;

      setShowAdd(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("pointerup", handlePointerUp);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("pointerup", handlePointerUp);
    };
  }, [showAdd]);

  // Tab change auto-scroll for mobile
  useEffect(() => {
    if (window.innerWidth < 1024) {
      const element = document.getElementById("active-tab-content-anchor");
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [tab]);

  const today = todayKey();
  const todayEntry = days[today];
  const todayQuests = todayEntry?.quests || [];

  // 과거의 모든 수련(WOD) 목록 수집 (완료/미완료 모두 포함)
  const archivedQuests = Object.keys(days)
    .filter((k) => k < today)
    .reduce<{ date: string; quest: Quest }[]>((acc, dateStr) => {
      const entry = days[dateStr];
      if (entry && entry.quests) {
        entry.quests.forEach((q) => {
          acc.push({ date: dateStr, quest: q });
        });
      }
      return acc;
    }, []);

  // 최신 날짜순 정렬
  archivedQuests.sort((a, b) => b.date.localeCompare(a.date));

  // ── 8비트 사운드 엔진 (Web Audio API 스퀘어파 합성) ──
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const soundOnRef = useRef<boolean>(true);           // 타이머 콜백에서 최신 값을 읽기 위한 ref
  const [timerSoundOn, setTimerSoundOn] = useState<boolean>(true);
  const timerSoundOnRef = useRef<boolean>(true);
  const audioRef = useRef<AudioContext | null>(null);
  useEffect(() => { soundOnRef.current = soundOn; }, [soundOn]);
  useEffect(() => { timerSoundOnRef.current = timerSoundOn; }, [timerSoundOn]);

  function audioCtx(): AudioContext {
    if (!audioRef.current) {
      audioRef.current = new ((window as any).AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioRef.current.state === "suspended") {
      audioRef.current.resume();
    }
    return audioRef.current;
  }

  // 단일 비프음: 주파수, 시작 지연(초), 길이(초), 파형, 볼륨
  function beep(freq: number, start: number, dur: number, type: OscillatorType = "square", vol = 0.12) {
    try {
      const ac = audioCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t = ac.currentTime + start;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) {
      // Ignore web audio exceptions cleanly
    }
  }

  // 효과음 뱅크: 사용 안 함
  function play(name: string) {
    // sound disabled
  }

  function showToast(msg: string, ms = 2500) {
    setToast(msg);
    setTimeout(() => setToast(null), ms);
  }

  const handleGoogleLogin = async () => {
    try {
      play("resume");
      await signInWithPopup(auth, googleProvider);
      showToast("성공적으로 로그인되었습니다! 🎉");
    } catch (error: any) {
      console.error("Login Error details:", error);
      if (error.code === 'auth/popup-blocked') {
        showToast("💡 브라우저의 [팝업 차단]을 해제하고 다시 시도해 주세요! (주소창의 팝업 허용 버튼 클릭)", 5000);
      } else if (error.code === 'auth/cancelled-popup-request') {
        showToast("🔄 다른 로그인 창이 이미 열려있거나 요청이 대기 중입니다. 잠시 후 다시 시도해 주세요.", 5000);
      } else if (error.code === 'auth/popup-closed-by-user') {
        showToast("로그인이 취소되었습니다.");
      } else if (error.code === 'auth/unauthorized-domain') {
        const domain = window.location.hostname;
        showToast(`⚠️ 승인되지 않은 도메인입니다.\nFirebase 콘솔에 [${domain}] 도메인을 추가해 주세요!`, 6000);
      } else {
        const isIframe = window.self !== window.top;
        if (isIframe) {
          setShowIframeLoginWarning(true);
        } else {
          showToast(`⚠️ 로그인 실패 (${error.code || "오류"}): ${error.message || "확인이 필요합니다."}`, 5000);
        }
      }
    }
  };

  const handleLogout = async () => {
    try {
      play("clear");
      await signOut(auth);
      showToast("로그아웃 되었습니다. 로컬 저장 모드로 전환합니다.");
    } catch (error) {
      console.error("Logout Error:", error);
      showToast("로그아웃 실패");
    }
  };

  // ── Web Notifications Trigger & Scheduler Logic (Mystery Theme) ──
  useEffect(() => {
    if (!notifyEnabled) return;

    const interval = setInterval(() => {
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      
      if (currentHHMM === notifyTime) {
        const todayStr = todayKey();
        if (lastNotifiedDateRef.current !== todayStr) {
          lastNotifiedDateRef.current = todayStr;
          triggerMysteryNotification();
        }
      }
    }, 20000); // Check every 20s

    return () => clearInterval(interval);
  }, [notifyEnabled, notifyTime]);

  const MYSTERY_MESSAGES = [
    "오늘의 성장을 위한 3개의 할일이 봉인되어 있습니다. 탭해서 잠금 해제!"
  ];

  function triggerMysteryNotification() {
    if (!("Notification" in window)) return;
    
    if (Notification.permission === "granted") {
      const msg = MYSTERY_MESSAGES[0];
      
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      
      if (isMobile && navigator.serviceWorker) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification("📅 [WOD 알림] 플래너를 펼쳐 오늘의 완수 과제를 확인하세요.", {
            body: msg,
            icon: "/favicon.ico",
            tag: "mystery-wod-notif"
          });
        }).catch((err) => {
          console.warn("ServiceWorker showNotification failed, trying fallback:", err);
          fallbackNativeNotification(msg);
        });
      } else {
        fallbackNativeNotification(msg);
      }

      play("drop");
    }
  }

  function fallbackNativeNotification(msg: string) {
    try {
      const notif = new Notification("📅 [WOD 알림] 플래너를 펼쳐 오늘의 완수 과제를 확인하세요.", {
        body: msg,
        icon: "/favicon.ico",
        tag: "mystery-wod-notif"
      });

      notif.onclick = () => {
        window.focus();
        setTab("today");
      };
    } catch (err) {
      console.warn("Native Notification construction failed, trying service worker fallback:", err);
      if (navigator.serviceWorker) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification("📅 [WOD 알림] 플래너를 펼쳐 오늘의 완수 과제를 확인하세요.", {
            body: msg,
            icon: "/favicon.ico",
            tag: "mystery-wod-notif"
          });
        }).catch((e) => console.warn("ServiceWorker notification failed:", e));
      }
    }
  }

  useEffect(() => {
    let unsubSnapshot = () => {};
    let unsubAuth = () => {};

    (async () => {
      try {
        const storedStr = await storageHelper.get(STORAGE_KEY);
        if (storedStr) {
          const s = JSON.parse(storedStr);
          setGoals(s.goals || []);
          setProfileNickname(s.profileNickname || "오늘의 실천가");
          setProfileStatus(s.profileStatus || "오늘도 묵묵히 실천하기");
          setTheme(s.theme || "light");

          setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);
          setWeekendMin(s.weekendMin || s.dailyMinutes || 120);
          setSoundOn(s.soundOn ?? true);
          setNotifyEnabled(s.notifyEnabled ?? false);
          setNotifyTime(s.notifyTime || "09:00");

          const localActiveQuest = s.activeQuest || null;
          const localTimerEndTime = s.timerEndTime || null;
          const localTimerPausedRemaining = s.timerPausedRemaining || null;
          const localRunning = s.running || false;

          setActiveQuest(localActiveQuest);
          setTimerEndTime(localTimerEndTime);
          setTimerPausedRemaining(localTimerPausedRemaining);

          const prevDays = s.days || {};

          if (localRunning && localTimerEndTime) {
            const diff = Math.max(0, Math.floor((localTimerEndTime - Date.now()) / 1000));
            if (diff <= 0) {
              setRemaining(0);
              setRunning(false);
              setTimerEndTime(null);
              setTimerPausedRemaining(0);
              if (localActiveQuest) {
                setTimeout(() => {
                  showToast("⏱️ 자리를 비우신 동안 수련 시간이 경과한 수련이 있습니다! 수련 완료를 수령해 주세요. 🎉", 4500);
                }, 2000);
              }
            } else {
              setRemaining(diff);
              setRunning(true);
              setTimeout(() => {
                showToast("⚔️ 현재 수행 중인 수련이 존재합니다. 계속 힘내십시오!", 3500);
              }, 2000);
            }
          } else {
            setRemaining(localTimerPausedRemaining || 0);
            setRunning(localRunning);
            if (localActiveQuest && localTimerPausedRemaining !== null) {
              setTimeout(() => {
                showToast("⏸️ 일시정지 상태인 수련이 있습니다.", 3500);
              }, 2000);
            }
          }
          const newDays = { ...prevDays };
          Object.keys(prevDays).forEach((k) => {
            if (k >= todayKey()) return;
            const entry = prevDays[k];
            if (!entry || entry.penalized) return;
            newDays[k] = { ...entry, penalized: true };
          });
          setDays(newDays);
        }
      } catch (e) {
        console.warn("로컬 데이터 로드 실패", e);
      } finally {
        setLoaded(true);
      }

      unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
        setUser(currentUser);
        if (currentUser) {
          setIsFetchingCloud(true);
          try {
            unsubSnapshot = onSnapshot(doc(db, "users", currentUser.uid), async (snap) => {
              if (snap.metadata.hasPendingWrites) return;

              if (snap.exists()) {
                const s = snap.data();
                const cloudGoals = s.goals || [];
                const localStr = await storageHelper.get(STORAGE_KEY);
                if (cloudGoals.length === 0 && localStr) {
                  try {
                    const localData = JSON.parse(localStr);
                    if (localData.goals && localData.goals.length > 0) {
                      console.log("클라우드 데이터가 비어있어 로컬 데이터를 유지합니다.");
                      setIsFetchingCloud(false);
                      await setDoc(doc(db, "users", currentUser.uid), { ...localData, lastLogin: new Date().toISOString() }, { merge: true });
                      return;
                    }
                  } catch (err) {
                    console.warn("로컬 WOD 병합 분석 실패", err);
                  }
                }

                setGoals(cloudGoals);
                setProfileNickname(s.profileNickname || "오늘의 실천가");
                setProfileStatus(s.profileStatus || "오늘도 묵묵히 실천하기");
                setTheme(s.theme || "light");
                setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);
                setWeekendMin(s.weekendMin || s.dailyMinutes || 120);
                setSoundOn(s.soundOn ?? true);
                setNotifyEnabled(s.notifyEnabled ?? false);
                setNotifyTime(s.notifyTime || "09:00");

                const cloudActiveQuest = s.activeQuest || null;
                const cloudTimerEndTime = s.timerEndTime || null;
                const cloudTimerPausedRemaining = s.timerPausedRemaining || null;
                const cloudRunning = s.running || false;

                setActiveQuest(cloudActiveQuest);
                setTimerEndTime(cloudTimerEndTime);
                setTimerPausedRemaining(cloudTimerPausedRemaining);

                let prevDays = s.days || {};
                const tKey = todayKey();
                if (localStr) {
                  try {
                    const localData = JSON.parse(localStr);
                    const localDays = localData.days || {};
                    if (localDays[tKey] && localDays[tKey].quests && localDays[tKey].quests.length > 0 && 
                        (!prevDays[tKey] || !prevDays[tKey].quests || prevDays[tKey].quests.length === 0)) {
                      prevDays = {
                        ...prevDays,
                        [tKey]: localDays[tKey]
                      };
                      console.log("로컬에만 존재하는 오늘의 WOD를 클라우드 데이터 스냅샷에 병합했습니다.");
                    }
                  } catch (err) {
                    console.warn("로컬 WOD 병합 분석 실패", err);
                  }
                }

                if (cloudRunning && cloudTimerEndTime) {
                  const diff = Math.max(0, Math.floor((cloudTimerEndTime - Date.now()) / 1000));
                  if (diff <= 0) {
                    setRemaining(0);
                    setRunning(false);
                    setTimerEndTime(null);
                    setTimerPausedRemaining(0);
                    if (cloudActiveQuest) {
                       setTimeout(() => {
                         showToast("⏱️ 자리를 비우신 동안 수련 시간이 경과한 수련이 있습니다! 수련 완료를 수령해 주세요. 🎉", 4500);
                       }, 2000);
                    }
                  } else {
                    setRemaining(diff);
                    setRunning(true);
                  }
                } else {
                  setRemaining(cloudTimerPausedRemaining || 0);
                  setRunning(cloudRunning);
                }
                const newDays = { ...prevDays };
                Object.keys(prevDays).forEach((k) => {
                  if (k >= todayKey()) return;
                  const entry = prevDays[k];
                  if (!entry || entry.penalized) return;
                  newDays[k] = { ...entry, penalized: true };
                });
                setDays(newDays);

                lastSavedCloudPayloadRef.current = {
                  goals: cloudGoals,
                  weekdayMin: s.weekdayMin || s.dailyMinutes || 90,
                  weekendMin: s.weekendMin || s.dailyMinutes || 120,
                  days: newDays,
                  soundOn: s.soundOn ?? true,
                  notifyEnabled: s.notifyEnabled ?? false,
                  notifyTime: s.notifyTime || "09:00",
                  activeQuest: cloudActiveQuest,
                  timerEndTime: cloudTimerEndTime,
                  timerPausedRemaining: cloudTimerPausedRemaining,
                  running: cloudRunning,
                  theme: s.theme || "light",
                  profileNickname: s.profileNickname || "오늘의 실천가",
                  profileStatus: s.profileStatus || "오늘도 묵묵히 실천하기"
                };
              }
              setIsFetchingCloud(false);
            }, (err) => {
              console.warn("Snapshot error:", err);
              setIsFetchingCloud(false);
            });
          } catch (e) {
            console.warn("오프라인 상태이거나 불러오기를 실패했습니다. 로컬 데이터를 사용합니다.");
            setIsFetchingCloud(false);
          }
        } else {
          unsubSnapshot();
          setIsFetchingCloud(false);
        }
      });
    })();

    return () => {
      unsubAuth();
      unsubSnapshot();
    };
  }, []);  const lastSyncPayloadRef = useRef<string | null>(null);
  const lastSyncUserIdRef = useRef<string | null>(null);
  
  useEffect(() => {
    if (!loaded || isFetchingCloud) return;
    
    const payload = {
      goals,
      weekdayMin: Number(weekdayMin) || 90,
      weekendMin: Number(weekendMin) || 120,
      days,
      soundOn,
      notifyEnabled,
      notifyTime,
      activeQuest,
      timerEndTime,
      timerPausedRemaining,
      running,
      theme,
      profileNickname,
      profileStatus
    };

    if (lastSavedCloudPayloadRef.current && isDeepEqual(lastSavedCloudPayloadRef.current, payload)) {
      return;
    }
        
    let computedStreak = 0;
    for (let i = 0; i < 365; i++) {
      const k = todayKey(-i);
      const dq = days[k]?.quests || [];
      if (dq.some((q) => q.done)) computedStreak++;
      else if (i === 0) continue;
      else break;
    }

    const jsonPayload = JSON.stringify(payload);
    const userChanged = lastSyncUserIdRef.current !== (user ? user.uid : null);
    
    if (!userChanged && lastSyncPayloadRef.current === jsonPayload) {
        return;
    }
    
    storageHelper.set(STORAGE_KEY, jsonPayload);
    lastSyncPayloadRef.current = jsonPayload;
    lastSyncUserIdRef.current = user ? user.uid : null;

    const syncTimeout = setTimeout(async () => {
      if ((window as any)._quotaExceeded) return;

      if (user) {
        try {
          await setDoc(doc(db, "users", user.uid), { ...JSON.parse(jsonPayload), streak: computedStreak, lastLogin: new Date().toISOString() }, { merge: true });
          console.log("Cloud sync successful");
          lastSavedCloudPayloadRef.current = payload;
        } catch (e: any) {
          if (e.code === 'resource-exhausted' || e.message?.includes('Quota')) {
             console.error("Firebase Quota Exceeded. Disabling cloud sync for this session.");
             (window as any)._quotaExceeded = true;
          } else {
             console.warn("클라우드 저장 실패", e);
          }
        }
      }
    }, 3000);

    return () => clearTimeout(syncTimeout);
  }, [goals, weekdayMin, weekendMin, days, soundOn, loaded, user, isFetchingCloud, notifyEnabled, notifyTime,
      activeQuest, timerEndTime, timerPausedRemaining, running, theme,
      profileNickname, profileStatus]);

  // 새로운 날: 목표가 있는데 오늘 WOD가 없으면 AI 코치가 자동 설계 (실패 시 같은 날 백그라운드 재호출 방지)
  useEffect(() => {
    if (!loaded || isFetchingCloud || generating || generatingRef.current) return;
    const activeGoals = goals.filter((g) => g.status !== "completed" && g.status !== "failed");
    const attemptKey = `${user?.uid || "guest"}:${today}`;
    if (activeGoals.length > 0 && !days[today] && autoGenAttemptedKeyRef.current !== attemptKey) {
      autoGenAttemptedKeyRef.current = attemptKey;
      generateWOD(false);
    }
  }, [loaded, isFetchingCloud, goals, days, user]);

  // 오늘 요일 기준 가용 시간 (토/일 = 주말)
  function availToday(): number {
    const dow = new Date().getDay();
    return Number(dow === 0 || dow === 6 ? weekendMin : weekdayMin) || 90;
  }

  // ─────────────────────────────────────────────
  // AI 코치: 목표·기한·최근 수행 기록을 보고 오늘의 WOD 설계
  // ─────────────────────────────────────────────
  async function generateWOD(isRegen: boolean) {
    if (generatingRef.current) return;
    const activeGoals = goals.filter((g) => g.status !== "completed" && g.status !== "failed");
    if (activeGoals.length === 0) return;
    const today = todayKey();
    if (!isRegen && days[today] && days[today].quests && days[today].quests.length > 0) {
      return;
    }
    
    generatingRef.current = true;
    setGenerating(true);

    try {
      const avail = availToday();

      // 기존에 생성되어 있는 모든 수련(WOD) 보존 (재생성 시 기존 수련을 유지하고 추가 생성)
      const existingQuests = isRegen ? (days[today]?.quests || []) : [];
      const existingMinutes = existingQuests.reduce((s, q) => s + q.minutes, 0);
      const actualAvail = Math.max(15, avail - existingMinutes); // 최소 15분은 할당

      // 최근 7일 수행 기록 요약 (목표별로 어떤 퀘스트를 얼마나 했는지)
      const historyLines: string[] = [];
      for (let i = 1; i <= 7; i++) {
        const k = todayKey(-i);
        const dq = days[k]?.quests || [];
        const done = dq.filter((q) => q.done);
        if (done.length > 0) {
          historyLines.push(`${i}일 전: ${done.map((q) => `[${goalNameOf(q.goalId)}] ${q.name}(${q.minutes}분)`).join(", ")}`);
        }
      }

      let done7 = 0, total7 = 0, recent3Min = 0;
      for (let i = 1; i <= 7; i++) {
        const dq = days[todayKey(-i)]?.quests || [];
        done7 += dq.filter((q) => q.done).length;
        total7 += dq.length;
        if (i <= 3) recent3Min += dq.filter((q) => q.done).reduce((s, q) => s + q.minutes, 0);
      }
      const doneRate7 = total7 > 0 ? `${Math.round((done7 / total7) * 100)}% (${done7}/${total7})` : "기록 없음";

      // 연속 수행일수 계산
      let stk = 0;
      for (let i = 1; i <= 365; i++) {
        const dq = days[todayKey(-i)]?.quests || [];
        if (dq.some((q) => q.done)) stk++;
        else break;
      }

      const goalsSummary = activeGoals.map((g) => ({
        id: g.id,
        name: g.name,
        deadline: g.deadline,
        spent: totalMinutesOf(g.id),
        note: g.note,
        stars: g.stars || 1,
        guideRequest: g.guideRequest || "",
        type: g.type || "auto",
      }));

      try {
        const idToken = user ? await user.getIdToken() : "";
        const response = await fetch("/api/coach/generate", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            ...(idToken ? { "Authorization": `Bearer ${idToken}` } : {})
          },
          body: JSON.stringify({
            userId: user?.uid || null,
            todayDate: today,
            isRegen,
            goals: goalsSummary,
            historyLines,
            userState: {
              level: 1,
              title: "실천가",
              xp: 0,
              streak: stk,
              doneRate7,
              recent3Min
            },
            avail: actualAvail,
          }),
        });

        if (!response.ok) {
          let isQuota = response.status === 429;
          let isAlreadyExists = response.status === 409;
          let errMsg = "WOD generation request failed";
          let errDetails = "";
          try {
            const errData = await response.json();
            if (errData?.code === "QUOTA_EXCEEDED") {
              isQuota = true;
            }
            if (errData?.code === "ALREADY_EXISTS") {
              isAlreadyExists = true;
            }
            if (errData?.error) {
              errMsg = errData.error;
            }
            if (errData?.details) {
              errDetails = errData.details;
            }
          } catch (_) {}
          
          const errObj: any = new Error(errMsg);
          if (errDetails) {
            errObj.details = errDetails;
          }
          if (isQuota) {
            errObj.code = "QUOTA_EXCEEDED";
          }
          if (isAlreadyExists) {
            errObj.code = "ALREADY_EXISTS";
          }
          throw errObj;
        }

        const parsed = await response.json();

        const quests: Quest[] = (parsed.quests || []).slice(0, 6).map((q: any) => {
          const goal = goals.find((g) => g.id === q.goal_id) || goals[0];
          const nid = uid();
          return {
            id: nid,
            goalId: goal.id,
            name: String(q.name || "수련"),
            minutes: Math.max(10, Math.min(90, Number(q.minutes) || 30)),
            action: ACTIONS[q.action] ? q.action : actionOf(nid),
            reason: q.reason || "",
            color: goal.color,
            done: false,
          };
        });

        if (quests.length === 0) {
          throw new Error("Empty response");
        }

        setDays((d) => {
          const prevRegen = d[today]?.regenCount || 0;
          return {
            ...d,
            [today]: {
              quests: isRegen ? [...existingQuests, ...quests] : quests,
              coachNote: parsed.coach_note || "",
              bonus: d[today]?.bonus || false,
              freeAdds: d[today]?.freeAdds || 0,
              regenCount: isRegen ? prevRegen + 1 : prevRegen,
            }
          };
        });
        if (isRegen) {
          showToast("가이드가 퀘스트 보드를 다시 짰다 📋");
        }
      } catch (e: any) {
        if (e?.code === "ALREADY_EXISTS") {
          console.log("WOD already exists in Firestore, skipping generation and fallback.");
          return;
        }
        console.warn("AI Generation Error, showing interactive fallback panel:", e);
        const isQuota = e?.code === "QUOTA_EXCEEDED";

        setAiConnectionError({
          type: "wod",
          isRegen,
          existingQuests: isRegen ? existingQuests : [],
        });

        if (isQuota) {
          setQuotaErrorDetail(e?.details || e?.message || "");
          setQuotaExceededModalOpen(true);
        }
      }
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  function goalNameOf(gid: string): string {
    return goals.find((g) => g.id === gid)?.name || "기타";
  }

  function renderTextWithLinks(text: string) {
    if (!text) return null;
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);
    return (
      <>
        {parts.map((part, index) => {
          if (urlRegex.test(part)) {
            return (
              <a
                key={index}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#6FA8DC] hover:underline break-all font-semibold inline-flex items-center gap-0.5"
              >
                {part} 🔗
              </a>
            );
          }
          return part;
        })}
      </>
    );
  }

  // 액션이 지정되지 않은 퀘스트(직접 추가 등)는 id 기반으로 기본 장면 배정
  function actionOf(q: any): string {
    if (q?.action && ACTIONS[q.action]) return q.action;
    const id = typeof q === "string" ? q : q?.id || "aa";
    const acts = ["battle", "mine", "build"];
    return acts[(id.charCodeAt(0) + (id.charCodeAt(1) || 0)) % 3];
  }

  function totalMinutesOf(gid: string): number {
    let min = 0;
    (Object.values(days) as DayEntry[]).forEach((d) => d.quests.forEach((q) => { if (q.goalId === gid && q.done) min += q.minutes; }));
    return min;
  }



  // ── 퀘스트 완료 ──
  function completeQuest(qid: string, dateKey = today) {
    const targetEntry = days[dateKey] || { quests: [], coachNote: "", bonus: false, freeAdds: 0 };
    const questsOfDate = targetEntry.quests || [];
    const q = questsOfDate.find((x) => x.id === qid);
    if (!q || q.done) return;

    const updated = questsOfDate.map((x) => (x.id === qid ? { ...x, done: true } : x));
    const allDone = updated.length > 0 && updated.every((x) => x.done);
    const bonusNow = allDone && !targetEntry?.bonus;

    setDays((d) => {
      const currentDay = d[dateKey] || { quests: [], coachNote: "", bonus: false, freeAdds: 0 };
      return {
        ...d,
        [dateKey]: {
          ...currentDay,
          quests: updated,
          bonus: currentDay.bonus || bonusNow,
          freeAdds: currentDay.freeAdds || 0
        }
      };
    });
    
    if (activeQuest === qid) {
      stopTimer();
    }

    const motives = [
      "오늘도 성장을 향해 한 걸음 더 나아갔습니다! 🌿",
      "멋진 실천입니다! 계획대로 단단히 나아가는 모습이 훌륭합니다.",
      "수고하셨습니다! 집중해서 완수해 내셨군요.",
      "단단한 루틴이 당신의 지속 가능한 성장을 만듭니다."
    ];
    const m = motives[Math.floor(Math.random() * motives.length)];

    if (bonusNow) {
      play("allclear");
      showToast(`🏆 오늘의 모든 계획을 완수하셨습니다! 완벽한 하루네요! 정말 수고하셨습니다. 🔥`, 4000);
    } else {
      play("clear");
      showToast(`✨ 실천 완료: "${q.name}"\n${m}`, 3500);
    }

    // 백그라운드 알림 전송
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification("수련 완료! ⚔️", {
          body: `"${q.name}" 퀘스트를 성공적으로 마쳤습니다!`,
        });
      } catch (e) {
        console.warn(e);
      }
    }
  }

  // ── 할일 수정/추가/삭제 (포인트 소모) ──
  function startEdit(q: Quest) {
    setEditingId(q.id);
    setEditName(q.name);
    setEditMin(q.minutes);
    setEditReason("직접 수정한 할일");
    setEditAction(q.action || "");
  }

  function saveEdit() {
    setDays((d) => ({
      ...d,
      [today]: {
        ...d[today],
        quests: d[today].quests.map((q) =>
          q.id === editingId ? { ...q, name: editName.trim() || q.name, minutes: Math.max(10, Math.min(90, Number(editMin) || q.minutes)), reason: editReason, action: editAction || q.action } : q
        ),
      },
    }));
    setEditingId(null);
    showToast("할일을 변경했습니다.");
  }
  async function suggestEdit(q: Quest) {
    if (generatingRef.current) return;
    const goal = goals.find(g => g.id === q.goalId);
    generatingRef.current = true;
    setGenerating(true);
    try {
      const response = await fetch("/api/coach/suggestEdit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalName: goal?.name || "",
          currentName: editName,
          currentMinutes: editMin
        })
      });

      if (!response.ok) {
        let isQuota = response.status === 429;
        let errDetails = "";
        try {
          const errData = await response.json();
          if (errData?.code === "QUOTA_EXCEEDED") {
            isQuota = true;
          }
          if (errData?.details || errData?.error) {
            errDetails = errData.details || errData.error;
          }
        } catch (_) {}
        const errObj: any = new Error(errDetails || "Failed to suggest training task edit");
        if (errDetails) {
          errObj.details = errDetails;
        }
        if (isQuota) {
          errObj.code = "QUOTA_EXCEEDED";
        }
        throw errObj;
      }

      const data = await response.json();
      if (data.quest) {
        setEditName(data.quest.name);
        setEditMin(data.quest.minutes);
        setEditReason(data.quest.reason || "가이드 추천 할일");
        if (data.quest.action) setEditAction(data.quest.action);
        showToast("가이드의 조언이 반영되었습니다.");
      } else if (data.error) {
        showToast("길드 가이드가 바쁩니다. 잠시 후 다시 시도해주세요. (AI 모델 혼잡)");
      }
    } catch (e: any) {
      console.warn(e);
      if (e?.code === "QUOTA_EXCEEDED") {
        setQuotaErrorDetail(e?.details || e?.message || "");
        setQuotaExceededModalOpen(true);
      } else {
        showToast("조언을 가져오는데 실패했습니다.");
      }
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }


  
  async function addAiQuest() {
    if (generatingRef.current) return;
    const currentGuideAddCount = todayEntry?.guideAddCount || 0;
    if (currentGuideAddCount >= 2) {
      showToast("⚠️ 오늘의 가이드 추천 추가 횟수(하루 최대 2회)를 모두 소모하였습니다.", 3500);
      return;
    }
    const activeGoals = goals.filter((g) => g.status !== "completed" && g.status !== "failed");
    if (activeGoals.length === 0) {
      showToast("먼저 수립된 활성 목표가 있어야 합니다.");
      return;
    }
    
    generatingRef.current = true;
    setGenerating(true);

    try {
      // 통계 요약
      const goalsSummary = activeGoals.map(g => {
        const matchingQuests = Object.values(days).flatMap((d: any) => d.quests || []).filter(q => q.goalId === g.id);
        const spent = matchingQuests.filter(q => q.done).reduce((s, q) => s + q.minutes, 0);
        return { ...g, spent };
      });

      const historyLines = Object.entries(days)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 7)
        .map(([date, d]: [string, any]) => {
          const dqs = d.quests || [];
          if (dqs.length === 0) return null;
          const doneC = dqs.filter(q => q.done).length;
          return `[${date}] ${doneC}/${dqs.length} 완료 | ${dqs.map((q: any) => `${q.name}(${q.done ? 'O' : 'X'})`).join(', ')}`;
        })
        .filter(Boolean);

      const response = await fetch("/api/coach/addQuest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goals: goalsSummary,
          targetGoalId: addGoalId || "",
          historyLines,
          targetMinutes: Number(addMin) || 30,
          userState: {
            level: 1,
            title: "실천가",
            streak: 0
          }
        }),
      });

      if (!response.ok) {
        let isQuota = response.status === 429;
        let errDetails = "";
        try {
          const errData = await response.json();
          if (errData?.code === "QUOTA_EXCEEDED") {
            isQuota = true;
          }
          if (errData?.details || errData?.error) {
            errDetails = errData.details || errData.error;
          }
        } catch (_) {}
        const errObj: any = new Error(errDetails || "Failed to generate training task");
        if (errDetails) {
          errObj.details = errDetails;
        }
        if (isQuota) {
          errObj.code = "QUOTA_EXCEEDED";
        }
        throw errObj;
      }

      const data = await response.json();
      const q = data.quest;
      
      const targetGoal = goals.find(g => g.id === q.goalId) || goals[0];

      setDays((d) => {
        const currentDay = d[today] || { quests: [], coachNote: "", bonus: false, freeAdds: 0, guideAddCount: 0 };
        const prevCount = currentDay.guideAddCount || 0;
        return {
          ...d,
          [today]: {
            ...currentDay,
            guideAddCount: prevCount + 1,
            quests: [...(currentDay.quests || []), {
              id: uid(), goalId: targetGoal.id, name: q.name || "알 수 없는 임무", minutes: q.minutes || 30,
              reason: q.reason || "길드의 추천 임무입니다.", color: targetGoal.color || C.sub, done: false,
              action: q.action || "study"
            }],
          },
        };
      });
      
      setAddName("");
      setShowAdd(false);
      showToast(`가이드 추천 할일이 추가되었습니다!\n"${q.name}"`);
    } catch (err: any) {
      console.warn(err);
      if (err?.code === "QUOTA_EXCEEDED") {
        setQuotaErrorDetail(err?.details || err?.message || "");
        setQuotaExceededModalOpen(true);
      }
      setAiConnectionError({
        type: "todo",
        existingQuests: todayQuests || [],
      });
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  function addQuest() {
    const name = addName.trim();
    if (!addGoalId) {
      showToast("어떤 목표와 관련된 할일인지 선택해주세요!");
      return;
    }
    if (!name) {
      showToast("수행할 구체적인 행동(이름)을 입력해주세요!");
      return;
    }

    const goal = goals.find((g) => g.id === addGoalId);
    setDays((d) => {
      const currentDay = d[today] || { quests: [], coachNote: "", bonus: false, freeAdds: 0 };
      return {
        ...d,
        [today]: {
          ...currentDay,
          quests: [...(currentDay.quests || []), {
            id: uid(), goalId: addGoalId, name, minutes: Math.max(10, Math.min(90, Number(addMin) || 30)),
            reason: "직접 추가한 할일", color: goal?.color || C.sub, done: false,
            action: "build"
          }],
        },
      };
    });
    setAddName(""); setAddMin(30); setShowAdd(false);
    showToast("할일을 추가했습니다.");
  }

  function deleteQuest(qid: string) {
    if (activeQuest === qid) stopTimer();
    setDays((d) => ({ ...d, [today]: { ...d[today], quests: d[today].quests.filter((q) => q.id !== qid) } }));
    showToast("할일을 삭제했습니다.");
  }

  function regenWOD() {
    const currentRegenCount = todayEntry?.regenCount || 0;
    if (currentRegenCount >= 2) {
      showToast("⚠️ 오늘의 WOD 추가 설계 횟수(하루 최대 2회)를 모두 소모하였습니다.", 3500);
      return;
    }
    stopTimer();
    generateWOD(true);
  }

  // AI 연결 실패 시 수동 복구 핸들러
  function handleLocalFallbackImport(type: "wod" | "todo", isRegen?: boolean, existingQuests: Quest[] = []) {
    const activeGoals = goals.filter((g) => g.status !== "completed" && g.status !== "failed");
    if (activeGoals.length === 0) {
      showToast("수립된 활성 목표가 없습니다. 먼저 목표를 등록해주세요!");
      setAiConnectionError(null);
      return;
    }

    // 1. 목표 기한 임박 순으로 정렬
    const sorted = [...activeGoals].sort((a, b) => (dday(a.deadline) ?? 9999) - (dday(b.deadline) ?? 9999));
    
    // 2. 가용한 일일 시간 분배
    const avail = availToday();
    const existingMinutes = existingQuests.reduce((s, q) => s + q.minutes, 0);
    const actualAvail = Math.max(15, avail - existingMinutes);
    const per = Math.max(20, Math.floor(actualAvail / Math.max(1, sorted.length)));

    // 3. 로컬 퀘스트 목록 생성
    const quests: Quest[] = sorted.slice(0, 4).map((g) => ({
      id: uid(),
      goalId: g.id,
      name: `「${g.name}」 핵심 마일스톤 실천`,
      minutes: per,
      action: "build",
      reason: "AI 코치 연결이 일시적으로 원활하지 않아 사전에 지정하신 핵심 계획을 바탕으로 설계된 기본 실천 과제입니다.",
      color: g.color,
      done: false,
    }));

    setDays((d) => {
      const currentDay = d[today] || { quests: [], coachNote: "", bonus: false, freeAdds: 0, regenCount: 0 };
      const prevRegen = currentDay.regenCount || 0;
      return {
        ...d,
        [today]: {
          ...currentDay,
          quests: isRegen ? [...existingQuests, ...quests] : quests,
          coachNote: "현재 AI 가이드와의 연결이 지연되고 있어 등록하신 장기 목표 기반으로 실천 과제를 배정했습니다.",
          regenCount: isRegen ? prevRegen + 1 : prevRegen,
        },
      };
    });

    setAiConnectionError(null);
    showToast("📋 내 장기 목표에서 기본 실천 과제를 가져왔습니다!");
  }

  function handleManualEntryClick() {
    setAiConnectionError(null);
    setShowAdd(true);
    showToast("✍️ 추가할 수련 과제를 직접 입력해 주세요.");
  }

  function handleSaveProfile() {
    const nick = tempNickname.trim();
    const stat = tempStatus.trim();
    if (!nick) {
      showToast("닉네임을 입력해주세요!");
      return;
    }
    setProfileNickname(nick);
    setProfileStatus(stat || "오늘도 묵묵히 실천하기");
    setIsEditingProfile(false);
    showToast("프로필이 저장되었습니다.");
  }

  // ── 타이머 ──
  function handleTransitionWithSave() {
    if (!activeQuest || !pendingStartQuest) return;
    const activeQ = todayQuests.find((x) => x.id === activeQuest);
    if (activeQ) {
      const remainingMinutes = Math.max(1, Math.ceil(remaining / 60));
      setDays((prev) => {
        const currentToday = todayKey();
        const entry = prev[currentToday];
        if (!entry) return prev;
        const updatedQuests = entry.quests.map((x) => {
          if (x.id === activeQuest) {
            return { ...x, minutes: remainingMinutes };
          }
          return x;
        });
        return {
          ...prev,
          [currentToday]: {
            ...entry,
            quests: updatedQuests,
          },
        };
      });
      showToast(`[${activeQ.name}]의 남은 시간이 ${remainingMinutes}분으로 저장되었습니다! 💾`);
    }
    const nextQuest = pendingStartQuest;
    setPendingStartQuest(null);
    setShowQuestTransitionModal(false);
    startTimer(nextQuest);
  }

  function handleTransitionWithoutSave() {
    if (!pendingStartQuest) return;
    const nextQuest = pendingStartQuest;
    setPendingStartQuest(null);
    setShowQuestTransitionModal(false);
    startTimer(nextQuest);
  }

  function startTimer(q: Quest) {
    stopTimer();
    setActiveQuest(q.id);
    const endTime = Date.now() + q.minutes * 60 * 1000;
    setTimerEndTime(endTime);
    setTimerPausedRemaining(null);
    setRemaining(q.minutes * 60);
    setRunning(true);
    play("start");
    
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(console.warn);
    }
  }

  function toggleTimer() {
    if (!activeQuest) return;
    const nextRunning = !running;
    if (nextRunning) {
      // Resuming
      play("resume");
      const newEndTime = Date.now() + remaining * 1000;
      setTimerEndTime(newEndTime);
      setTimerPausedRemaining(null);
      setRunning(true);
    } else {
      // Pausing
      play("pause");
      setTimerPausedRemaining(remaining);
      setTimerEndTime(null);
      setRunning(false);
    }
  }

  function stopTimer() {
    setActiveQuest(null);
    setTimerEndTime(null);
    setTimerPausedRemaining(null);
    setRunning(false);
    if (tickRef.current) {
      clearInterval(tickRef.current);
    }
  }

  useEffect(() => {
    if (!running || !activeQuest) return;
    const q = todayQuests.find((x) => x.id === activeQuest);
    const workSound = ACTIONS[actionOf(q || activeQuest)]?.sound || "hit";
    tickRef.current = setInterval(() => {
      if (timerEndTime) {
        const diff = Math.max(0, Math.floor((timerEndTime - Date.now()) / 1000));
        setRemaining(diff);
        
        if (diff <= 0) {
          clearInterval(tickRef.current);
          setRunning(false);
          setTimerEndTime(null);
          setTimerPausedRemaining(0);
          play("clear");
          showToast("⏱️ 수련 시간이 완료되었습니다! 전광판에서 완료 보상을 수령해 주세요! 🎉", 4500);
          return;
        }

        if (timerSoundOnRef.current) {
          if (diff <= 10) {
            play("tick");
          } else {
            play(workSound);
          }
        }
      } else {
        setRemaining((r) => {
          if (r <= 1) {
            clearInterval(tickRef.current);
            setRunning(false);
            setTimerEndTime(null);
            setTimerPausedRemaining(0);
            play("clear");
            showToast("⏱️ 수련 시간이 완료되었습니다! 전광판에서 완료 보상을 수령해 주세요! 🎉", 4500);
            return 0;
          }
          if (timerSoundOnRef.current) {
            if (r - 1 <= 10) {
              play("tick");
            } else {
              play(workSound);
            }
          }
          return r - 1;
        });
      }
    }, 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [running, activeQuest, timerEndTime]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 목표 관리 ──
  function addGoal() {
    const name = goalName.trim();
    if (!name) return;
    const g: Goal = {
      id: uid(),
      name,
      deadline: goalDeadline || null,
      note: goalNote.trim(),
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
      stars: goalStars,
      guideRequest: goalGuideRequest.trim(),
      type: goalType
    };
    setGoals((gs) => [...gs, g]);
    setGoalName(""); setGoalDeadline(""); setGoalNote(""); setGoalStars(0); setGoalGuideRequest(""); setGoalType("auto");
    play("add");
    showToast(`🎯 [${g.name}] 목표가 성공적으로 추가되었습니다!`);
  }

  function saveEditGoal(gid: string) {
    const name = editGoalName.trim();
    if (!name) return;
    setGoals(gs => gs.map(g => g.id === gid ? { ...g, name, deadline: editGoalDeadline || null, note: editGoalNote.trim(), stars: editGoalStars, guideRequest: editGoalGuideRequest.trim(), type: editGoalType } : g));
    setEditingGoalId(null);
    showToast(`⚙️ [${name}] 목표가 수정되었습니다.`);
  }

  function removeGoal(gid: string) {
    const targetGoal = goals.find((g) => g.id === gid);
    setGoals((gs) => gs.filter((g) => g.id !== gid));
    setDays((d) => {
      if (!d[today]) return d;
      return { ...d, [today]: { ...d[today], quests: d[today].quests.filter((q) => q.goalId !== gid || q.done) } };
    });
    play("penalty");
    if (targetGoal) {
      showToast(`❌ [${targetGoal.name}] 목표가 삭제되었습니다.`);
    } else {
      showToast("❌ 목표가 삭제되었습니다.");
    }
  }

  function completeGoal(gid: string, success: boolean) {
    const targetGoal = goals.find((g) => g.id === gid);
    if (!targetGoal) return;
    
    const finalStatus = success ? "completed" : "failed";
    setGoals((gs) => gs.map((g) => g.id === gid ? { ...g, status: finalStatus } : g));
    
    if (success) {
      play("levelup");
      showToast(`🏆 목표 달성 완료! [${targetGoal.name}] 목표를 성공적으로 완수했습니다. 축하합니다! 🎉`, 5000);
    } else {
      play("penalty");
      showToast(`📁 [${targetGoal.name}] 목표가 종결되었습니다. 아카이브에 기록됩니다.`, 5000);
    }
  }

  function reactivateGoal(gid: string) {
    const targetGoal = goals.find((g) => g.id === gid);
    if (!targetGoal) return;
    setGoals((gs) => gs.map((g) => g.id === gid ? { ...g, status: "active" } : g));
    play("add");
    showToast(`📜 [${targetGoal.name}] 목표를 다시 활성화했습니다. 원정을 이어나가십시오!`);
  }

  const resetAllData = async () => {
    setIsFetchingCloud(true);
    try {
      if (user) {
        await deleteDoc(doc(db, "users", user.uid));
      }
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
      if (typeof window !== "undefined" && (window as any).storage?.set) {
        try {
          await (window as any).storage.set(STORAGE_KEY, "");
        } catch (e) {
          console.warn("Platform storage set error:", e);
        }
      }
      
      setGoals([]);
      setWeekdayMin(90);
      setWeekendMin(120);
      setDays({});
      setNotifyEnabled(false);
      setNotifyTime("09:00");
      setActiveQuest(null);
      setTimerEndTime(null);
      setTimerPausedRemaining(null);
      setRunning(false);
      
      lastSyncPayloadRef.current = null;
      lastSavedCloudPayloadRef.current = null;
      
      showToast("모든 데이터가 성공적으로 삭제되었으며, 처음부터 다시 시작합니다! ⚡", 3500);
      setTimeout(() => {
        if (typeof window !== "undefined") {
          window.location.reload();
        }
      }, 1500);
    } catch (error) {
      console.error("데이터 삭제 중 오류 발생:", error);
      showToast("데이터 삭제 중 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setIsFetchingCloud(false);
    }
  };

  // ── 파생 데이터 ──
  const doneCount = todayQuests.filter((q) => q.done).length;
  const totalCount = todayQuests.length;
  const allClear = totalCount > 0 && doneCount === totalCount;

  // 누적 전적 데이터 집계
  const dayEntries = Object.values(days) as DayEntry[];

  const allTimeWodCompletes = dayEntries.filter(
    (entry) => entry.quests && entry.quests.length > 0 && entry.quests.every((q) => q.done)
  ).length;

  const allTimeCompletedQuests = dayEntries.reduce(
    (sum, entry) => sum + (entry.quests ? entry.quests.filter((q) => q.done).length : 0),
    0
  );

  const allTimeTotalQuests = dayEntries.reduce(
    (sum, entry) => sum + (entry.quests ? entry.quests.length : 0),
    0
  );

  const allTimeSuccessRate = allTimeTotalQuests > 0 
    ? Math.round((allTimeCompletedQuests / allTimeTotalQuests) * 100) 
    : 0;



  // ── 한 줄 소개 생성 및 공유 모달 ──
  const openShareModal = async () => {
    setShareModal(true);
    setIsShareLoading(true);
    setShareQuote("");
    
    try {
      const dateStr = todayKey();
      const cachedQuoteKey = `daily_quote_${dateStr}`;
      const cachedQuote = await storageHelper.get(cachedQuoteKey);
      if (cachedQuote) {
        setShareQuote(cachedQuote);
        setIsShareLoading(false);
        return;
      }

      // Calculate current streak for the client-side generator
      let currentStreak = 0;
      for (let i = 0; i < 365; i++) {
        const k = todayKey(-i);
        const dq = days[k]?.quests || [];
        if (dq.some((q) => q.done)) currentStreak++;
        else if (i === 0) continue;
        else break;
      }

      const quote = getPoeticQuote(goals, currentStreak);
      setShareQuote(quote);
      await storageHelper.set(cachedQuoteKey, quote);
    } catch (e) {
      setShareQuote(`오늘의 추천 한 줄을 불러오는 중 오류가 발생했습니다.`);
    } finally {
      setIsShareLoading(false);
    }
  };

  const handleShareImage = async () => {
    if (!shareRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(shareRef.current, { cacheBust: true, backgroundColor: "#0C0F16" });
      const link = document.createElement("a");
      link.download = `hero_profile_${new Date().getTime()}.png`;
      link.href = dataUrl;
      link.click();
      showToast("이미지가 성공적으로 저장되었습니다!");
    } catch (err) {
      console.warn(err);
      showToast("이미지 저장에 실패했습니다.");
    }
  };

  const handleNativeShare = async () => {
    if (!shareRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(shareRef.current, { cacheBust: true, backgroundColor: "#0C0F16" });
      
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `hero_profile_${new Date().getTime()}.png`, { type: blob.type });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `오늘의 실천 기록`,
          text: `"${shareQuote}"`,
        });
        showToast("공유 성공!");
      } else {
        handleShareImage();
      }
    } catch (err) {
      console.warn(err);
      if (err instanceof Error && err.name !== "AbortError") {
        showToast("공유 중 오류가 발생했습니다.");
      }
    }
  };


  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const k = todayKey(-i);
    const dq = days[k]?.quests || [];
    if (dq.some((q) => q.done)) streak++;
    else if (i === 0) continue;
    else break;
  }

  const week = [];
  for (let i = 6; i >= 0; i--) {
    const k = todayKey(-i);
    const dq = days[k]?.quests || [];
    week.push({
      key: k, label: k.slice(5).replace("-", "/"),
      done: dq.filter((q) => q.done).length, total: dq.length,
      minutes: dq.filter((q) => q.done).reduce((s, q) => s + q.minutes, 0),
    });
  }
  const goalTotals = goals.map((g) => ({ ...g, min: totalMinutesOf(g.id) }));
  const activeQ = todayQuests.find((q) => q.id === activeQuest);

  if (!loaded) {
    return (
      <div style={{ background: C.bg, color: C.sub }} className="min-h-screen flex items-center justify-center">
        불러오는 중…
      </div>
    );
  }


  const renderTodayWOD = () => (
              <div className="flex flex-col gap-6 w-full">
                {/* AI 연결 실패 대화식 제안 카드 */}
                {aiConnectionError && (
                  <div className="rounded-2xl p-5 bg-[#151926]/90 border border-[#E8B44C]/30 shadow-xl relative transition-all">
                    <button 
                      onClick={() => setAiConnectionError(null)}
                      className="absolute top-3 right-3 text-[#8B93A7] hover:text-[#EDEAE0] p-1 rounded-md hover:bg-[#20283E]/60 text-xs transition-colors"
                      title="닫기"
                    >
                      ✕ 닫기
                    </button>
                    <div className="flex gap-4 items-start">
                      <div className="text-3xl shrink-0 mt-0.5">🦉</div>
                      <div className="flex-1">
                        <h4 className="text-sm font-black text-[#E8B44C] mb-1.5 leading-snug">
                          현재 AI 코치 가이드와 통신이 원활하지 않습니다.
                        </h4>
                        <p className="text-xs text-[#8B93A7] leading-relaxed mb-4">
                          잠시 후 다시 시도하거나, 등록하신 목표를 토대로 기본 수련 계획을 세우거나 직접 추가하시겠습니까?
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            onClick={() => handleLocalFallbackImport(aiConnectionError.type, aiConnectionError.isRegen, aiConnectionError.existingQuests)}
                            className="flex-1 py-2.5 px-3.5 rounded-xl text-xs font-bold bg-[#E8B44C] text-[#1A1408] hover:opacity-95 transition-all flex items-center justify-center gap-1.5 shadow-md"
                          >
                            📋 내 장기 목표에서 직접 가져오기
                          </button>
                          <button
                            onClick={handleManualEntryClick}
                            className="flex-1 py-2.5 px-3.5 rounded-xl text-xs font-bold bg-[#20283E] text-[#EDEAE0] border border-[#2E3650] hover:bg-[#2B3754] transition-all flex items-center justify-center gap-1.5 shadow-sm"
                          >
                            ✍️ 내가 직접 수련 할일 등록하기
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* WOD 설계 중 로딩 */}
                {generating && (
                  <div className="rounded-2xl p-8 text-center bg-[var(--card)] border border-[var(--line)]">
                    <div className="inline-block rounded-full mb-3" style={{ width: 32, height: 32, border: `3px solid var(--line)`, borderTopColor: C.gold, animation: "spin 0.9s linear infinite" }} />
                    <div className="disp text-lg text-[var(--primary)]">가이드가 오늘의 WOD를 설계하는 중…</div>
                    <div className="text-xs mt-1 text-[var(--sub-color)]">목표 기한과 최근 수행 기록을 분석하고 있다</div>
                  </div>
                )}

                {/* 가이드 한마디 */}
                {!generating && todayEntry?.coachNote && (
                  <div className="p-4 rounded-2xl border-l-4 border-l-[var(--primary)] bg-gradient-to-br from-[var(--card)] to-[var(--bg-color)] flex gap-4 items-center shadow-lg">
                    <div className="text-3xl shrink-0">🧑🏫</div>
                    <div className="text-sm italic text-[var(--text-color)] opacity-90">
                      "{renderTextWithLinks(todayEntry.coachNote)}"
                    </div>
                  </div>
                )}

                {allClear && !generating && (
                  <div className="rounded-2xl p-4 text-center disp text-lg bg-[var(--primary-dim)] border border-[var(--primary)] text-[var(--primary)]">
                    오늘의 WOD 올 클리어! 하루를 완벽하게 정복했다 ⚡
                  </div>
                )}

                {/* 실천 과제 목록 Checklist */}
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
                    <h3 className="text-lg font-bold text-[var(--primary)] tracking-tight">오늘의 WOD (Work of the Day)</h3>
                    <div className="flex items-center gap-3">
                      {totalCount > 1 && (
                        <>
                          {shuffleSeed !== 0 && (
                            <button onClick={() => setShuffleSeed(0)} className="text-xs px-3 py-1 rounded-lg bg-[var(--card)] text-[var(--sub-color)] font-bold border border-[var(--line)] hover:bg-[var(--line)] transition-all shadow-sm" title="기본 우선순위 정렬로 되돌립니다">
                              ⬆️ 우선순위 정렬
                            </button>
                          )}
                          <button onClick={() => setShuffleSeed(Date.now())} className="text-xs px-3 py-1 rounded-lg bg-[var(--line)] text-[var(--primary)] font-bold border border-[var(--line)] hover:bg-[var(--card-soft)] hover:border-[var(--primary)] transition-all shadow-sm" title="실천 과제들의 순서를 무작위로 섞습니다">
                            🎲 순서 섞기
                          </button>
                        </>
                      )}
                      <span className="mono text-xs text-[var(--sub-color)]">완료 {doneCount}/{totalCount}</span>
                    </div>
                  </div>

                  {!generating && totalCount === 0 ? (
                    <div className="w-full border border-[var(--line)] rounded-3xl bg-gradient-to-b from-[var(--card)] to-[var(--bg-color)] p-8 flex flex-col items-center justify-center text-center py-12">
                      <div className="text-5xl mb-4 animate-bounce">📋</div>
                      <h3 className="text-xl font-bold text-[var(--primary)] mb-2">대기 중인 실천 과제가 없습니다</h3>
                      <p className="text-sm text-[var(--sub-color)] max-w-sm mb-6">
                        큰 목표를 등록하면 가이드가 매일 실천할 과제들을 체계적으로 설계해줍니다. 먼저 목표를 등록해보세요.
                      </p>
                      <button onClick={() => setTab("goals")} className="px-5 py-2 rounded-xl text-sm font-bold bg-[var(--primary)] text-[var(--card)]">
                        목표 등록하기
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {(() => {
                        const pendingQuests = todayQuests.filter(q => !q.done);
                    const completedQuests = todayQuests.filter(q => q.done);

                    const sortQuests = (list: Quest[]) => {
                      return [...list].sort((a, b) => {
                        // 진행 중인 할일이 있다면 최상단으로 우선 배치
                        if (activeQuest !== null) {
                          if (a.id === activeQuest) return -1;
                          if (b.id === activeQuest) return 1;
                        }

                        if (shuffleSeed === 0) {
                          const gA = goals.find(g => g.id === a.goalId);
                          const gB = goals.find(g => g.id === b.goalId);
                          const starsDiff = (gB?.stars || 0) - (gA?.stars || 0);
                          if (starsDiff !== 0) return starsDiff;
                          return 0;
                        }
                        
                        // 완전 랜덤 셔플
                        const hashA = ((a.id.charCodeAt(0) + a.id.charCodeAt(1)) * shuffleSeed) % 100;
                        const hashB = ((b.id.charCodeAt(0) + b.id.charCodeAt(1)) * shuffleSeed) % 100;
                        return hashA - hashB;
                      });
                    };

                    const pendingSorted = sortQuests(pendingQuests);
                    const completedSorted = sortQuests(completedQuests);

                    const renderQuestCard = (q: Quest) => {
                      const isDone = q.done;
                      const isActive = activeQuest === q.id;
                      return (
                        <div key={q.id} className={`rounded-2xl p-4 transition-all relative ${isActive ? "animate-pulse" : ""}`}
                          style={{
                            background: C.card,
                            border: isActive ? `2px solid ${C.gold}` : isDone ? `2px solid ${C.green}` : `1px solid ${C.line}`,
                            boxShadow: isActive ? "0 4px 20px rgba(49, 130, 246, 0.2)" : "none",
                            opacity: isDone ? 0.6 : 1
                          }}>
                          {isActive ? (
                            /* Active Timer/Scene view directly in the card */
                            <div className="w-full flex flex-col items-center relative p-1">
                              <div className="absolute top-0 right-0 text-xs text-[#7BC98F] font-bold animate-pulse flex items-center gap-1">
                                <span className={`w-1.5 h-1.5 rounded-full ${remaining <= 0 ? "bg-[#7BC98F]" : running ? "bg-[#7BC98F]" : "bg-[#E07A6B]"}`}></span>
                                {remaining <= 0 ? "할일 완료 🎉" : running ? "수행 중" : "일시정지"}
                              </div>
                              <div className="text-xs text-[#8B93A7] font-bold uppercase tracking-widest self-start mb-4">
                                {remaining <= 0 ? "🔔 완료된 할일이 있습니다" : "진행 중인 오늘의 할일"}
                              </div>

                              {(() => {
                                const total = q.minutes * 60;
                                const prog = total > 0 ? Math.min(1, 1 - remaining / total) : 0;
                                const label = "집중 실천";
                                return (
                                  <div className="w-full flex flex-col items-center">
                                    {/* Focus Ring Graphic */}
                                    <div className="flex flex-col items-center justify-center mb-6 mt-4 relative">
                                      <div className={`w-20 h-20 rounded-full border-4 flex items-center justify-center relative transition-all duration-1000 ${
                                        running 
                                          ? "border-[var(--primary)] shadow-[0_0_20px_rgba(49,130,246,0.25)] bg-[var(--primary-dim)]/20 animate-pulse" 
                                          : "border-[var(--line)] bg-[var(--card-soft)]"
                                      }`}>
                                        <span className="text-3xl select-none animate-bounce" style={{ animationDuration: "3s" }}>
                                          {remaining <= 0 ? "🎉" : running ? "⚡" : "⏸️"}
                                        </span>
                                        {running && (
                                          <div className="absolute inset-0 rounded-full border border-[var(--primary)] opacity-40 animate-ping" style={{ animationDuration: "2s" }} />
                                        )}
                                      </div>
                                      <div className="text-[10px] text-[var(--primary)] font-bold tracking-widest uppercase mt-2.5">
                                        {remaining <= 0 ? "COMPLETED" : running ? "DEEP FOCUS ACTIVE" : "PAUSED"}
                                      </div>
                                    </div>

                                    <div className="w-full max-w-md flex flex-col items-center">
                                      <div className="text-center mb-3">
                                        <h2 className="text-lg md:text-xl font-bold mb-1 tracking-tight text-[#EDEAE0]">{q.name}</h2>
                                        <p className="text-xs text-[#8B93A7]">
                                          {label} · {goalNameOf(q.goalId)} · {
                                            remaining <= 0 ? (
                                              <span className="text-[#7BC98F] font-bold">🎉 과제 완료! 오늘의 실천을 달성하셨습니다!</span>
                                            ) : (
                                              `실천 진행도 ${Math.round(prog * 100)}%`
                                            )
                                          }
                                        </p>
                                      </div>

                                      {/* Huge Timer */}
                                      <div className={`text-center mono text-4xl md:text-5xl font-bold text-[#E8B44C] mb-4 ${remaining <= 0 ? "animate-bounce" : ""}`}>
                                        {fmt(remaining)}
                                      </div>

                                      {/* Progress Bar */}
                                      <div className="h-2 w-full bg-[var(--bg-color)] border border-[var(--line)] rounded-full mb-6 relative overflow-hidden">
                                        <div className="h-full rounded-full transition-all duration-1000"
                                          style={{
                                            width: `${Math.round(prog * 100)}%`,
                                            background: "linear-gradient(90deg, var(--primary-dim), var(--primary))",
                                            boxShadow: "0 0 10px rgba(49, 130, 246, 0.4)"
                                          }} />
                                      </div>

                                      {/* Controls */}
                                      {remaining <= 0 ? (
                                        <div className="flex gap-2 w-full flex-wrap sm:flex-nowrap">
                                          <button onClick={() => startTimer(q)}
                                            className="flex-1 py-2.5 px-3 bg-[var(--card-soft)] border border-[var(--line)] rounded-xl font-bold text-[var(--primary)] hover:bg-[var(--primary-dim)] transition-all text-xs flex items-center justify-center gap-1">
                                            <span>🔄</span> 다시시작
                                          </button>
                                          <button onClick={() => setTimerSoundOn(!timerSoundOn)}
                                            className="flex-1 py-2.5 px-3 bg-[var(--card-soft)] border border-[var(--line)] rounded-xl font-bold text-[var(--sub-color)] hover:text-[var(--text-color)] transition-all text-xs">
                                            {timerSoundOn ? "작업음 끄기" : "작업음 켜기"}
                                          </button>
                                          <button onClick={() => completeQuest(q.id)}
                                            className="flex-1 py-2.5 px-3 bg-[var(--green)] text-white rounded-xl font-bold hover:brightness-105 transition-all text-xs animate-pulse">
                                            완료
                                          </button>
                                          <button onClick={stopTimer}
                                            className="px-3.5 py-2.5 border border-[var(--red)]/30 bg-transparent text-[var(--red)] hover:bg-[var(--red)]/5 rounded-xl transition-all text-xs">
                                            중단
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex gap-2 w-full flex-wrap sm:flex-nowrap">
                                          <button onClick={toggleTimer}
                                            className="flex-1 py-2.5 px-3 bg-[var(--card-soft)] border border-[var(--line)] rounded-xl font-bold text-[var(--red)] hover:bg-[var(--red)]/5 transition-all text-xs">
                                            {running ? "일시정지" : "재개"}
                                          </button>
                                          <button onClick={() => setTimerSoundOn(!timerSoundOn)}
                                            className="flex-1 py-2.5 px-3 bg-[var(--card-soft)] border border-[var(--line)] rounded-xl font-bold text-[var(--primary)] hover:bg-[var(--primary-dim)] transition-all text-xs">
                                            {timerSoundOn ? "작업음 끄기" : "작업음 켜기"}
                                          </button>
                                          <button onClick={() => completeQuest(q.id)}
                                            className="flex-1 py-2.5 px-3 bg-[var(--green)] text-white rounded-xl font-bold hover:brightness-105 transition-all text-xs">
                                            즉시 완료
                                          </button>
                                          <button onClick={stopTimer}
                                            className="px-3.5 py-2.5 border border-[var(--line)] bg-transparent text-[var(--sub-color)] hover:text-[var(--text-color)] rounded-xl transition-all text-xs">
                                            중단
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            /* Normal View */
                            <div>
                              {isDone && <div className="absolute top-2 right-4 text-[var(--green)] font-bold text-xs">DONE</div>}
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-[var(--card-soft)] border border-[var(--line)] flex items-center justify-center text-xl shrink-0">
                                  {ACTIONS[actionOf(q)]?.icon || "⚔️"}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-bold break-words whitespace-normal text-[var(--text-color)]" style={{ textDecoration: isDone ? "line-through" : "none", wordBreak: 'keep-all' }}>
                                    {renderTextWithLinks(q.name)}
                                  </div>
                                  <div className="text-[10px] text-[var(--sub-color)] mono mt-1">
                                    {ACTIONS[actionOf(q)]?.label || "실천"} · {goalNameOf(q.goalId)} · {q.minutes} MIN
                                  </div>
                                </div>
                                {!isDone && (
                                  <div className="flex gap-2 shrink-0">
                                    <button onClick={() => {
                                      if (activeQuest !== null && activeQuest !== q.id) {
                                        setPendingStartQuest(q);
                                        setShowQuestTransitionModal(true);
                                        play("click");
                                        return;
                                      }
                                      startTimer(q);
                                    }}
                                      className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all border"
                                      style={{
                                        background: isActive ? "var(--primary)" : "var(--primary-dim)",
                                        color: isActive ? "#FFFFFF" : "var(--primary)",
                                        borderColor: isActive ? "var(--primary)" : "transparent"
                                      }}>
                                      {isActive ? "수련 중" : "▶ 시작"}
                                    </button>
                                    <button onClick={() => completeQuest(q.id)}
                                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[var(--green)] text-white hover:brightness-105 transition-all">
                                      완료
                                    </button>
                                  </div>
                                )}
                              </div>
                              {q.reason && <div className="text-xs mt-3 pt-3 border-t border-[var(--line)] text-[var(--sub-color)] italic whitespace-pre-wrap">왜?: {renderTextWithLinks(q.reason)}</div>}
                              {!isDone && (
                                <div className="flex flex-wrap items-center gap-2 mt-2 pl-4 sm:pl-14">
                                  {deletingQuestId === q.id ? (
                                    <div className="flex items-center gap-2 bg-[var(--red)]/10 border border-[var(--red)]/20 px-2.5 py-1.5 rounded-xl text-xs">
                                      <span className="text-[var(--red)] font-bold">정말 삭제하시겠습니까?</span>
                                      <button 
                                        onClick={() => {
                                          deleteQuest(q.id);
                                          setDeletingQuestId(null);
                                        }} 
                                        className="text-[10px] px-2.5 py-0.5 rounded-lg bg-[var(--red)] text-white font-bold hover:opacity-90 cursor-pointer"
                                      >
                                        예, 삭제
                                      </button>
                                      <button 
                                        onClick={() => setDeletingQuestId(null)} 
                                        className="text-[10px] px-2.5 py-0.5 rounded-lg bg-[var(--card-soft)] border border-[var(--line)] text-[var(--text-color)] font-bold hover:brightness-95 cursor-pointer"
                                      >
                                        취소
                                      </button>
                                    </div>
                                  ) : (
                                    <button 
                                      onClick={() => {
                                        setDeletingQuestId(q.id);
                                        play("click");
                                      }} 
                                      className="text-xs text-[var(--red)] hover:underline bg-none border-none p-0 font-bold transition-all cursor-pointer"
                                    >
                                      삭제
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    };

                    return (
                      <div className="flex flex-col gap-3">
                        {/* 수행하지 못한 할일 상단 배치 */}
                        {pendingSorted.length > 0 ? (
                          pendingSorted.map(renderQuestCard)
                        ) : (
                          completedSorted.length === 0 && (
                            <div className="text-sm text-[#8B93A7] italic p-4 text-center">오늘 등록된 할일이 없습니다.</div>
                          )
                        )}

                        {/* 완수한 퀘스트는 아래에 그룹핑 & 접고 펼치기 */}
                        {completedSorted.length > 0 && (
                          <div className="mt-4 border-t border-[#2E3650]/50 pt-4">
                            <button
                              onClick={() => {
                                setShowCompletedQuests(!showCompletedQuests);
                                play("click");
                              }}
                              className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-[#1C2130]/40 border border-[#2E3650]/50 text-[#EDEAE0] hover:bg-[#1C2130]/60 hover:border-[#7BC98F]/30 transition-all cursor-pointer text-xs font-bold"
                            >
                              <div className="flex items-center gap-2">
                                <span>✅ 오늘의 완수 계획</span>
                                <span className="mono bg-[#7BC98F]/10 text-[#7BC98F] px-2 py-0.5 rounded-full text-[10px]">
                                  {completedSorted.length}개 완료
                                </span>
                              </div>
                              <span className="text-[#8B93A7] transition-transform duration-300 shrink-0" style={{ transform: showCompletedQuests ? "rotate(180deg)" : "rotate(0deg)" }}>
                                ▼
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                      {/* 할일 추가 & WOD 추가 설계 */}
                      {showAdd ? (
                        <div ref={addAreaRef} 
                          onMouseDown={(e) => e.stopPropagation()}
                          onTouchStart={(e) => e.stopPropagation()}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="rounded-2xl p-4 border border-dashed border-[var(--primary)] bg-[var(--card-soft)] mt-4 relative"
                        >
                          {generating && (
                            <div className="absolute inset-0 bg-[#0C0F16]/80 flex items-center justify-center rounded-2xl z-10">
                              <div className="text-[#E8B44C] text-sm font-bold flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full border-2 border-[#E8B44C] border-t-transparent animate-spin"></div>
                                AI 코치가 분석 중...
                              </div>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mb-2 w-full">
                            <select value={addGoalId} onChange={(e) => setAddGoalId(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-sm bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650] overflow-hidden text-ellipsis whitespace-nowrap">
                              <option value="">어떤 목표의 실천 과제를 추가할까요? (목표 선택)</option>
                              {goals.filter(g => g.status !== "completed" && g.status !== "failed").map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                            </select>
                          </div>
                          <input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="수기로 추가하려면 직접 입력하세요 (선택)"
                            className="w-full px-3 py-2 rounded-lg text-sm mb-2 bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" />
                          <div className="flex items-center gap-2">
                            <div className="text-xs text-[#8B93A7] whitespace-nowrap">예상 소요 시간 :</div>
                            <input 
                              type="text" 
                              pattern="\d*"
                              inputMode="numeric"
                              value={addMin} 
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, '');
                                setAddMin(val);
                              }}
                              className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[#0C0F16] text-[#EDEAE0] border border-[#2E3650]" 
                            />
                            <span className="text-xs text-[#8B93A7]">분</span>
                          </div>
                          <div className="flex gap-2 mt-4">
                            <button onClick={addQuest} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#6FA8DC] text-[#0A1420] hover:opacity-80">
                              수기로 추가
                            </button>
                            <button onClick={addAiQuest} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[#E8B44C] text-[#0A1420] hover:opacity-80">
                              가이드 추천 추가 [오늘 {todayEntry?.guideAddCount || 0}/2]
                            </button>
                            <button onClick={() => setShowAdd(false)} className="px-3 py-2 rounded-lg text-xs text-[#8B93A7] border border-[#2E3650] hover:bg-[#1C2130]">
                              취소
                            </button>
                          </div>
                        </div>
                      ) : (
                        !generating && totalCount > 0 && (
                          <div className="flex flex-col sm:flex-row gap-3 mt-2">
                            <button onClick={() => { setShowAdd(true); setAddGoalId(goals[0]?.id || ""); }}
                              className="flex-1 py-3.5 rounded-xl text-xs font-bold border border-[#2E3650] text-[#6FA8DC] hover:bg-[#1C2130] transition-colors relative">
                              + 할일 추가
                            </button>
                            <button onClick={regenWOD}
                              className="flex-1 py-3.5 rounded-xl text-xs font-bold border border-[#2E3650] text-[#8B93A7] hover:bg-[#1C2130] transition-colors"
                              title="기존 WOD를 보존한 채로, 새로운 AI 추천 과제를 추가 설계해 받습니다.">
                              🔄 WOD 추가 설계 [오늘 {todayEntry?.regenCount || 0}/2]
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
  );
  return (
    <div style={{ background: C.bg, color: C.text }} className={`min-h-screen pb-10 ${theme === "light" ? "light-theme" : ""}`}>
      <style>{`
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css');
        
        * {
          font-family: "Pretendard", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
          letter-spacing: -0.015em;
        }
        
        :root {
          --bg-color: #0F1015;
          --card: #171921;
          --card-soft: #202330;
          --line: #292D3E;
          --text-color: #F9FAFB;
          --sub-color: #98A2B3;
          --primary: #3182F6;
          --primary-dim: #1E2E4E;
          --red: #FF4D5B;
          --green: #00D084;
        }
        
        .light-theme {
          --bg-color: #F2F4F6 !important;
          --card: #FFFFFF !important;
          --card-soft: #F9FAFB !important;
          --line: #ECEFF2 !important;
          --text-color: #191F28 !important;
          --sub-color: #4E5968 !important;
          --primary: #3182F6 !important;
          --primary-dim: #E8F3FF !important;
          --red: #F04452 !important;
          --green: #00D084 !important;
        }

        /* ── Legacy Hardcoded Tailwind Classes Mapping ── */
        .bg-\[\#0C0F16\], .bg-\[\#0c0f16\],
        .bg-\[\#090D16\], .bg-\[\#090d16\],
        .bg-\[\#0A0A0C\], .bg-\[\#0a0a0c\] { background-color: var(--bg-color) !important; }

        .bg-\[\#0C0F16\]\/80, .bg-\[\#0c0f16\]\/80 { background-color: rgba(16, 18, 22, 0.8) !important; }
        .bg-\[\#0C0F16\]\/50, .bg-\[\#0c0f16\]\/50 { background-color: rgba(16, 18, 22, 0.5) !important; }
        .bg-\[\#0C0F16\]\/60, .bg-\[\#0c0f16\]\/60 { background-color: rgba(16, 18, 22, 0.6) !important; }

        .bg-\[\#1C2130\], .bg-\[\#1c2130\],
        .bg-\[\#1B2234\], .bg-\[\#1b2234\],
        .bg-\[\#1A1A1E\], .bg-\[\#1a1a1e\],
        .bg-\[\#12151F\], .bg-\[\#12151f\],
        .bg-\[\#111625\], .bg-\[\#111625\],
        .bg-\[\#121214\], .bg-\[\#121214\],
        .bg-\[\#141824\], .bg-\[\#141824\] { background-color: var(--card) !important; }

        .bg-\[\#1C2130\]\/30, .bg-\[\#1c2130\]\/30 { background-color: rgba(23, 25, 30, 0.3) !important; }
        .bg-\[\#1C2130\]\/50, .bg-\[\#1c2130\]\/50 { background-color: rgba(23, 25, 30, 0.5) !important; }
        .bg-\[\#1C2130\]\/80, .bg-\[\#1c2130\]\/80 { background-color: rgba(23, 25, 30, 0.8) !important; }
        .bg-\[\#12151F\]\/60, .bg-\[\#12151f\]\/60 { background-color: rgba(23, 25, 30, 0.6) !important; }

        .border-\[\#2E3650\], .border-\[\#2e3650\],
        .border-\[\#283149\], .border-\[\#283149\],
        .border-\[\#26262B\], .border-\[\#26262b\] { border-color: var(--line) !important; }

        .border-\[\#2E3650\]\/50, .border-\[\#2e3650\]\/50 { border-color: rgba(44, 49, 61, 0.5) !important; }
        .border-\[\#2E3650\]\/40, .border-\[\#2e3650\]\/40 { border-color: rgba(44, 49, 61, 0.4) !important; }

        .text-\[\#EDEAE0\], .text-\[\#edeae0\],
        .text-\[\#F8FAFC\], .text-\[\#f8fafc\],
        .text-\[\#FAFAFA\], .text-\[\#fafafa\] { color: var(--text-color) !important; }

        .text-\[\#8B93A7\], .text-\[\#8b93a7\],
        .text-\[\#94A3B8\], .text-\[\#94a3b8\],
        .text-\[\#A1A1AA\], .text-\[\#a1a1aa\] { color: var(--sub-color) !important; }

        .fill-\[\#EDEAE0\], .fill-\[\#edeae0\] { fill: var(--text-color) !important; }

        /* Legacy Accent & Primary Theme */
        .text-\[\#E8B44C\], .text-\[\#e8b44c\],
        .text-\[\#6366F1\], .text-\[\#6366f1\],
        .text-\[\#7C3AED\], .text-\[\#7c3aed\] { color: var(--primary) !important; }

        .border-\[\#E8B44C\], .border-\[\#e8b44c\],
        .border-\[\#6366F1\], .border-\[\#6366f1\],
        .border-\[\#7C3AED\], .border-\[\#7c3aed\] { border-color: var(--primary) !important; }

        .focus\:border-\[\#E8B44C\]:focus { border-color: var(--primary) !important; }

        /* Legacy Red / Warning Theme */
        .text-\[\#E07A6B\], .text-\[\#e07a6b\],
        .text-\[\#F43F5E\], .text-\[\#f43f5e\],
        .text-\[\#EF4444\], .text-\[\#ef4444\] { color: var(--red) !important; }

        .bg-\[\#E07A6B\]\/15 { background-color: rgba(240, 68, 82, 0.15) !important; }
        .bg-\[\#E07A6B\]\/10 { background-color: rgba(240, 68, 82, 0.1) !important; }
        .bg-\[\#E07A6B\] { background-color: var(--red) !important; }
        .border-\[\#E07A6B\]\/30 { border-color: rgba(240, 68, 82, 0.3) !important; }
        .border-\[\#E07A6B\] { border-color: var(--red) !important; }

        /* Legacy Sky Blue */
        .text-\[\#6FA8DC\], .text-\[\#6fa8dc\],
        .text-\[\#38BDF8\], .text-\[\#38bdf8\],
        .text-\[\#0EA5E9\], .text-\[\#0ea5e9\] { color: var(--primary) !important; }

        /* Legacy Gradients and Hovers Overrides */
        .bg-gradient-to-br.from-\[\#1C2130\].to-\[\#141824\],
        .bg-gradient-to-b.from-\[\#1C2130\].to-\[\#12151F\] {
          background-image: linear-gradient(135deg, var(--card) 0%, var(--bg-color) 100%) !important;
        }

        .hover\:bg-\[\#232A3D\]:hover, .hover\:bg-\[\#232a3d\]:hover,
        .hover\:bg-\[\#1B2234\]:hover, .hover\:bg-\[\#1b2234\]:hover,
        .hover\:bg-\[\#1C2130\]:hover, .hover\:bg-\[\#1c2130\]:hover {
          background-color: var(--line) !important;
        }

        .disp { font-family: "Pretendard", sans-serif !important; font-weight: 700 !important; letter-spacing: -0.03em !important; }
        .mono { font-family: "Pretendard", sans-serif !important; letter-spacing: -0.01em !important; font-weight: 600 !important; }
        button { cursor: pointer; border-radius: 14px !important; }
        input, select, textarea { outline: none; border-radius: 14px !important; }
        .rpg-glow { box-shadow: 0 8px 24px rgba(49, 130, 246, 0.06); }
        .item-card { background: var(--card) !important; border: 1px solid var(--line) !important; border-radius: 20px !important; }
        .active-border { border: 2px solid var(--primary) !important; box-shadow: 0 0 0 4px rgba(49, 130, 246, 0.12) !important; }
        .progress-gold { background: var(--primary) !important; }
        .scene-bg { background: var(--bg-color) !important; }
        
        /* Toss cards should look very soft and floating */
        .rounded-2xl, .rounded-3xl, .rounded-xl {
          border-radius: 20px !important;
        }
        
        /* Light theme shadow accents */
        .light-theme .rounded-2xl,
        .light-theme .rounded-3xl,
        .light-theme .rounded-xl {
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.02), 0 8px 24px rgba(0, 0, 0, 0.03) !important;
        }
        @keyframes lunge { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(16px); } }
        @keyframes shake { 0%, 100% { transform: translateX(0) rotate(0); } 25% { transform: translateX(-3px) rotate(-7deg); } 75% { transform: translateX(3px) rotate(7deg); } }
        @keyframes swing { 0%, 100% { transform: rotate(-25deg); } 50% { transform: rotate(30deg); } }
        @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @keyframes pop { 0% { opacity: 0; transform: translate(-50%, 0) scale(0.6); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -26px) scale(1.15); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }

        /* ── Light Theme Style Overrides ── */
        .light-theme {
          background-color: var(--bg-color) !important;
          color: var(--text-color) !important;
        }
        
        .light-theme header,
        .light-theme .bg-\[\#12151F\],
        .light-theme .bg-\[\#12151f\],
        .light-theme .bg-\[\#111625\],
        .light-theme .bg-\[\#111625\],
        .light-theme .bg-\[\#121214\],
        .light-theme .bg-\[\#121214\] {
          background-color: var(--card) !important;
          border-color: var(--line) !important;
          box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05) !important;
        }

        .light-theme .bg-\[\#1C2130\],
        .light-theme .bg-\[\#1c2130\],
        .light-theme .bg-\[\#0C0F16\],
        .light-theme .bg-\[\#0c0f16\],
        .light-theme .bg-\[\#1B2234\],
        .light-theme .bg-\[\#1b2234\],
        .light-theme .bg-\[\#090D16\],
        .light-theme .bg-\[\#090d16\],
        .light-theme .bg-\[\#1A1A1E\],
        .light-theme .bg-\[\#1a1a1e\],
        .light-theme .bg-\[\#0A0A0C\],
        .light-theme .bg-\[\#0a0a0c\] {
          background-color: var(--bg-color) !important;
        }
        
        .light-theme .border-\[\#2E3650\],
        .light-theme .border-\[\#2e3650\],
        .light-theme .border-\[\#283149\],
        .light-theme .border-\[\#283149\],
        .light-theme .border-\[\#26262B\],
        .light-theme .border-\[\#26262b\] {
          border-color: var(--line) !important;
        }
        
        /* Border and specific components adapt */
        .light-theme .border-dashed {
          border-color: var(--line) !important;
        }

        .light-theme input,
        .light-theme select,
        .light-theme textarea {
          background-color: var(--card) !important;
          color: var(--text-color) !important;
          border-color: var(--line) !important;
        }

        .light-theme input:focus,
        .light-theme select:focus,
        .light-theme textarea:focus {
          border-color: var(--primary) !important;
          box-shadow: 0 0 0 2px rgba(49, 130, 246, 0.15) !important;
        }

        .light-theme .bg-black\/80,
        .light-theme .bg-black\/85,
        .light-theme .bg-black\/50 {
          background-color: rgba(242, 244, 246, 0.8) !important;
          backdrop-filter: blur(8px) !important;
        }

        /* Specific custom elements */
        .light-theme .item-card {
          background: var(--card) !important;
          border-color: var(--line) !important;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05) !important;
        }
        
        .light-theme .scene-bg {
          background: var(--bg-color) !important;
        }

        .light-theme .rpg-glow {
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05) !important;
        }

        .light-theme .active-border {
          border-color: var(--primary) !important;
          box-shadow: 0 0 0 2px rgba(49, 130, 246, 0.15) !important;
        }

        .light-theme .progress-gold {
          background: var(--primary) !important;
        }

        /* Quest state adjustments in light theme */
        .light-theme .opacity-20 {
          opacity: 0.25 !important;
        }
        .light-theme .opacity-25 {
          opacity: 0.3 !important;
        }
        .light-theme .bg-gradient-to-r.from-\[\#8A6B2E\].to-\[\#E8B44C\],
        .light-theme .bg-gradient-to-r.from-\[\#1E1B4B\].to-\[\#6366F1\],
        .light-theme .bg-gradient-to-r.from-\[\#2E1065\].to-\[\#7C3AED\] {
          background: var(--primary) !important;
        }
        
        /* Interactive button shadows */
        .light-theme .hover\:bg-\[\#1C2130\]:hover,
        .light-theme .hover\:bg-\[\#1c2130\]:hover,
        .light-theme .hover\:bg-\[\#232A3D\]:hover,
        .light-theme .hover\:bg-\[\#232a3d\]:hover,
        .light-theme .hover\:bg-\[\#1B2234\]:hover,
        .light-theme .hover\:bg-\[\#1b2234\]:hover,
        .light-theme .hover\:bg-\[\#1A1A1E\]:hover,
        .light-theme .hover\:bg-\[\#1a1a1e\]:hover {
          background-color: var(--line) !important;
        }

        /* Scrollbar in light theme */
        .light-theme ::-webkit-scrollbar-track {
          background: var(--bg-color) !important;
        }
        .light-theme ::-webkit-scrollbar-thumb {
          background: #CBD5E1 !important;
        }
        .light-theme ::-webkit-scrollbar-thumb:hover {
          background: #94A3B8 !important;
        }

        @keyframes toastSlideIn {
          0% {
            opacity: 0;
            transform: translate(-50%, 24px) scale(0.95);
          }
          100% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
        }
        .toast-slide-up {
          animation: toastSlideIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
      `}</style>

      {/* ── 토스트 ── */}
      {toast && (
        <div className="fixed bottom-16 md:bottom-12 left-1/2 z-50 px-5.5 py-3.5 rounded-2xl text-xs md:text-sm font-black shadow-xl border border-[#F2C35D]/35 toast-slide-up bg-gradient-to-r from-[#F2C35D] to-[#E8B44C] text-[#1A1408]"
          style={{ transform: "translateX(-50%)", boxShadow: "0 12px 32px rgba(232,180,76,0.5)", maxWidth: "92vw", whiteSpace: "pre-line", textAlign: "center", width: "max-content" }}>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm md:text-base">🔔</span>
            <span className="leading-snug">{toast}</span>
          </div>
        </div>
      )}

      <div className="w-full max-w-6xl mx-auto px-4 pt-6 flex flex-col gap-6">
        
        {/* In-App Browser Warning Banner */}
        {isIAB && (
          <div className="w-full bg-[#E07A6B]/15 border border-[#E07A6B] p-4 rounded-2xl flex items-start gap-3 shadow-[0_0_15px_rgba(224,122,107,0.15)] animate-pulse shrink-0">
            <span className="text-lg leading-none shrink-0">⚠️</span>
            <div className="flex-1 space-y-1">
              <h4 className="text-xs font-black text-[#E07A6B] uppercase tracking-wider">카카오톡/인앱 브라우저 차단 알림</h4>
              <p className="text-[11px] dark:text-[#EDEAE0] text-[#5A231C] leading-relaxed">
                현재 카카오톡, 인스타 등의 <strong>인앱 브라우저</strong> 환경입니다. 스마트폰 시스템 보안 정책상 <strong>올빼미 우편(알림)</strong> 수신이 원천 차단됩니다. 우측 상단의 메뉴(점 3개 또는 지구본 모양)를 눌러 <strong>[다른 브라우저로 열기]</strong> 또는 <strong>Chrome(크롬)</strong>으로 다시 열어주세요! 🦉
              </p>
            </div>
          </div>
        )}
        
        {/* ── Top Immersive Status Bar ── */}
        <header className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 md:px-8 md:py-5 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md shrink-0">
          {/* ── Welcome & Hooty Widget Group ── */}
          <div className="flex items-center gap-4 w-full md:w-auto flex-wrap">
            {isEditingProfile ? (
              <div className="flex flex-col lg:flex-row items-center lg:items-end gap-3 bg-[var(--card-soft)] border border-[var(--line)] p-4 rounded-xl w-full lg:w-auto shadow-inner" onClick={(e) => e.stopPropagation()}>
                <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                  <div className="flex flex-col gap-1 w-full sm:w-auto">
                    <label className="text-[10px] font-bold text-[var(--sub-color)] uppercase tracking-wider">닉네임</label>
                    <input
                      type="text"
                      value={tempNickname}
                      onChange={(e) => setTempNickname(e.target.value.slice(0, 12))}
                      placeholder="닉네임 입력 (최대 12자)"
                      className="px-3 py-2 rounded-lg text-xs bg-[var(--card)] text-[var(--text-color)] border border-[var(--line)] focus:border-[var(--primary)] focus:outline-none transition-all w-full sm:w-36 font-bold"
                    />
                  </div>
                  <div className="flex flex-col gap-1 w-full sm:w-auto">
                    <label className="text-[10px] font-bold text-[var(--sub-color)] uppercase tracking-wider">한 줄 다짐</label>
                    <input
                      type="text"
                      value={tempStatus}
                      onChange={(e) => setTempStatus(e.target.value.slice(0, 24))}
                      placeholder="다짐 입력 (최대 24자)"
                      className="px-3 py-2 rounded-lg text-xs bg-[var(--card)] text-[var(--text-color)] border border-[var(--line)] focus:border-[var(--primary)] focus:outline-none transition-all w-full sm:w-56 italic"
                    />
                  </div>
                </div>
                <div className="flex gap-2 w-full lg:w-auto justify-end lg:mb-0.5">
                  <button
                    onClick={() => setIsEditingProfile(false)}
                    className="px-3 py-2 rounded-lg bg-[var(--line)] hover:bg-[var(--card)] border border-[var(--line)] text-[var(--text-color)] text-[11px] font-bold transition-all cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    onClick={handleSaveProfile}
                    className="px-3 py-2 rounded-lg bg-[var(--primary)] hover:brightness-110 text-white text-[11px] font-bold transition-all cursor-pointer shadow-sm"
                  >
                    저장
                  </button>
                </div>
              </div>
            ) : (
              <div 
                onClick={() => {
                  setTempNickname(profileNickname);
                  setTempStatus(profileStatus);
                  setIsEditingProfile(true);
                  play("resume");
                }}
                className="flex-1 cursor-pointer group hover:opacity-95 transition-all select-none flex items-center gap-3.5"
                title="클릭하여 별명 및 한 줄 다짐 수정"
              >
                {user && user.photoURL && (
                  <img 
                    src={user.photoURL} 
                    alt="profile" 
                    className="w-12 h-12 rounded-xl border border-[var(--line)] object-cover shadow-sm shrink-0" 
                    referrerPolicy="no-referrer" 
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-[var(--text-color)] font-bold text-lg md:text-xl tracking-tight group-hover:text-[var(--primary)] transition-colors flex items-center gap-1 flex-wrap">
                      {profileNickname || "오늘의 실천가"} 님
                      <span className="text-[10px] font-medium text-[var(--sub-color)] bg-[var(--card-soft)] border border-[var(--line)] px-2 py-0.5 rounded-lg ml-1.5 inline-flex items-center gap-0.5 transition-all group-hover:text-[var(--primary)] group-hover:border-[var(--primary)]/30 group-hover:bg-[var(--primary)]/10">
                        ✏️ 수정
                      </span>
                    </span>

                    {/* 🦉 전령 올빼미 '호티' 위젯 */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation(); // Prevent profile edit click
                        setTempNotifyEnabled(notifyEnabled);
                        setTempNotifyTime(notifyTime);
                        setShowHootyModal(true);
                        play("click");
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] transition-all active:scale-95 group relative select-none shrink-0 cursor-pointer ${
                        notifyEnabled 
                          ? "bg-[var(--primary-dim)] border-[var(--primary)] text-[var(--primary)] shadow-sm" 
                          : "bg-[var(--card-soft)] border-[var(--line)] text-[var(--sub-color)] hover:text-[var(--text-color)] hover:border-[var(--sub-color)]"
                      }`}
                      title="전령 올빼미 호티의 편지 배달 설정"
                    >
                      <div className="relative flex items-center justify-center">
                        <span className={`text-xs ${notifyEnabled ? 'animate-bounce' : 'group-hover:rotate-12 duration-200'}`}>
                          🦉
                        </span>
                        {notifyEnabled && (
                          <span className="absolute -top-0.5 -right-0.5 flex h-1 w-1">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary)] opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-1 w-1 bg-[var(--primary)]"></span>
                          </span>
                        )}
                      </div>
                      <span className="font-bold font-mono tracking-wide leading-none">
                        {notifyEnabled ? `${notifyTime} 📬` : "호티 Zzz 💤"}
                      </span>
                    </button>
                  </div>
                  
                  <p className="text-xs text-[var(--sub-color)] mt-1.5 leading-relaxed flex items-center gap-1">
                    💬 <span className="italic">"{profileStatus || "오늘도 묵묵히 실천하기"}"</span>
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-8 w-full md:w-auto border-t md:border-t-0 pt-4 md:pt-0 border-[var(--line)]">
            <div className="text-right">
              <div className="text-[var(--sub-color)] text-[10px] uppercase tracking-widest font-bold">연속 실천일</div>
              <div className="text-xl md:text-2xl font-bold text-[var(--green)] mono">🔥 {streak}일</div>
            </div>

            {/* Theme & Logout Toggles */}
            <div className="pl-4 border-l border-[var(--line)] flex items-center gap-2">
              <button onClick={() => {
                  const nextTheme = theme === "dark" ? "light" : "dark";
                  setTheme(nextTheme);
                }}
                title={theme === "dark" ? "밝은 Day 모드로 전환" : "어두운 Dark 모드로 전환"}
                className="w-10 h-10 rounded-xl bg-[var(--card-soft)] hover:bg-[var(--line)] border flex items-center justify-center text-lg transition-all"
                style={{ borderColor: theme === "light" ? C.gold : C.line }}>
                {theme === "dark" ? "☀️" : "🌙"}
              </button>

              {user ? (
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      setSoundOn(!soundOn);
                      play("click");
                    }}
                    title={soundOn ? "모든 효과음 끄기" : "모든 효과음 켜기"}
                    className="w-10 h-10 rounded-xl bg-[var(--card-soft)] hover:bg-[var(--line)] border border-[var(--line)] flex items-center justify-center text-lg transition-all cursor-pointer"
                  >
                    {soundOn ? "🔊" : "🔇"}
                  </button>
                  <button onClick={handleLogout}
                    title="로그아웃"
                    className="w-10 h-10 rounded-xl bg-[var(--card-soft)] hover:bg-[var(--line)] border border-[var(--line)] flex items-center justify-center text-lg transition-all cursor-pointer">
                    🚪
                  </button>
                </div>
              ) : (
                <button onClick={handleGoogleLogin}
                  title="로그인하여 실시간 클라우드 동기화"
                  className="px-3.5 h-10 rounded-xl bg-[var(--card-soft)] hover:bg-[var(--primary)] hover:text-white text-[var(--primary)] font-bold text-xs tracking-tight border border-[var(--primary)] flex items-center justify-center transition-all cursor-pointer">
                  ☁️ 로그인
                </button>
              )}
            </div>
          </div>
        </header>

        {/* ── Main Layout Workspace ── */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          
          {/* Left Column: Navigation & Goals Preview */}
          <nav className="w-full lg:w-64 bg-[var(--card)] border border-[var(--line)] rounded-2xl p-4 flex flex-col gap-6 shrink-0">
            {/* ── Navigation Menu ── */}

            <div className="flex flex-col gap-2">
              {[
                { key: "today", label: "📅 오늘의 WOD", badge: todayQuests.filter(q => !q.done).length },
                { key: "stats", label: "📈 성과 분석" },
                { key: "goals", label: "🎯 목표 관리" },
                { key: "archive", label: "🏛️ 수련 보관소", badge: archivedQuests.length }
              ].map((item) => (
                <button key={item.key} onClick={() => setTab(item.key)}
                  className={`w-full py-3 px-4 rounded-xl font-bold text-sm text-left flex items-center justify-between transition-all cursor-pointer hover:bg-[var(--card-soft)]`}
                  style={{
                    background: tab === item.key ? "var(--primary-dim)" : "transparent",
                    color: tab === item.key ? "var(--primary)" : "var(--sub-color)",
                    border: "none"
                  }}>
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                      style={{
                        background: tab === item.key ? "var(--primary)" : "var(--line)",
                        color: tab === item.key ? "#FFFFFF" : "var(--sub-color)"
                      }}>
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>





            {/* Playful Title */}
            <div className="mt-4 pt-4 border-t border-[var(--line)] text-center text-[var(--sub-color)] opacity-60 hover:opacity-100 transition-opacity">
              <h1 className="text-[10px] font-bold tracking-[0.2em] italic uppercase">
                WORK<span className="line-through mx-1 text-[#E07A6B]">OUT</span> of the DAY
              </h1>
            </div>
          </nav>

          <div id="active-tab-content-anchor" className="scroll-mt-6" />

          {/* Mobile ONLY: Today WOD */}
          {tab === "today" && (
            <div className="flex lg:hidden w-full flex-col gap-6">
              {renderTodayWOD()}
            </div>
          )}

          {/* Center Column: Active Tab Content */}
          <section className="flex-1 w-full min-w-0 flex flex-col gap-6">
            
            {/* Desktop ONLY: Today WOD */}
            {tab === "today" && (
              <div className="hidden lg:flex w-full flex-col gap-6">
                {renderTodayWOD()}
              </div>
            )}
            {/* 성장 기록 (stats tab) */}
            {tab === "stats" && (
              <div className="w-full flex flex-col gap-6">
                
                {/* 클라우드 실시간 동기화 정보 카드 */}
                <div className="rounded-2xl p-4 sm:p-5 bg-[var(--card)] border border-[var(--line)] flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden"
                  style={{
                    background: user 
                      ? "linear-gradient(135deg, rgba(49, 130, 246, 0.05) 0%, rgba(49, 130, 246, 0.01) 100%)" 
                      : "linear-gradient(135deg, rgba(232, 180, 76, 0.03) 0%, rgba(232, 180, 76, 0) 100%)"
                  }}>
                  <div className="flex items-center gap-3.5 w-full sm:w-auto">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-lg shadow-sm border ${
                      user 
                        ? "bg-[var(--primary-dim)] border-[var(--primary)] text-[var(--primary)]" 
                        : "bg-amber-500/10 border-amber-500/25 text-amber-500"
                    }`}>
                      {user ? "☁️" : "📡"}
                    </div>
                    <div className="text-left">
                      <div className="font-extrabold text-[var(--text-color)] text-sm flex items-center gap-1.5">
                        {user ? `${user.displayName || "실천가"}님의 클라우드 동기화` : "실시간 클라우드 동기화 비활성"}
                        <span className={`w-2 h-2 rounded-full ${user ? "bg-[var(--green)] animate-pulse" : "bg-amber-400"}`}></span>
                      </div>
                      <p className="text-xs text-[var(--sub-color)] mt-0.5 leading-relaxed">
                        {user 
                          ? `${user.email} 계정으로 모든 수련 기록과 목표가 실시간 동기화되고 있습니다.` 
                          : "로그인 시 현재 브라우저의 모든 로컬 WOD 및 기록이 손실 없이 안전하게 서버에 백업됩니다."}
                      </p>
                    </div>
                  </div>
                  <div className="w-full sm:w-auto shrink-0">
                    {user ? (
                      <button onClick={handleLogout}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border border-[var(--line)] bg-[var(--card-soft)] text-[var(--sub-color)] hover:text-[var(--text-color)] hover:bg-[var(--line)] transition-all cursor-pointer">
                        로그아웃
                      </button>
                    ) : (
                      <button onClick={handleGoogleLogin}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[var(--primary)] hover:bg-[var(--primary)]/90 shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5">
                        구글 로그인으로 백업/동기화 시작
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="rounded-2xl p-5 sm:p-6 bg-[var(--card)] border border-[var(--line)] shadow-xl relative overflow-hidden">
                  {/* Background Ambient Glow */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--primary)]/5 rounded-full blur-3xl pointer-events-none" />
                  
                  {/* Header & Legend */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                    <div>
                      <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2">
                        📊 최근 7일 수행 통계 <span className="text-[10px] py-0.5 px-1.5 rounded-md bg-[var(--primary)]/10 text-[var(--primary)] font-bold">수행량 기준</span>
                      </div>
                      <p className="text-[11px] text-[var(--sub-color)] mt-1">완수한 수련과 남은 수련을 직관적인 적층형 막대로 비교합니다.</p>
                    </div>
                    
                    {/* Interactive Legend */}
                    <div className="flex items-center gap-3 text-xs font-semibold self-start sm:self-center bg-[#151926]/40 p-2 rounded-xl border border-[var(--line)]/50">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#10B981] to-[#34D399]" />
                        <span className="text-[var(--text-color)]">완료 수련</span>
                      </div>
                      <div className="flex items-center gap-1.5 border-l border-[var(--line)] pl-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#20283E] border border-[#3E4D71]" />
                        <span className="text-[var(--sub-color)]">대기 수련</span>
                      </div>
                    </div>
                  </div>

                  {/* Proportional Scale & Chart Body */}
                  {(() => {
                    // 주간 최대 퀘스트 수 구하기 (최소 4개 기준으로 비례식 가로축 눈금 생성)
                    const maxTotal = Math.max(...week.map(w => w.total), 4);
                    
                    return (
                      <div className="relative pt-2">
                        {/* Y-Axis Guideline (Subtle grid lines for readability) */}
                        <div className="absolute left-0 right-0 top-6 bottom-10 flex flex-col justify-between pointer-events-none opacity-40">
                          <div className="border-t border-dashed border-[var(--line)] w-full relative">
                            <span className="absolute -top-2.5 right-0 text-[9px] font-bold text-[var(--sub-color)] bg-[var(--card)] px-1">최대 수량</span>
                          </div>
                          <div className="border-t border-dashed border-[var(--line)] w-full" />
                          <div className="border-t border-[var(--line)] w-full" />
                        </div>

                        {/* Stacked Bars Container */}
                        <div className="flex items-end gap-1.5 sm:gap-4 pt-8 pb-3 px-1 sm:px-3 relative z-10" style={{ height: 190 }}>
                          {week.map((d, i) => {
                            const completed = d.done;
                            const remaining = Math.max(0, d.total - d.done);
                            const hasQuests = d.total > 0;
                            const completionRate = hasQuests ? Math.round((completed / d.total) * 100) : 0;
                            
                            // 비례 기반 높이 계산 (최대 130px)
                            const maxBarHeight = 130;
                            const doneHeight = hasQuests ? (completed / maxTotal) * maxBarHeight : 0;
                            const remainHeight = hasQuests ? (remaining / maxTotal) * maxBarHeight : 0;
                            const totalHeight = doneHeight + remainHeight;

                            return (
                              <div key={d.key} className="flex-1 flex flex-col items-center gap-2 group relative">
                                {/* Hover Floating Tooltip */}
                                <div className="absolute bottom-[105%] left-1/2 -translate-x-1/2 bg-[#0E131F]/95 border border-[#2E3650] text-[#EDEAE0] text-[10px] rounded-xl p-2.5 shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-all duration-200 z-50 w-32 text-center backdrop-blur-md">
                                  <div className="font-extrabold border-b border-[#2E3650] pb-1 mb-1 text-[var(--primary)]">{d.label}</div>
                                  {hasQuests ? (
                                    <div className="space-y-0.5 font-medium">
                                      <div className="flex justify-between">
                                        <span className="text-[#34D399]">완료:</span>
                                        <span className="font-bold">{completed}개</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-[#8B93A7]">대기:</span>
                                        <span className="font-bold">{remaining}개</span>
                                      </div>
                                      <div className="flex justify-between border-t border-[#2E3650]/50 pt-1 mt-1 font-bold">
                                        <span>달성률:</span>
                                        <span>{completionRate}%</span>
                                      </div>
                                      {d.minutes > 0 && (
                                        <div className="text-[9px] text-[#A78BFA] mt-1 text-right font-mono">⏱️ {d.minutes}분 완료</div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-[#8B93A7] italic py-1">일정 없음</div>
                                  )}
                                  {/* Triangle Arrow */}
                                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#0E131F] dark:border-t-[#0E131F]" />
                                </div>

                                {/* Stacked Column Container */}
                                <div className="w-full flex flex-col justify-end items-center rounded-xl overflow-hidden transition-all duration-300 group-hover:scale-105" style={{ height: `${maxBarHeight}px` }}>
                                  {hasQuests ? (
                                    <div className="w-full flex flex-col justify-end rounded-t-lg overflow-hidden h-full">
                                      {/* Remaining Portion (Top Stack) */}
                                      {remaining > 0 && (
                                        <div 
                                          style={{ height: `${Math.max(4, remainHeight)}px` }}
                                          className="w-full bg-[#1A2235] border-t border-x border-[#344265] transition-all duration-500 rounded-t-md opacity-80 group-hover:opacity-100"
                                        />
                                      )}
                                      
                                      {/* Completed Portion (Bottom Stack) */}
                                      {completed > 0 && (
                                        <div 
                                          style={{ height: `${Math.max(4, doneHeight)}px` }}
                                          className={`w-full transition-all duration-500 relative ${
                                            completionRate === 100 
                                              ? "bg-gradient-to-t from-[#059669] to-[#10B981]" 
                                              : "bg-gradient-to-t from-[var(--primary-dim)] to-[var(--primary)]"
                                          } ${remaining === 0 ? "rounded-t-md" : ""}`}
                                        >
                                          {/* Inner Glow for Completed Portion */}
                                          <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    /* No Data State Indicator */
                                    <div className="w-2 h-2 rounded-full bg-[var(--line)]/50" />
                                  )}
                                </div>

                                {/* Day Label & Status Indicator */}
                                <div className="text-center">
                                  {hasQuests ? (
                                    <span className="block text-[10px] font-bold text-[var(--text-color)] leading-none mb-1">
                                      {completed}/{d.total}
                                    </span>
                                  ) : (
                                    <span className="block text-[10px] font-medium text-[var(--sub-color)] leading-none mb-1">-</span>
                                  )}
                                  <div 
                                    className="mono text-[9px] sm:text-[11px] font-bold tracking-tight py-0.5 px-1.5 rounded-md transition-colors" 
                                    style={{ 
                                      color: i === 6 ? "var(--primary)" : "var(--sub-color)",
                                      backgroundColor: i === 6 ? "var(--primary-dim)" : "transparent"
                                    }}
                                  >
                                    {d.label}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 목표별 진행 상황 (원형 비중 그래프 & DD:HH:MM 시간 표시) */}
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2 mb-6">🎯 목표별 누적 단련 시간 비중</div>
                  {goalTotals.length === 0 ? (
                    <div className="text-sm text-[#8B93A7] italic p-4 text-center">등록된 목표가 없습니다.</div>
                  ) : (() => {
                    const sortedGoals = [...goalTotals].sort((a, b) => b.min - a.min);
                    const totalMin = sortedGoals.reduce((sum, g) => sum + g.min, 0);
                    const radius = 38;
                    const strokeWidth = 8;
                    const circumference = 2 * Math.PI * radius;
                    let accumulatedPercent = 0;

                    return (
                      <div className="flex flex-col items-center gap-8">
                        {/* 상단: 원형 그래프 */}
                        <div className="w-full max-w-md flex flex-col items-center justify-center p-6 bg-[#1C2130]/30 rounded-2xl border border-[#2E3650]/40 relative">
                          <svg viewBox="0 0 100 100" className="w-56 h-56 sm:w-64 sm:h-64 filter drop-shadow-[0_0_12px_rgba(0,0,0,0.5)]">
                            {/* 백그라운드 원 */}
                            <circle
                              cx="50"
                              cy="50"
                              r={radius}
                              fill="transparent"
                              stroke="var(--bg-color)"
                              strokeWidth={strokeWidth}
                            />
                            {totalMin === 0 ? (
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                fill="transparent"
                                stroke="#2E3650"
                                strokeWidth={strokeWidth}
                                strokeDasharray={circumference}
                                strokeDashoffset={0}
                                transform="rotate(-90 50 50)"
                              />
                            ) : (
                              sortedGoals.map((g) => {
                                const pct = g.min / totalMin;
                                if (pct === 0) return null;
                                const strokeLength = pct * circumference;
                                const strokeDashoffset = -accumulatedPercent * circumference;
                                accumulatedPercent += pct;

                                return (
                                  <circle
                                    key={g.id}
                                    cx="50"
                                    cy="50"
                                    r={radius}
                                    fill="transparent"
                                    stroke={g.color || "#6FA8DC"}
                                    strokeWidth={strokeWidth}
                                    strokeDasharray={`${strokeLength.toFixed(2)} ${circumference.toFixed(2)}`}
                                    strokeDashoffset={strokeDashoffset.toFixed(2)}
                                    transform="rotate(-90 50 50)"
                                    className="transition-all duration-300 cursor-pointer hover:stroke-[10px]"
                                    style={{ strokeLinecap: "round" }}
                                  >
                                    <title>{g.name}: {g.min}분 ({Math.round(pct * 100)}%)</title>
                                  </circle>
                                );
                              })
                            )}

                            {/* 중앙 텍스트 정보 */}
                            <g className="select-none">
                              <text
                                x="50"
                                y="42"
                                textAnchor="middle"
                                className="text-[5.5px] font-bold fill-[#8B93A7] uppercase tracking-wider"
                              >
                                전체 단련 시간
                              </text>
                              <text
                                x="50"
                                y="54"
                                textAnchor="middle"
                                className="text-[9.5px] font-extrabold fill-[#EDEAE0] mono"
                              >
                                {totalMin.toLocaleString()}분
                              </text>
                              <text
                                x="50"
                                y="64"
                                textAnchor="middle"
                                className="text-[5px] font-medium fill-[#E8B44C] tracking-tight"
                              >
                                {(() => {
                                  const d = Math.floor(totalMin / (24 * 60));
                                  const h = Math.floor((totalMin % (24 * 60)) / 60);
                                  return d > 0 ? `${d}일 ${h}시간` : `${h}시간 ${totalMin % 60}분`;
                                })()}
                              </text>
                            </g>
                          </svg>
                        </div>

                        {/* 하단: DD:HH:MM 상세 목록 */}
                        <div className="w-full flex flex-col gap-3">
                          {sortedGoals.map((g) => {
                            const d = dday(g.deadline);
                            const pct = totalMin > 0 ? Math.round((g.min / totalMin) * 100) : 0;
                            const timeInfo = formatGoalTime(g.min);

                            return (
                              <div
                                key={g.id}
                                className="bg-[var(--card-soft)] p-4 rounded-xl border border-[var(--line)] flex items-center justify-between gap-4 hover:border-[var(--primary)]/30 hover:bg-[var(--card-soft)]/85 transition-all duration-300"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_8px_currentColor]"
                                    style={{ color: g.color, backgroundColor: g.color }}
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-[var(--text-color)] truncate text-sm flex items-center gap-2">
                                      {g.name}
                                      {d !== null && (
                                        <span className="mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-color)] text-[var(--red)] border border-[var(--line)]">
                                          D-{d}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-[var(--sub-color)] mt-1 flex items-center gap-1.5">
                                      <span>투입 비중</span>
                                      <span className="mono font-bold text-[var(--primary)] bg-[var(--primary-dim)] px-1.5 py-0.5 rounded">
                                        {pct}%
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className="font-extrabold text-[var(--text-color)] text-sm tracking-tight">
                                    {timeInfo.formatted}
                                  </div>
                                  <div className="mono text-[10px] sm:text-xs text-[var(--sub-color)] font-semibold mt-0.5 tracking-wider">
                                    {timeInfo.literal}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 수행 이력 캘린더 */}
                <div className="rounded-2xl p-4 sm:p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2">📅 수행 이력 캘린더</div>
                    <div className="flex items-center justify-between sm:justify-start gap-4 bg-[var(--card-soft)] rounded-lg px-2.5 py-1.5 border border-[var(--line)] w-full sm:w-auto">
                      <button onClick={() => { if (calMonth === 0) { setCalYear(calYear - 1); setCalMonth(11); } else setCalMonth(calMonth - 1); }} className="p-1 hover:text-[var(--primary)] transition-colors text-sm">◀</button>
                      <span className="mono font-bold w-20 text-center text-[var(--text-color)] text-sm">{calYear}.{String(calMonth + 1).padStart(2, '0')}</span>
                      <button onClick={() => { if (calMonth === 11) { setCalYear(calYear + 1); setCalMonth(0); } else setCalMonth(calMonth + 1); }} className="p-1 hover:text-[var(--primary)] transition-colors text-sm">▶</button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center mb-2">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                      <div key={d} className="text-[9px] sm:text-[10px] text-[#8B93A7] uppercase tracking-wider font-bold">{d}</div>
                    ))}
                  </div>
                  
                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {(() => {
                      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
                      const firstDay = new Date(calYear, calMonth, 1).getDay();
                      const cells = [];
                      for (let i = 0; i < firstDay; i++) {
                        cells.push(<div key={`empty-${i}`} className="h-10"></div>);
                      }
                      for (let i = 1; i <= daysInMonth; i++) {
                        const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
                        const d = days[dateStr];
                        let bg = "var(--card-soft)";
                        let border = "var(--line)";
                        let text = "var(--sub-color)";
                        if (d && d.quests && d.quests.length > 0) {
                          const doneCount = d.quests.filter(q => q.done).length;
                          const rate = doneCount / d.quests.length;
                          if (rate === 1) {
                            bg = "rgba(0, 208, 132, 0.08)"; // perfect (green)
                            border = "var(--green)";
                            text = "var(--green)";
                          } else if (rate > 0) {
                            bg = "rgba(49, 130, 246, 0.08)"; // partial (blue)
                            border = "var(--primary)";
                            text = "var(--primary)";
                          } else {
                            bg = "rgba(255, 77, 91, 0.08)"; // 0 done (red)
                            border = "var(--red)";
                            text = "var(--red)";
                          }
                        }
                        
                        const isSelected = selectedCalDate === dateStr;
                        if (isSelected) {
                          border = "var(--text-color)";
                        }
                        
                        cells.push(
                          <button
                            key={dateStr}
                            onClick={() => setSelectedCalDate(selectedCalDate === dateStr ? null : dateStr)}
                            className="h-8 sm:h-10 rounded-lg border flex items-center justify-center mono text-xs sm:text-sm font-bold transition-all hover:opacity-80"
                            style={{ background: bg, borderColor: border, color: text }}
                          >
                            {i}
                          </button>
                        );
                      }
                      return cells;
                    })()}
                  </div>

                  {selectedCalDate && (
                    <div className="mt-6 bg-[var(--card-soft)] p-4 rounded-xl border border-[var(--line)] flex flex-col gap-3 transition-all">
                      {(() => {
                        const d = days[selectedCalDate];
                        if (!d || !d.quests || d.quests.length === 0) {
                          return <div className="text-sm text-[var(--sub-color)] italic text-center">선택한 날짜({selectedCalDate})에 수행한 퀘스트가 없습니다.</div>;
                        }
                        const completed = d.quests.filter(q => q.done);
                        const perfectBonus = completed.length === d.quests.length && d.quests.length > 0 ? 10 : 0;
                        const totalMinutes = completed.reduce((s, q) => s + q.minutes, 0);
                        const completionRate = d.quests.length > 0 ? Math.round((completed.length / d.quests.length) * 100) : 0;
                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <div className="font-bold text-[var(--text-color)] mono text-sm flex items-center gap-2">
                                {selectedCalDate}
                                {perfectBonus > 0 && <span className="text-[10px] bg-[var(--green)] text-white px-1.5 py-0.5 rounded tracking-tight font-bold">전체 완수</span>}
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-color)] border border-[var(--line)] mono" style={{ color: completed.length === d.quests.length && d.quests.length > 0 ? 'var(--primary)' : 'var(--sub-color)' }}>
                                  {completed.length} / {d.quests.length} 완료
                                </div>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-2 mt-2">
                              <div className="bg-[var(--bg-color)] p-3 rounded-lg border border-[var(--line)] flex flex-col items-center justify-center">
                                <div className="text-[10px] text-[var(--sub-color)] uppercase tracking-tight mb-1 font-semibold">총 수련 시간</div>
                                <div className="text-base font-extrabold text-[var(--primary)] mono">{totalMinutes}분</div>
                              </div>
                              <div className="bg-[var(--bg-color)] p-3 rounded-lg border border-[var(--line)] flex flex-col items-center justify-center">
                                <div className="text-[10px] text-[var(--sub-color)] uppercase tracking-tight mb-1 font-semibold">수련 달성률</div>
                                <div className="text-base font-extrabold text-[var(--green)] mono">{completionRate}%</div>
                              </div>
                            </div>

                            {completed.length > 0 ? (() => {
                              const completedByGoal: { [goalId: string]: { goalName: string; color: string; quests: Quest[] } } = {};

                              completed.forEach(q => {
                                const goal = goals.find(g => g.id === q.goalId);
                                const gid = q.goalId || "unassigned";
                                const gname = goal ? goal.name : "기타 및 삭제된 목표";
                                const gcolor = goal ? goal.color : (q.color || "#8B93A7");
                                
                                if (!completedByGoal[gid]) {
                                  completedByGoal[gid] = {
                                    goalName: gname,
                                    color: gcolor,
                                    quests: []
                                  };
                                }
                                completedByGoal[gid].quests.push(q);
                              });

                              return (
                                <div className="flex flex-col gap-3 mt-1 border-t border-[var(--line)] pt-3 text-left">
                                  {Object.entries(completedByGoal).map(([gid, group]) => {
                                    const groupMinutes = group.quests.reduce((sum, q) => sum + q.minutes, 0);
                                    return (
                                      <div key={gid} className="bg-[var(--bg-color)]/60 p-3 rounded-xl border border-[var(--line)]/40">
                                        <div className="flex items-center justify-between border-b border-[var(--line)]/30 pb-2 mb-2">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <span className="w-2 h-2 rounded-full shrink-0 shadow-[0_0_6px_currentColor]" style={{ color: group.color, backgroundColor: group.color }}></span>
                                            <span className="font-bold text-xs text-[var(--text-color)] truncate">{group.goalName}</span>
                                          </div>
                                          <span className="mono text-[10px] font-bold text-[var(--primary)] bg-[var(--primary)]/10 px-1.5 py-0.5 rounded shrink-0">
                                            {groupMinutes}분 수련 완료
                                          </span>
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                          {group.quests.map(q => (
                                            <div key={q.id} className="text-xs text-[var(--sub-color)] flex items-center justify-between pl-3 gap-2">
                                              <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-[var(--sub-color)] select-none text-[10px]">●</span>
                                                <span className="font-semibold text-[var(--text-color)] line-clamp-1">{q.name}</span>
                                              </div>
                                              <span className="opacity-70 shrink-0 mono text-[11px] text-[var(--sub-color)]">{q.minutes}분</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })() : (
                              <div className="text-xs text-[var(--red)] mt-1 opacity-70 border-t border-[var(--line)] pt-3 font-bold">
                                완료한 할일이 없습니다.
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            )}



            {/* 목표 관리 (goals tab) */}
            {tab === "goals" && (
              <div className="w-full flex flex-col gap-6">
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2 mb-2">🎯 장기 프로젝트 및 목표 수립</div>
                  <p className="text-xs text-[var(--sub-color)] mb-4">
                    AI 생산성 코치에게 장기 성과 목표와 핵심 지표를 전송하세요. 코치가 매일 여러분의 목표에 부합하는 일일 과제(WOD)로 스마트하게 세분화해 줍니다. (예: 어학 마스터, 포트폴리오 기획)
                  </p>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1.5">목표 이름</label>
                      <div className="flex items-center gap-2">
                        <input value={goalName} onChange={(e) => setGoalName(e.target.value)}
                          placeholder="목표 (예: 코딩 테스트 합격하기)"
                          className="flex-1 px-4 py-3 rounded-xl text-sm bg-[var(--card-soft)] text-[var(--text-color)] border border-[var(--line)]" />
                        <div className="flex items-center bg-[var(--card-soft)] border border-[var(--line)] rounded-xl px-3 py-3 gap-1">
                          {[1, 2, 3].map((star) => (
                            <button key={star} onClick={() => setGoalStars(goalStars === star ? 0 : star)} className={`text-lg transition-colors ${goalStars >= star ? "text-[var(--primary)]" : "text-[var(--line)]"} hover:scale-110`} title="중요도">
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1.5">달성 마감 기한</label>
                        <input type="date" value={goalDeadline} onChange={(e) => setGoalDeadline(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl text-sm mono bg-[var(--card-soft)] text-[var(--text-color)] border border-[var(--line)]" style={{ colorScheme: theme }} />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1.5">현재 진행 상태 / 메모</label>
                        <input value={goalNote} onChange={(e) => setGoalNote(e.target.value)}
                          placeholder="예: 실전 모의고사 풀이 단계"
                          className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--card-soft)] text-[var(--text-color)] border border-[var(--line)]" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1.5">가이드에게 전하는 상세 요청사항</label>
                      <textarea value={goalGuideRequest} onChange={(e) => setGoalGuideRequest(e.target.value)}
                        placeholder="가이드가 오늘의 WOD 할일을 쪼갤 때 적극 반영할 지침을 적어주십시오. (예: 주말에는 복습 위주, 실습 과제는 하루 최대 1개만 제안 요망, 필요한 정보 검색 가이드 등)"
                        rows={3}
                        className="w-full px-4 py-3 rounded-xl text-sm bg-[var(--card-soft)] text-[var(--text-color)] border border-[var(--line)] focus:border-[var(--primary)] focus:outline-none transition-colors resize-none" />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1.5">목표 타입 (수련 패턴)</label>
                      <div className="grid grid-cols-3 gap-2">
                        <button 
                          onClick={() => setGoalType("auto")} 
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${goalType === "auto" ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--card-soft)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                        >
                          <span className="text-sm">🪄</span>
                          <span>자동 감지</span>
                        </button>
                        <button 
                          onClick={() => setGoalType("milestone")} 
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${goalType === "milestone" ? "bg-[var(--primary)] text-white border-[var(--primary)]" : "bg-[var(--card-soft)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                        >
                          <span className="text-sm">📈</span>
                          <span>마일스톤형</span>
                        </button>
                        <button 
                          onClick={() => setGoalType("habit")} 
                          className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${goalType === "habit" ? "bg-[var(--green)] text-white border-[var(--green)]" : "bg-[var(--card-soft)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                        >
                          <span className="text-sm">🔁</span>
                          <span>습관형</span>
                        </button>
                      </div>
                      <div className="text-[11px] text-[var(--sub-color)] mt-1.5 leading-relaxed">
                        {goalType === "auto" && "💡 가이드가 목표 이름과 기한 여부를 분석해 최적의 형태로 자동 설계합니다."}
                        {goalType === "milestone" && "📈 시험, 기획 등 순차적으로 전진하며 단계를 밟아가야 하는 목표에 추천합니다."}
                        {goalType === "habit" && "🔁 운동, 공부 등 무리 없이 매일 일정한 템포로 지속해야 하는 일과에 추천합니다."}
                      </div>
                    </div>

                    <button onClick={addGoal} className="w-full py-3.5 rounded-xl text-sm font-bold bg-[var(--primary)] text-white hover:opacity-95 transition-all shadow-sm">
                      목표 추가하기
                    </button>
                  </div>
                </div>

                {/* 기존 목표 리스트 */}
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="text-sm font-bold text-[var(--text-color)] tracking-tight mb-4">현재 활성화된 원정 목표 리스트</div>
                  {goals.filter(g => g.status !== "completed" && g.status !== "failed").length === 0 ? (
                    <div className="text-sm text-[var(--sub-color)] italic text-center p-6 bg-[var(--card-soft)] rounded-xl border border-[var(--line)]">
                      수립된 활성 목표가 없습니다. 위의 폼에서 새 목표를 만들어주십시오.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {goals.filter(g => g.status !== "completed" && g.status !== "failed").map((g) => {
                        const d = dday(g.deadline);
                        const isDeadlinePassed = g.deadline && d !== null && d <= 0;
                        
                        if (editingGoalId === g.id) {
                          return (
                            <div key={g.id} className="rounded-xl p-4 bg-[var(--card)] border border-[var(--primary)] flex flex-col gap-3 shadow-lg">
                              <div className="flex gap-2">
                                <input value={editGoalName} onChange={(e) => setEditGoalName(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-lg text-sm bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)]" placeholder="목표 이름" />
                                <div className="flex items-center bg-[var(--bg-color)] border border-[var(--line)] rounded-lg px-2 py-1 gap-1">
                                  {[1, 2, 3].map((star) => (
                                    <button key={star} onClick={() => setEditGoalStars(editGoalStars === star ? 0 : star)} className={`text-sm transition-colors ${editGoalStars >= star ? "text-[var(--primary)]" : "text-[var(--line)]"}`}>
                                      ★
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <input type="date" value={editGoalDeadline} onChange={(e) => setEditGoalDeadline(e.target.value)}
                                  className="w-1/3 px-3 py-2 rounded-lg text-xs mono bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)]" style={{ colorScheme: isDark ? "dark" : "light" }} />
                                <input value={editGoalNote} onChange={(e) => setEditGoalNote(e.target.value)}
                                  className="flex-1 px-3 py-2 rounded-lg text-xs bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)]" placeholder="현재 상태 메모" />
                              </div>
                              <div>
                                <textarea value={editGoalGuideRequest} onChange={(e) => setEditGoalGuideRequest(e.target.value)}
                                  placeholder="가이드에게 전하는 상세 요청사항"
                                  rows={2}
                                  className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)] focus:border-[var(--primary)] focus:outline-none transition-colors resize-none" />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">목표 타입 (수련 패턴)</label>
                                <div className="grid grid-cols-3 gap-1.5">
                                  <button 
                                    onClick={() => setEditGoalType("auto")} 
                                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${editGoalType === "auto" ? "bg-[var(--primary)] text-[var(--card)] border-[var(--primary)]" : "bg-[var(--bg-color)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                                  >
                                    🪄 자동
                                  </button>
                                  <button 
                                    onClick={() => setEditGoalType("milestone")} 
                                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${editGoalType === "milestone" ? "bg-[var(--primary)] text-[var(--card)] border-[var(--primary)]" : "bg-[var(--bg-color)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                                  >
                                    📈 마일스톤
                                  </button>
                                  <button 
                                    onClick={() => setEditGoalType("habit")} 
                                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${editGoalType === "habit" ? "bg-[var(--primary)] text-[var(--card)] border-[var(--primary)]" : "bg-[var(--bg-color)] text-[var(--sub-color)] border-[var(--line)] hover:bg-[var(--line)]"}`}
                                  >
                                    🔁 습관형
                                  </button>
                                </div>
                              </div>
                              <div className="flex gap-2 mt-1">
                                <button onClick={() => saveEditGoal(g.id)} className="flex-1 py-2 rounded-lg text-xs font-bold bg-[var(--primary)] text-[var(--card)] hover:brightness-110">
                                  저장
                                </button>
                                <button onClick={() => setEditingGoalId(null)} className="px-4 py-2 rounded-lg text-xs text-[var(--sub-color)] border border-[var(--line)] hover:bg-[var(--line)] transition-colors">
                                  취소
                                </button>
                              </div>
                            </div>
                          );
                        }
                        
                        return (
                          <div key={g.id} className={`rounded-xl p-4 flex flex-col gap-3 bg-[var(--card-soft)] border transition-all hover:-translate-y-0.5 ${isDeadlinePassed ? "border-[var(--red)] shadow-[0_0_15px_rgba(255,77,91,0.1)] animate-[pulse_3s_infinite]" : "border-[var(--line)]"}`}>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                              <div className="flex items-center gap-3">
                                <div className="w-3.5 h-3.5 rounded-full shrink-0 animate-pulse" style={{ background: g.color }} />
                                <div>
                                  <div className="font-bold text-sm text-[var(--text-color)] flex items-center flex-wrap gap-1.5">
                                    <span>{g.name}</span>
                                    {g.stars && g.stars > 0 ? <span className="text-[var(--primary)] text-xs">{"★".repeat(g.stars)}</span> : null}
                                    {g.type === "milestone" && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--primary-dim)] text-[var(--primary)] border border-[var(--primary)]/20">📈 마일스톤형</span>}
                                    {g.type === "habit" && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--green)]/10 text-[var(--green)] border border-[var(--green)]/20">🔁 습관형</span>}
                                    {(g.type === "auto" || !g.type) && <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20">🪄 자동감지</span>}
                                  </div>
                                  <div className="mono text-xs text-[var(--sub-color)] mt-1">
                                    {g.deadline ? `${g.deadline} (D-${d})` : "기한 없음"}{g.note ? ` · ${g.note}` : ""}
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex flex-wrap gap-2 self-stretch sm:self-auto justify-end">
                                <div className="flex gap-1.5">
                                  <button onClick={() => completeGoal(g.id, true)} className="text-xs px-2.5 py-1.5 rounded-lg font-bold bg-[var(--green)]/10 hover:bg-[var(--green)] text-[var(--green)] hover:text-white border border-[var(--green)]/30 transition-all cursor-pointer flex items-center gap-1" title="목표 성공 완료 및 명예 아카이빙">
                                    <span>🏆 성공</span>
                                  </button>
                                  <button onClick={() => completeGoal(g.id, false)} className="text-xs px-2.5 py-1.5 rounded-lg font-bold bg-[var(--red)]/10 hover:bg-[var(--red)] text-[var(--red)] hover:text-white border border-[var(--red)]/30 transition-all cursor-pointer flex items-center gap-1" title="목표 종결 처리">
                                    <span>💀 종결</span>
                                  </button>
                                </div>
                                <div className="flex gap-1.5">
                                  <button onClick={() => {
                                    setEditingGoalId(g.id);
                                    setEditGoalName(g.name);
                                    setEditGoalDeadline(g.deadline || "");
                                    setEditGoalNote(g.note || "");
                                    setEditGoalStars(g.stars || 0);
                                    setEditGoalGuideRequest(g.guideRequest || "");
                                    setEditGoalType(g.type || "auto");
                                  }} className="text-xs px-2.5 py-1.5 rounded-lg text-[var(--primary)] hover:bg-[var(--primary)]/15 border border-[var(--primary)]/30 transition-colors bg-transparent cursor-pointer font-bold">
                                    수정
                                  </button>
                                  <button onClick={() => removeGoal(g.id)} className="text-xs px-2.5 py-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 border border-[var(--red)]/30 transition-colors bg-transparent cursor-pointer font-bold">
                                    삭제
                                  </button>
                                </div>
                              </div>
                            </div>
                            
                            {g.guideRequest && (
                              <div className="text-xs text-[var(--primary)] bg-[var(--primary-dim)] border border-[var(--primary)]/10 rounded-lg px-3 py-1.5 flex items-start gap-1.5 font-semibold">
                                <span className="shrink-0">✉️</span>
                                <span>{g.guideRequest}</span>
                              </div>
                            )}

                            {isDeadlinePassed && (
                              <div className="p-3 rounded-lg bg-[var(--red)]/10 border border-[var(--red)]/20 flex flex-col sm:flex-row items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm">⚠️</span>
                                  <div className="text-xs">
                                    <p className="font-bold text-[var(--red)]">목표의 기한이 도래했습니다!</p>
                                    <p className="text-[var(--sub-color)] text-[10px] mt-0.5">원정의 달성 결과를 결정하여 아카이브로 보내주십시오.</p>
                                  </div>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                  <button onClick={() => completeGoal(g.id, true)} className="text-[11px] font-bold px-3 py-1.5 rounded bg-[var(--green)] text-white hover:brightness-110 transition-all cursor-pointer">
                                    🏆 성공 완료
                                  </button>
                                  <button onClick={() => completeGoal(g.id, false)} className="text-[11px] font-bold px-3 py-1.5 rounded bg-[var(--red)] text-white hover:brightness-110 transition-all cursor-pointer">
                                    💀 종결 처리
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 🏆 성취 보드 & 목표 아카이브 */}
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2 mb-2">🏆 성취 보드 & 목표 아카이브</div>
                  <p className="text-xs text-[var(--sub-color)] mb-4">
                    완료되거나 달성 완료된 장기 프로젝트들의 아카이브 공간입니다. 플래너님이 축적한 시간과 노력이 완벽하게 기록됩니다.
                  </p>

                  {goals.filter(g => g.status === "completed" || g.status === "failed").length === 0 ? (
                    <div className="text-sm text-[var(--sub-color)] italic text-center p-6 bg-[var(--card-soft)] rounded-xl border border-[var(--line)]">
                      아직 아카이브된 프로젝트가 없습니다. 오늘의 실천을 바탕으로 첫 프로젝트 목표를 달성해 보세요! 🚀
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {goals.filter(g => g.status === "completed" || g.status === "failed").map((g) => {
                        const totalMin = totalMinutesOf(g.id);
                        const isCompleted = g.status === "completed";
                        
                        return (
                          <div key={g.id} className={`rounded-xl p-4 border flex flex-col justify-between gap-3 transition-all ${
                            isCompleted 
                              ? "bg-[var(--card-soft)] border-[var(--green)]/30 shadow-sm" 
                              : "bg-[var(--card-soft)]/50 border-[var(--line)] opacity-75"
                          }`}>
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  isCompleted ? "bg-[var(--green)]/10 text-[var(--green)]" : "bg-[var(--sub-color)]/10 text-[var(--sub-color)]"
                                }`}>
                                  {isCompleted ? "🏆 성공 달성" : "💀 종결됨"}
                                </span>
                                <div className="flex gap-1.5">
                                  <button onClick={() => reactivateGoal(g.id)} className="text-[10px] px-2 py-1 rounded bg-[var(--primary)]/10 hover:bg-[var(--primary)] text-[var(--primary)] hover:text-white transition-all cursor-pointer font-bold">
                                    재활성화
                                  </button>
                                  <button onClick={() => removeGoal(g.id)} className="text-[10px] px-2 py-1 rounded bg-[var(--red)]/10 hover:bg-[var(--red)] text-[var(--red)] hover:text-white transition-all cursor-pointer font-bold">
                                    영구삭제
                                  </button>
                                </div>
                              </div>
                              
                              <div className="mt-2">
                                <div className="font-bold text-sm text-[var(--text-color)] flex items-center gap-1.5">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse" style={{ background: g.color }} />
                                  <span>{g.name}</span>
                                </div>
                                {g.note && <div className="text-xs text-[var(--sub-color)] mt-1 italic">“{g.note}”</div>}
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-[var(--line)] flex items-center justify-between text-xs">
                              <span className="text-[var(--sub-color)]">누적 단련 시간</span>
                              <span className="font-bold text-[var(--primary)] mono">⏱️ {totalMin}분</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 수련 가능 시간 설정 */}
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)]">
                  <div className="text-sm font-bold text-[var(--text-color)] tracking-tight mb-4">하루 수련 시간 설정 (전체 목표 시간 상한)</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center gap-4 bg-[var(--card-soft)] p-4 rounded-xl border border-[var(--line)]">
                      <span className="text-sm text-[var(--sub-color)] flex-1">평일 (월~금)</span>
                      <input 
                        type="text" 
                        pattern="\d*"
                        inputMode="numeric"
                        value={weekdayMin}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setWeekdayMin(Number(val) || 0);
                        }}
                        className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)]" 
                      />
                      <span className="text-sm text-[var(--sub-color)]">분</span>
                    </div>
                    <div className="flex items-center gap-4 bg-[var(--card-soft)] p-4 rounded-xl border border-[var(--line)]">
                      <span className="text-sm text-[var(--sub-color)] flex-1">주말 (토~일)</span>
                      <input 
                        type="text" 
                        pattern="\d*"
                        inputMode="numeric"
                        value={weekendMin}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setWeekendMin(Number(val) || 0);
                        }}
                        className="w-20 px-3 py-2 rounded-lg text-sm mono text-center bg-[var(--bg-color)] text-[var(--text-color)] border border-[var(--line)]" 
                      />
                      <span className="text-sm text-[var(--sub-color)]">분</span>
                    </div>
                  </div>
                </div>

                {/* 처음부터 다시 시작하기 (Zero-base Reset) */}
                <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--red)]/20 flex flex-col md:flex-row md:items-center justify-between gap-4 mt-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--red)] uppercase tracking-tight mb-1">⚠️ 초기화 및 데이터 리셋</div>
                    <p className="text-xs text-[var(--sub-color)] leading-relaxed">
                      모든 수립 목표, 수련 기록, 실천 통계를 포함한 <strong className="text-[var(--text-color)] font-extrabold">모든 데이터를 영구 삭제</strong>하고 처음부터 다시 시작합니다. 이 작업은 되돌릴 수 없습니다.
                    </p>
                  </div>
                  <button 
                    onClick={() => { setShowResetConfirmModal(true); play("click"); }} 
                    className="shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold text-[var(--red)] hover:text-white bg-[var(--red)]/10 hover:bg-[var(--red)] border border-[var(--red)]/30 hover:border-[var(--red)] transition-all cursor-pointer"
                  >
                    처음부터 다시 시작하기
                  </button>
                </div>

              </div>
            )}

            {/* 보관소 (archive tab) */}
            {tab === "archive" && (() => {
              const filteredList = archivedQuests.filter((item) => {
                if (archiveFilter === "completed") return item.quest.done;
                if (archiveFilter === "pending") return !item.quest.done;
                return true;
              });

              const itemsPerPage = 5;
              const totalItems = filteredList.length;
              const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
              const currentPage = Math.min(Math.max(archivePage, 1), totalPages);
              const startIndex = (currentPage - 1) * itemsPerPage;
              const paginatedItems = filteredList.slice(startIndex, startIndex + itemsPerPage);

              const countAll = archivedQuests.length;
              const countCompleted = archivedQuests.filter(q => q.quest.done).length;
              const countPending = archivedQuests.filter(q => !q.quest.done).length;

              return (
                <div className="w-full flex flex-col gap-6">
                  <div className="rounded-2xl p-6 bg-[var(--card)] border border-[var(--line)] shadow-sm">
                    <div className="disp text-base font-bold text-[var(--text-color)] flex items-center gap-2 mb-2">🏛️ 수련 보관소</div>
                    <p className="text-xs text-[var(--sub-color)] mb-5">
                      과거의 모든 수련(WOD) 기록을 보관하는 곳입니다. 완료 여부에 상관없이 모든 기록이 안전하게 정렬되어 있으며, 각 과제명을 클릭하면 상세한 맞춤 코칭 내용 및 연결 목표를 확인하고 YouTube 추천 영상 등의 첨부 링크를 바로 확인할 수 있습니다.
                    </p>

                    {/* Filter Segmented Control */}
                    <div className="flex bg-[var(--card-soft)] p-1 rounded-xl border border-[var(--line)] mb-5 gap-1 max-w-md">
                      {[
                        { key: "all", label: "전체", count: countAll },
                        { key: "completed", label: "완료", count: countCompleted },
                        { key: "pending", label: "미완료", count: countPending }
                      ].map((f) => (
                        <button
                          key={f.key}
                          onClick={() => {
                            setArchiveFilter(f.key as any);
                            setArchivePage(1);
                            play("click");
                          }}
                          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            archiveFilter === f.key
                              ? "bg-[var(--primary)] text-white shadow-sm"
                              : "text-[var(--sub-color)] hover:text-[var(--text-color)] hover:bg-[var(--line)]/30"
                          }`}
                        >
                          <span>{f.label}</span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            archiveFilter === f.key ? "bg-white/25 text-white" : "bg-[var(--line)] text-[var(--sub-color)]"
                          }`}>
                            {f.count}
                          </span>
                        </button>
                      ))}
                    </div>

                    {totalItems === 0 ? (
                      <div className="w-full border border-[var(--line)] rounded-2xl bg-gradient-to-b from-[var(--card)] to-[var(--bg-color)] p-8 flex flex-col items-center justify-center text-center py-12">
                        <div className="text-4xl mb-3 animate-bounce">✨</div>
                        <h3 className="text-base font-extrabold text-[var(--text-color)] mb-1">보관된 기록이 없습니다</h3>
                        <p className="text-xs text-[var(--sub-color)] max-w-xs">
                          해당 조건의 수련 기록이 없습니다. 꾸준히 활동하여 기록을 남겨보세요!
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {paginatedItems.map(({ date, quest: q }) => {
                          const uniqueKey = `${date}_${q.id}`;
                          const isExpanded = !!expandedQuests[uniqueKey];
                          const goal = goals.find((g) => g.id === q.goalId);
                          const actInfo = ACTIONS[q.action] || { icon: "📝", label: "일반 실천", sound: "click" };
                          
                          return (
                            <div key={uniqueKey} className={`border border-[var(--line)] rounded-xl overflow-hidden bg-[var(--card)] transition-all ${
                              q.done ? "border-l-4 border-l-[var(--green)]" : "border-l-4 border-l-[var(--red)]"
                            }`}>
                              {/* Quest Title Header - Clickable to toggle detailed view */}
                              <button
                                onClick={() => { toggleQuestExpand(uniqueKey); play("click"); }}
                                className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 bg-[var(--card-soft)]/50 hover:bg-[var(--line)]/20 transition-all cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="text-xs font-bold text-[var(--sub-color)] shrink-0 mono">
                                    {date.replace(/-/g, ".")}
                                  </span>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-base shrink-0">{actInfo.icon}</span>
                                    <span className={`font-extrabold text-sm text-[var(--text-color)] truncate ${q.done ? "line-through opacity-60" : ""}`}>
                                      {q.name}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  {q.done ? (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--green)]/10 text-[var(--green)]">
                                      완료
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--red)]/10 text-[var(--red)]">
                                      미완료
                                    </span>
                                  )}
                                  <span className="text-xs text-[var(--sub-color)]">
                                    {isExpanded ? "▲" : "▼"}
                                  </span>
                                </div>
                              </button>

                              {/* Quest Detailed Content - Conditionally Rendered */}
                              {isExpanded && (
                                <div className="p-4 bg-[var(--card)] border-t border-[var(--line)] text-xs space-y-3.5 text-[var(--text-color)] animate-fade-in">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-3 border-b border-[var(--line)]/40">
                                    <div>
                                      <span className="block font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">🎯 연계 목표</span>
                                      <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: q.color || "var(--primary)" }}></span>
                                        <span className="font-extrabold text-[var(--text-color)]">
                                          {goal ? goal.name : "일반 수련 목표"}
                                        </span>
                                      </div>
                                    </div>
                                    <div>
                                      <span className="block font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">⏱️ 권장 수련 시간</span>
                                      <span className="font-extrabold text-[var(--text-color)] mono">{q.minutes}분</span>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-3 border-b border-[var(--line)]/40">
                                    <div>
                                      <span className="block font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">🏷️ 수련 행동 종류</span>
                                      <span className="font-extrabold text-[var(--text-color)]">
                                        {actInfo.label} ({actInfo.icon})
                                      </span>
                                    </div>
                                    <div>
                                      <span className="block font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">📅 생성 날짜</span>
                                      <span className="font-extrabold text-[var(--text-color)]">
                                        {date.replace(/(\d{4})-(\d{2})-(\d{2})/, "$1년 $2월 $3일")}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="bg-[var(--card-soft)] p-3 rounded-xl border border-[var(--line)] leading-relaxed">
                                    <span className="block font-bold text-[var(--primary)] mb-1">🧑‍🏫 코치의 맞춤 설계 조언</span>
                                    <div className="text-[var(--text-color)] opacity-90 leading-relaxed italic">
                                      {renderTextWithLinks(q.reason || "이 수련 과제는 일일 성과 향상을 돕기 위해 생성되었습니다.")}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-[var(--line)] mt-6 pt-4">
                        <button
                          disabled={currentPage === 1}
                          onClick={() => {
                            setArchivePage(currentPage - 1);
                            play("click");
                          }}
                          className="px-3.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card-soft)] text-xs font-extrabold text-[var(--text-color)] hover:bg-[var(--line)]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          ◀ 이전
                        </button>
                        <div className="text-xs font-bold text-[var(--text-color)]">
                          <span className="text-[var(--primary)]">{currentPage}</span> / {totalPages} 페이지
                        </div>
                        <button
                          disabled={currentPage === totalPages}
                          onClick={() => {
                            setArchivePage(currentPage + 1);
                            play("click");
                          }}
                          className="px-3.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card-soft)] text-xs font-extrabold text-[var(--text-color)] hover:bg-[var(--line)]/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                          다음 ▶
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Right Column: Productivity Stats (Today tab only) */}
          {tab === "today" && (
            <aside className="w-full lg:w-80 bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 flex flex-col gap-6 shrink-0 shadow-lg">
              
              {/* Cumulative Stats (전적) */}
              <div>
                <div className="text-xs uppercase text-[var(--sub-color)] tracking-widest font-bold mb-3 px-1">실천 전적 통계</div>
                <div className="space-y-3 bg-[var(--card-soft)] p-4 rounded-xl border border-[var(--line)]">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--sub-color)]">🔥 WOD 완수일수</span>
                    <span className="font-bold text-[var(--green)] mono">{allTimeWodCompletes}일</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--sub-color)]">⚔️ 완료한 할일</span>
                    <span className="font-bold text-[var(--primary)] mono">{allTimeCompletedQuests}개</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[var(--sub-color)]">🎯 수련 성공률</span>
                    <span className="font-bold text-[var(--primary)] mono">
                      {allTimeSuccessRate}% <span className="text-xs text-[var(--sub-color)] font-normal">({allTimeCompletedQuests}/{allTimeTotalQuests})</span>
                    </span>
                  </div>
                </div>
              </div>

            </aside>
          )}

        </div>
      </div>

      {showQuestTransitionModal && pendingStartQuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => { setShowQuestTransitionModal(false); setPendingStartQuest(null); }}>
          <div className="relative w-full max-w-md bg-[var(--card)] rounded-3xl p-6 md:p-8 border border-[var(--line)] flex flex-col items-center text-center shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--primary)]/10 to-transparent opacity-20 pointer-events-none"></div>
            
            <div className="w-16 h-16 rounded-full bg-[var(--primary-dim)] border border-[var(--primary)]/30 flex items-center justify-center text-3xl mb-4 text-[var(--primary)]">
              ⏱️
            </div>

            <h3 className="text-lg font-extrabold text-[var(--text-color)] flex items-center gap-1.5 mb-3 relative z-10">
              진행 중인 오늘의 할일이 있습니다.
            </h3>
            
            <p className="text-sm text-[var(--sub-color)] mb-6 relative z-10 leading-relaxed">
              진행도를 저장하고 새 할일을 시작하시겠습니까?
            </p>

            {/* Summary */}
            <div className="w-full bg-[var(--card-soft)] rounded-2xl p-4 border border-[var(--line)] mb-6 text-left space-y-2.5 text-xs">
              <div>
                <span className="text-[var(--sub-color)] block mb-0.5">현재 진행 중인 할일</span>
                <span className="text-[var(--red)] font-bold text-sm">
                  {(() => {
                    const activeQ = todayQuests.find(x => x.id === activeQuest);
                    return activeQ ? activeQ.name : "진행 중인 오늘의 할일";
                  })()}
                </span>
                <span className="text-[var(--sub-color)] block mt-1">
                  남은 시간: <span className="text-[var(--primary)] font-bold mono">{fmt(remaining)}</span> ({Math.max(1, Math.ceil(remaining / 60))}분 상당)
                </span>
              </div>
              <div className="border-t border-[var(--line)] pt-2.5">
                <span className="text-[var(--sub-color)] block mb-0.5">새로 시작할 할일</span>
                <span className="text-[var(--green)] font-bold text-sm">
                  {pendingStartQuest.name}
                </span>
                <span className="text-[var(--sub-color)] block mt-1">
                  설정 시간: <span className="text-[var(--primary)] font-bold mono">{pendingStartQuest.minutes}분</span>
                </span>
              </div>
            </div>

            {/* Options */}
            <div className="flex flex-col gap-2.5 w-full relative z-10">
              <button
                onClick={handleTransitionWithSave}
                className="w-full py-3 bg-[var(--primary)] hover:opacity-95 text-white font-bold rounded-xl transition-all shadow-sm text-xs cursor-pointer"
              >
                💾 진행도 저장하고 시작 ({Math.max(1, Math.ceil(remaining / 60))}분으로 변경 저장)
              </button>
              <button
                onClick={handleTransitionWithoutSave}
                className="w-full py-3 bg-[var(--card-soft)] hover:bg-[var(--line)] border border-[var(--line)] text-[var(--text-color)] font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                ⏳ 진행도 저장 없이 시작 (원래 {pendingStartQuest.minutes}분 상태 보존)
              </button>
              <button
                onClick={() => { setShowQuestTransitionModal(false); setPendingStartQuest(null); play("click"); }}
                className="w-full py-3 bg-transparent hover:bg-[var(--card-soft)] border border-[var(--line)] text-[var(--sub-color)] hover:text-[var(--text-color)] font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                ✕ 취소 (현재 할일 계속 진행)
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowResetConfirmModal(false)}>
          <div className="relative w-full max-w-sm bg-[var(--card)] rounded-3xl p-6 md:p-8 border border-[var(--red)]/30 flex flex-col items-center text-center shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--red)]/10 to-transparent opacity-20 pointer-events-none"></div>
            
            <div className="w-16 h-16 rounded-full bg-[var(--red)]/10 border border-[var(--red)]/30 flex items-center justify-center text-3xl mb-4 text-[var(--red)]">
              ⚠️
            </div>

            <h3 className="text-lg font-extrabold text-[var(--red)] flex items-center gap-1.5 mb-2 relative z-10">
              정말 처음부터 다시 시작하시겠습니까?
            </h3>
            
            <p className="text-xs text-[var(--sub-color)] mb-6 relative z-10 leading-relaxed">
              모든 원정 목표, 캐릭터 성장 데이터, 포인트, 획득한 아이템 도감 및 수련 기록이 <span className="text-[var(--red)] font-bold">영구적으로 삭제</span>되며, 복구할 수 없습니다. 
              <br /><br />
              처음 이 서비스를 사용하는 것처럼 완전히 깨끗한 상태(zero-base)에서 새로 모험을 시작하시겠습니까?
            </p>

            {/* Action controls */}
            <div className="flex gap-3 w-full relative z-10">
              <button
                onClick={() => { setShowResetConfirmModal(false); play("click"); }}
                className="flex-1 py-3 bg-[var(--card-soft)] hover:bg-[var(--line)] border border-[var(--line)] text-[var(--sub-color)] hover:text-[var(--text-color)] font-bold rounded-xl transition-all text-xs cursor-pointer"
              >
                취소 (모험 계속하기)
              </button>
              <button
                onClick={() => {
                  setShowResetConfirmModal(false);
                  play("penalty");
                  resetAllData();
                }}
                className="flex-1 py-3 bg-[var(--red)] hover:opacity-95 text-white font-bold rounded-xl transition-all shadow-sm text-xs cursor-pointer"
              >
                네, 삭제 후 리셋
              </button>
            </div>
          </div>
        </div>
      )}





      {showHootyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowHootyModal(false)}>
          <div className="relative w-full max-w-md bg-[var(--card)] rounded-3xl p-6 border border-[var(--line)] flex flex-col shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Retro Ribbon Header */}
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-[var(--line)]">
              <h3 className="text-sm font-extrabold text-[var(--text-color)] tracking-tight flex items-center gap-2">
                <span>🦉</span> 전령 올빼미 '호티(Hooty)'의 편지 배달
              </h3>
              <button 
                onClick={() => setShowHootyModal(false)} 
                className="text-[var(--sub-color)] hover:text-[var(--text-color)] text-lg font-bold w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--card-soft)] transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* RPG Dialogue Box style */}
            <div className="flex flex-col gap-4">
              <div className="bg-[var(--card-soft)] border border-[var(--line)] rounded-2xl p-4 flex gap-4 items-start relative">
                {/* Pixel/ASCII Owl portrait with glowing effect */}
                <div className="w-16 h-16 rounded-2xl bg-[var(--bg-color)] border border-[var(--primary)]/30 flex flex-col items-center justify-center font-mono text-3xl relative select-none shrink-0 shadow-sm">
                  <span>🦉</span>
                  <span className="absolute -bottom-2 bg-[var(--primary)] text-white text-[9px] font-black px-1.5 py-0.5 rounded leading-none border border-[var(--line)]">
                    HOOTY
                  </span>
                </div>

                {/* Speech Bubble */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="text-[10px] font-bold text-[var(--sub-color)] uppercase tracking-wider mb-1">AI Coach Assistant (Hooty)</div>
                  <div className="text-[13px] text-[var(--text-color)] leading-relaxed font-medium">
                    {tempNotifyEnabled ? (
                      <span>"구구! 매일 <span className="text-[var(--primary)] font-extrabold underline underline-offset-2">{tempNotifyTime}</span> 정각에 오늘 성취를 위한 WOD 배달 알림을 전송하겠다구구! 📜✨"</span>
                    ) : (
                      <span>"꾸우-! 플래너님, 오늘의 생산성 계획 알림(WOD)을 매일 몇 시에 예약 발송해 드릴까요? 시스템 알림 권한을 허용해 주시면 정각에 신속하게 배달하겠다구구!"</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Setting details */}
              <div className="bg-[var(--card-soft)]/50 border border-[var(--line)] rounded-2xl p-4 flex flex-col gap-4">
                {/* Activation state */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--text-color)] font-bold flex items-center gap-1.5">
                    📬 일일 WOD 알림 활성화
                  </span>
                  <button
                    onClick={() => {
                      if (!tempNotifyEnabled) {
                        if (!("Notification" in window)) {
                          setTempNotifyEnabled(true);
                          showToast("이 브라우저는 알림을 지원하지 않지만, 배달 마법을 켰습니다! 🦉");
                          play("clear");
                          return;
                        }

                        if (Notification.permission === "granted") {
                          setTempNotifyEnabled(true);
                          showToast("🦉 올빼미 호티가 날개를 펼치며 배달 준비를 마쳤습니다!");
                          play("clear");
                          return;
                        }

                        try {
                          Notification.requestPermission().then((permission) => {
                            setTempNotifyEnabled(true); // Always toggle true to avoid getting stuck
                            if (permission === "granted") {
                              showToast("🦉 올빼미 호티가 날개를 펼치며 배달 준비를 마쳤습니다!");
                              play("clear");
                            } else {
                              showToast("⚠️ 알림 권한이 거부되어 실제 알림은 오지 않을 수 있지만 마법은 활성화됩니다! (새 창에서 열어보세요!)");
                              play("clear");
                            }
                          }).catch((err) => {
                            console.warn("Iframe blocked notification request:", err);
                            setTempNotifyEnabled(true);
                            showToast("🦉 미리보기 화면이라 권한 요청이 제한되어 임시로 배달 마법을 켰습니다! (실제 알림은 새 창에서 가능)");
                            play("clear");
                          });
                        } catch (err) {
                          console.warn("Permission request threw exception:", err);
                          setTempNotifyEnabled(true);
                          showToast("🦉 미리보기 화면 제한으로 배달 마법을 임시 활성화했습니다! (실제 알림은 새 창에서 가능)");
                          play("clear");
                        }
                      } else {
                        setTempNotifyEnabled(false);
                        showToast("호티 배달을 준비 상태에서 제외했습니다.");
                        play("cancel");
                      }
                    }}
                    className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-200 focus:outline-none relative border ${
                      tempNotifyEnabled ? "bg-[var(--green)] border-[var(--green)]" : "bg-[var(--line)] border-[var(--line)]"
                    }`}
                  >
                    <div
                      className={`w-4.5 h-4.5 rounded-full bg-[var(--card)] shadow-md transform transition-transform duration-200 ${
                        tempNotifyEnabled ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {tempNotifyEnabled && (
                  <div className="space-y-3 pt-2 border-t border-[var(--line)]">
                    <div className="text-[10px] text-[var(--sub-color)] uppercase tracking-wider font-bold">배달 예정 시간 설정</div>
                    
                    {/* Retro Presets */}
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        onClick={() => {
                          setTempNotifyTime("08:00");
                          showToast("🌅 배달 시각을 아침 08:00으로 설정했습니다! (저장을 눌러 반영)");
                          play("click");
                        }}
                        className={`py-2 px-3 rounded-xl border text-[11px] font-bold transition-all text-center flex flex-col items-center justify-center cursor-pointer ${
                          tempNotifyTime === "08:00" 
                            ? "bg-[var(--primary-dim)] border-[var(--primary)] text-[var(--primary)]" 
                            : "bg-[var(--bg-color)] border-[var(--line)] text-[var(--sub-color)] hover:border-[var(--primary)]/50 hover:text-[var(--text-color)]"
                        }`}
                      >
                        <span>🌅 아침 08:00</span>
                        <span className="text-[8px] font-normal opacity-70 mt-0.5">하루를 활기차게 시작!</span>
                      </button>

                      <button 
                        onClick={() => {
                          setTempNotifyTime("20:00");
                          showToast("🌆 배달 시각을 저녁 20:00으로 설정했습니다! (저장을 눌러 반영)");
                          play("click");
                        }}
                        className={`py-2 px-3 rounded-xl border text-[11px] font-bold transition-all text-center flex flex-col items-center justify-center cursor-pointer ${
                          tempNotifyTime === "20:00" 
                            ? "bg-[var(--red)]/10 border-[var(--red)] text-[var(--red)]" 
                            : "bg-[var(--bg-color)] border-[var(--line)] text-[var(--sub-color)] hover:border-[var(--red)]/50 hover:text-[var(--text-color)]"
                        }`}
                      >
                        <span>🌆 저녁 20:00</span>
                        <span className="text-[8px] font-normal opacity-70 mt-0.5">야간 기습 수련!</span>
                      </button>
                    </div>

                    {/* Custom Input */}
                    {(() => {
                      const isCustomTime = tempNotifyTime !== "08:00" && tempNotifyTime !== "20:00";
                      return (
                        <div className={`flex items-center justify-between bg-[var(--bg-color)] border rounded-xl px-3 py-2.5 mt-2 transition-all duration-200 ${
                          isCustomTime 
                            ? "border-[var(--primary)] bg-[var(--primary-dim)] text-[var(--primary)] shadow-sm" 
                            : "border-[var(--line)] text-[var(--sub-color)]"
                        }`}>
                          <span className="text-xs font-semibold flex items-center gap-1">
                            ⏱️ 배달 시각 직접 지정
                          </span>
                          <input
                            type="time"
                            value={tempNotifyTime}
                            onChange={(e) => {
                              setTempNotifyTime(e.target.value);
                              play("click");
                            }}
                            className="bg-[var(--card-soft)] border border-[var(--line)] text-[var(--text-color)] rounded-lg px-2.5 py-1 text-center font-bold text-xs focus:outline-none focus:border-[var(--primary)] transition-colors cursor-pointer"
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Collapsible Mobile Troubleshooting Guide */}
              <div className="border border-[var(--line)] rounded-2xl overflow-hidden bg-[var(--card)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowHootyGuide(!showHootyGuide);
                    play("click");
                  }}
                  className="w-full flex items-center justify-between p-3.5 text-xs font-bold text-[var(--primary)] hover:bg-[var(--card-soft)] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    📜 올빼미 우편이 안 오나요? (해결 가이드)
                  </span>
                  <span className="text-[10px] text-[var(--sub-color)] font-mono">
                    {showHootyGuide ? "▲ CLOSE" : "▼ VIEW"}
                  </span>
                </button>
                
                {showHootyGuide && (
                  <div className="p-4 border-t border-[var(--line)] space-y-3.5 text-xs text-[var(--text-color)] bg-[var(--bg-color)]/50 max-h-60 overflow-y-auto">
                    <div className="flex gap-2.5 items-start">
                      <span className="text-base shrink-0">📱</span>
                      <div className="space-y-1">
                        <p className="font-bold text-[var(--green)]">1. 반드시 일반 브라우저로 열기</p>
                        <p className="text-[11px] text-[var(--sub-color)] leading-relaxed">
                          카카오톡, 인스타그램 등 <strong>인앱 브라우저</strong>나 개발용 <strong>미리보기 화면</strong> 안에서는 스마트폰 보안으로 알림이 자동 차단됩니다. 우측 상단 메뉴에서 <strong>[다른 브라우저로 열기]</strong> 혹은 <strong>[새 창으로 열기]</strong>를 눌러 <strong>Chrome(크롬)</strong>이나 <strong>삼성 인터넷</strong>으로 열어주세요!
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex gap-2.5 items-start border-t border-[var(--line)]/50 pt-3">
                      <span className="text-base shrink-0">🏠</span>
                      <div className="space-y-1">
                        <p className="font-bold text-[var(--primary)]">2. 홈 화면에 추가(앱 설치)하기 (강력 추천!)</p>
                        <p className="text-[11px] text-[var(--sub-color)] leading-relaxed">
                          크롬이나 삼성 인터넷 우측 상단 메뉴(점 3개)에서 <strong>[홈 화면에 추가]</strong> 또는 <strong>[앱 설치]</strong>를 클릭하세요! 진짜 폰 앱처럼 등록되어 알림이 정상적으로 수신됩니다.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start border-t border-[var(--line)]/50 pt-3">
                      <span className="text-base shrink-0">🔒</span>
                      <div className="space-y-1">
                        <p className="font-bold text-[var(--red)]">3. 브라우저 알림 권한 허용하기</p>
                        <p className="text-[11px] text-[var(--sub-color)] leading-relaxed">
                          주소창 왼쪽의 자물쇠(🔒) 또는 설정(⚙️) 아이콘을 클릭한 뒤, <strong>[알림]</strong> 권한이 '허용' 상태인지 한 번만 더 확인해 주세요!
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Actions Footer */}
            <div className="mt-6 pt-4 border-t border-[var(--line)] flex gap-2">
              <button
                onClick={() => {
                  triggerMysteryNotification();
                  play("clear");
                }}
                className="flex-1 py-3 bg-[var(--card-soft)] border border-[var(--line)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-xs font-bold text-[var(--sub-color)] rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>📜 지금 즉시 배달 테스트</span>
              </button>
              
              <button
                onClick={() => {
                  setNotifyEnabled(tempNotifyEnabled);
                  setNotifyTime(tempNotifyTime);
                  setShowHootyModal(false);
                  
                  if (tempNotifyEnabled && "Notification" in window && Notification.permission === "default") {
                    Notification.requestPermission().then((permission) => {
                      if (permission === "granted") {
                        showToast("올빼미 우편 알림 권한이 허용되었습니다! 📬");
                      } else {
                        showToast("알림 권한이 설정되지 않았습니다. 😿 우편 수신을 위해 권한을 꼭 허용해주세요!");
                      }
                    }).catch(() => {
                      showToast("올빼미 호티의 수련 편지 배달 설정이 저장되었습니다! 🦉");
                    });
                  } else {
                    showToast("올빼미 호티의 수련 편지 배달 설정이 저장되었습니다! 🦉");
                  }
                  play("clear");
                }}
                className="px-8 py-3 bg-[var(--primary)] hover:opacity-95 text-white text-xs font-bold rounded-xl transition-all active:scale-95 text-center shrink-0 cursor-pointer"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {generating && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-black/60 backdrop-blur-md animate-fade-in" onClick={(e) => e.stopPropagation()}>
          <div className="max-w-md w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-8 text-center shadow-2xl flex flex-col items-center justify-center">
            <div className="relative mb-6">
              <div className="w-16 h-16 rounded-full border-4 border-[var(--line)] border-t-[var(--primary)] animate-spin" />
              <span className="absolute inset-0 flex items-center justify-center text-2xl animate-pulse">🧙‍♂️</span>
            </div>
            <h3 className="disp text-lg text-[var(--primary)] font-extrabold mb-3 leading-relaxed">
              길드 가이드가 새로운 할일 계획(WOD)을 정밀 설계하고 있습니다... 📜
            </h3>
            <p className="text-xs text-[var(--sub-color)] leading-relaxed">
              목표 기한, 중요도, 가이드 요청사항 및 최근 7일간의 수행 이력을 종합 분석하여 최적의 오늘의 할일을 구상 중입니다. 잠시만 기다려 주십시오!
            </p>
          </div>
        </div>
      )}

      {quotaExceededModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setQuotaExceededModalOpen(false)}>
          <div className="max-w-md w-full bg-[var(--card)] border border-[var(--red)] rounded-2xl p-6 shadow-2xl flex flex-col relative animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => { setQuotaExceededModalOpen(false); play("clear"); }}
              className="absolute top-4 right-4 text-[var(--sub-color)] hover:text-[var(--text-color)] transition-colors cursor-pointer w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--card-soft)]"
            >
              ✕
            </button>
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--red)]/10 text-4xl text-[var(--red)] border border-[var(--red)]/30 animate-pulse">
                🔋
              </div>
              <h3 className="disp text-xl text-[var(--red)] font-extrabold leading-relaxed">
                AI 코치 API 요청 한도에 도달했습니다 🔋
              </h3>
              <div className="text-left text-xs space-y-2.5 text-[var(--text-color)] bg-[var(--card-soft)]/50 p-4 rounded-xl border border-[var(--line)] leading-relaxed">
                <p>
                  현재 <strong>Gemini API 요청 한도(분당 제한 또는 일일 할당량)</strong>가 초과되어 AI 추천 기능을 잠시 사용할 수 없습니다.
                </p>
                <p className="text-[var(--sub-color)]">
                  잠시 후 다시 시도해 주시거나, 반복해서 발생한다면 <strong>Settings &gt; Secrets</strong>에서 연결된 API 키의 할당량 상태를 확인해 주세요.
                </p>
                {quotaErrorDetail && (
                  <p className="text-[11px] text-[var(--sub-color)] bg-[var(--card)] p-2.5 rounded-lg border border-[var(--line)] break-words font-mono">
                    {quotaErrorDetail.slice(0, 220)}
                  </p>
                )}
                <div className="p-3 bg-[var(--red)]/10 rounded-lg border border-[var(--red)]/20 text-[var(--red)] font-semibold text-center">
                  💡 AI 추천 없이도 직접 할일을 추가하거나 기존 목표로 실천을 이어가실 수 있습니다!
                </div>
              </div>
            </div>
            
            <div className="mt-5 pt-4 border-t border-[var(--line)] flex gap-2">
              <button
                onClick={() => { setQuotaExceededModalOpen(false); play("clear"); }}
                className="flex-1 py-3 bg-[var(--red)] hover:opacity-95 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                확인 (실천 이어나가기)
              </button>
            </div>
          </div>
        </div>
      )}

      {showIframeLoginWarning && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowIframeLoginWarning(false)}>
          <div className="max-w-md w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-6 shadow-2xl flex flex-col relative animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => { setShowIframeLoginWarning(false); play("clear"); }}
              className="absolute top-4 right-4 text-[var(--sub-color)] hover:text-[var(--text-color)] transition-colors cursor-pointer w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--card-soft)]"
            >
              ✕
            </button>
            <div className="text-center space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--primary-dim)] text-4xl text-[var(--primary)] border border-[var(--primary)]/30">
                🔒
              </div>
              <h3 className="disp text-lg text-[var(--text-color)] font-extrabold leading-relaxed">
                미리보기(Iframe) 환경에서 구글 로그인 제한 안내 🔒
              </h3>
              <div className="text-left text-xs space-y-2.5 text-[var(--text-color)] bg-[var(--card-soft)]/50 p-4 rounded-xl border border-[var(--line)] leading-relaxed">
                <p>
                  브라우저의 3자 쿠키 및 보안 정책으로 인해, <strong>미리보기 프레임 화면</strong> 내부에서는 Google 로그인이 정상 실행되지 않을 수 있습니다.
                </p>
                <p className="text-[var(--sub-color)]">
                  WOD를 실시간 동기화하고 안전하게 클라우드에 영구 백업하려면, 아래 <strong>[새 탭에서 열기]</strong> 버튼을 클릭하여 일반 창에서 앱을 실행해 주세요!
                </p>
              </div>
            </div>
            
            <div className="mt-5 pt-4 border-t border-[var(--line)] flex gap-2">
              <button
                onClick={() => { setShowIframeLoginWarning(false); play("clear"); }}
                className="flex-1 py-3 bg-[var(--card-soft)] border border-[var(--line)] hover:border-[var(--text-color)] text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                닫기
              </button>
              <a
                href={window.location.href}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3 bg-[var(--primary)] hover:opacity-95 text-white text-xs font-bold rounded-xl transition-all text-center cursor-pointer flex items-center justify-center gap-1"
              >
                새 탭에서 열기 🔗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
