import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Car, Timer, Wallet, ClipboardList, Settings, Plus, Trash2, Play, Square,
  Search, Sun, Moon, X, ChevronDown, ChevronUp, Volume2, VolumeX,
  Trophy, TrendingUp, Edit3, Check, RotateCcw, Zap,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════════ */
interface CarItem {
  id: string;
  name: string;
  color: string;
  emoji?: string;
}
interface ActiveRental {
  startTime: number;
  durationMinutes: number;
  totalCost: number;
  historyId: string;
}
interface HistoryRecord {
  id: string;
  carId: string;
  carName: string;
  carColor: string;
  date: string;
  startTime: number;
  endTime: number | null;
  durationMinutes: number;
  cost: number;
}
interface Prices {
  [key: number]: number;
}
interface AppState {
  cars: CarItem[];
  prices: Prices;
  active: Record<string, ActiveRental>;
  history: HistoryRecord[];
  dark: boolean;
  soundOn: boolean;
}

/* ═══════════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════════ */
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const STORAGE_KEY = "car-rental-pwa-v1";

const CAR_COLORS = [
  "#22c55e","#ef4444","#3b82f6","#eab308","#ec4899",
  "#8b5cf6","#f97316","#06b6d4","#14b8a6","#a855f7",
];

const makeDefaults = (): AppState => ({
  cars: [
    { id: uid(), name: "Полицейская", color: "#3b82f6", emoji: "🚔" },
    { id: uid(), name: "Жёлтая машинка", color: "#eab308", emoji: "🚗" },
    { id: uid(), name: "Белая машинка", color: "#94a3b8", emoji: "🚗" },
    { id: uid(), name: "Зелёный трактор", color: "#22c55e", emoji: "🚜" },
    { id: uid(), name: "Красная машинка", color: "#ef4444", emoji: "🚗" },
    { id: uid(), name: "Красный трактор", color: "#dc2626", emoji: "🚜" },
    { id: uid(), name: "Ксюшин самокат", color: "#ec4899", emoji: "🛴" },
    { id: uid(), name: "Куго", color: "#f97316", emoji: "🛴" },
    { id: uid(), name: "Найнбот", color: "#8b5cf6", emoji: "🛴" },
    { id: uid(), name: "Самокат Арса", color: "#06b6d4", emoji: "🛴" },
    { id: uid(), name: "Зелёная машинка", color: "#16a34a", emoji: "🚗" },
    { id: uid(), name: "Квадроцикл", color: "#a855f7", emoji: "🏍️" },
  ],
  prices: { 5: 250, 10: 400 },
  active: {},
  history: [],
  dark: false,
  soundOn: true,
});

/* ═══════════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════════ */
const fmt2 = (n: number) => String(n).padStart(2, "0");
const fmtTime = (ts: number) => {
  const d = new Date(ts);
  return `${fmt2(d.getHours())}:${fmt2(d.getMinutes())}`;
};
const fmtDate = (ts: number) => {
  const d = new Date(ts);
  return `${fmt2(d.getDate())}.${fmt2(d.getMonth() + 1)}.${d.getFullYear()}`;
};
const todayStr = () => fmtDate(Date.now());
const fmtMoney = (n: number) => n.toLocaleString("ru-RU") + " ₽";

function getRemainingSeconds(rental: ActiveRental): number {
  const elapsed = (Date.now() - rental.startTime) / 1000;
  const total = rental.durationMinutes * 60;
  return Math.max(0, Math.ceil(total - elapsed));
}

/* ── Sound ──────────────────────────────────────────────────────── */
let audioCtx: AudioContext | null = null;
function playBeep() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const now = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.value = 0.3;
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3 + i * 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.4);
      osc.stop(now + 0.3 + i * 0.4);
    }
  } catch { /* */ }
}

/* ── Notifications ──────────────────────────────────────────────── */
function requestNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
}
function sendNotification(title: string, body: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body, icon: "/icon-192.png", tag: "rental" });
  }
}

/* ── Storage ────────────────────────────────────────────────────── */
function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveState(s: AppState) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* */ }
}

/* ═══════════════════════════════════════════════════════════════════
   COMPONENTS
   ═══════════════════════════════════════════════════════════════════ */

function TimerRing({ progress, size = 120, stroke = 8, color, children }: {
  progress: number; size?: number; stroke?: number; color: string; children: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(1, progress)));
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(128,128,128,0.15)" strokeWidth={stroke}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.5s ease" }}/>
      </svg>
      <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column" }}>
        {children}
      </div>
    </div>
  );
}

function ColorDot({ color, size = 16, selected, onClick }: {
  color: string; size?: number; selected: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      width: size, height: size, borderRadius: "50%", background: color,
      border: selected ? "3px solid #1e293b" : "2px solid rgba(0,0,0,0.1)",
      cursor: "pointer", flexShrink: 0, outline: selected ? "2px solid #3b82f6" : "none",
      outlineOffset: 2, padding: 0,
    }}/>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   MAIN APP
   ═══════════════════════════════════════════════════════════════════ */
export default function App() {
  const [state, setState] = useState<AppState>(() => loadState() || makeDefaults());
  const [tab, setTab] = useState(0);
  const [tick, setTick] = useState(0);
  const [expiredCars, setExpiredCars] = useState<Set<string>>(new Set());
  const prevExpired = useRef<Set<string>>(new Set());

  // Request notification permission on mount
  useEffect(() => { requestNotificationPermission(); }, []);

  // Save on every change
  useEffect(() => { saveState(state); }, [state]);

  // Timer tick every second
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Check expired rentals
  useEffect(() => {
    const newExpired = new Set<string>();
    Object.entries(state.active).forEach(([carId, rental]) => {
      if (getRemainingSeconds(rental) <= 0) newExpired.add(carId);
    });
    newExpired.forEach(id => {
      if (!prevExpired.current.has(id)) {
        if (state.soundOn) playBeep();
        const car = state.cars.find(c => c.id === id);
        sendNotification("⏰ Время закончилось!", `${car?.name || "Транспорт"} — аренда завершена`);
      }
    });
    prevExpired.current = newExpired;
    setExpiredCars(newExpired);
  }, [tick, state.active, state.cars, state.soundOn]);

  const update = useCallback((fn: (s: AppState) => Partial<AppState>) => {
    setState(s => ({ ...s, ...fn(s) }));
  }, []);

  const { dark, cars, active, history, prices, soundOn } = state;

  // Theme
  const bg = dark ? "#0f172a" : "#f1f5f9";
  const bgCard = dark ? "#1e293b" : "#ffffff";
  const text = dark ? "#f1f5f9" : "#0f172a";
  const textMuted = dark ? "#94a3b8" : "#64748b";
  const border = dark ? "#334155" : "#e2e8f0";

  const freeCars = cars.filter(c => !active[c.id]);
  const busyCars = cars.filter(c => !!active[c.id]);

  // Today stats
  const today = todayStr();
  const todayHistory = history.filter(h => h.date === today);
  const todayRevenue = todayHistory.reduce((s, h) => s + h.cost, 0);
  const todayTrips = todayHistory.length;
  const todayMinutes = todayHistory.reduce((s, h) => s + h.durationMinutes, 0);

  /* ── Actions ──────────────────────────────────────────────────── */
  function startRental(carId: string, minutes: number) {
    const car = cars.find(c => c.id === carId);
    if (!car || active[carId]) return;
    const cost = prices[minutes] || 0;
    const now = Date.now();
    const hId = uid();
    const record: HistoryRecord = {
      id: hId, carId, carName: car.name, carColor: car.color,
      date: fmtDate(now), startTime: now, endTime: null,
      durationMinutes: minutes, cost,
    };
    update(s => ({
      active: { ...s.active, [carId]: { startTime: now, durationMinutes: minutes, totalCost: cost, historyId: hId } },
      history: [record, ...s.history],
    }));
  }

  function extendRental(carId: string, minutes: number) {
    const rental = active[carId];
    if (!rental) return;
    const addCost = prices[minutes] || 0;
    update(s => ({
      active: { ...s.active, [carId]: { ...rental, durationMinutes: rental.durationMinutes + minutes, totalCost: rental.totalCost + addCost } },
      history: s.history.map(h => h.id === rental.historyId ? { ...h, durationMinutes: h.durationMinutes + minutes, cost: h.cost + addCost } : h),
    }));
  }

  function endRental(carId: string) {
    const rental = active[carId];
    if (!rental) return;
    const now = Date.now();
    const newActive = { ...active };
    delete newActive[carId];
    update(s => ({
      active: newActive,
      history: s.history.map(h => h.id === rental.historyId ? { ...h, endTime: now } : h),
    }));
  }

  function addCar(name: string, color: string) {
    update(s => ({ cars: [...s.cars, { id: uid(), name, color }] }));
  }
  function removeCar(carId: string) {
    if (active[carId]) endRental(carId);
    update(s => ({ cars: s.cars.filter(c => c.id !== carId) }));
  }
  function editCar(carId: string, name: string, color: string) {
    update(s => ({ cars: s.cars.map(c => c.id === carId ? { ...c, name, color } : c) }));
  }
  function updatePrice(min: number, val: number) {
    update(s => ({ prices: { ...s.prices, [min]: val } }));
  }
  function deleteHistoryRecord(id: string) {
    update(s => ({ history: s.history.filter(h => h.id !== id) }));
  }
  function resetAll() { setState(makeDefaults()); }
  const toggleDark = () => update(() => ({ dark: !dark }));
  const toggleSound = () => update(() => ({ soundOn: !soundOn }));

  /* ── Shared styles ────────────────────────────────────────────── */
  const cardStyle: React.CSSProperties = {
    background: bgCard, borderRadius: 16, padding: 16,
    boxShadow: dark ? "0 2px 8px rgba(0,0,0,0.3)" : "0 2px 8px rgba(0,0,0,0.06)",
    border: `1px solid ${border}`,
  };
  const btnBase: React.CSSProperties = {
    border: "none", borderRadius: 12, cursor: "pointer", fontWeight: 700,
    fontFamily: "inherit", display: "flex", alignItems: "center",
    justifyContent: "center", gap: 6, transition: "transform 0.1s, opacity 0.1s",
  };
  const pageStyle: React.CSSProperties = {
    padding: "16px 16px 100px", maxWidth: 480, margin: "0 auto", minHeight: "100vh",
  };

  /* ═════════════════════════════════════════════════════════════════
     PAGE: CARS (HOME)
     ═════════════════════════════════════════════════════════════════ */
  function PageHome() {
    return (
      <div style={pageStyle}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <h1 style={{ fontSize:28, fontWeight:800, color:text, margin:0 }}>🚗 Транспорт</h1>
          <div style={{ display:"flex", gap:8, fontSize:13, fontWeight:600, color:textMuted }}>
            <span style={{ color:"#22c55e" }}>● {freeCars.length} своб.</span>
            <span style={{ color:"#f59e0b" }}>● {busyCars.length} зан.</span>
          </div>
        </div>

        {freeCars.length > 0 && (
          <div style={{ ...cardStyle, marginBottom:16, background: dark ? "#1a2744" : "#eff6ff", borderColor:"#3b82f6" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <Zap size={18} color="#3b82f6"/>
              <span style={{ fontWeight:700, fontSize:15, color:text }}>Быстрый старт 5 мин</span>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {freeCars.map(car => (
                <button key={car.id} onClick={() => startRental(car.id, 5)} style={{
                  ...btnBase, background:car.color, color:"#fff", padding:"10px 16px", fontSize:14,
                  minWidth:80, boxShadow:`0 2px 8px ${car.color}44`,
                }}><Play size={14}/> {car.name}</button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {cars.map(car => {
            const isActive = !!active[car.id];
            const rental = active[car.id];
            const remaining = rental ? getRemainingSeconds(rental) : 0;
            const isExpired = isActive && remaining <= 0;
            const total = rental ? rental.durationMinutes * 60 : 1;
            const progress = rental ? remaining / total : 0;

            return (
              <div key={car.id} style={{
                ...cardStyle,
                borderLeft: `5px solid ${car.color}`,
                borderColor: isExpired ? "#ef4444" : isActive ? "#f59e0b" : border,
                borderLeftColor: car.color,
                background: isExpired ? (dark?"#3b1111":"#fef2f2") : isActive ? (dark?"#2a2311":"#fffbeb") : bgCard,
                animation: isExpired ? "pulse 1.5s infinite" : "none",
              }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: isActive ? 12 : 0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <div style={{
                      width:40, height:40, borderRadius:10, background:car.color,
                      display:"flex", alignItems:"center", justifyContent:"center",
                      color:"#fff", fontSize:20, flexShrink:0, boxShadow:`0 2px 8px ${car.color}33`,
                    }}>{ car.emoji || "🚗" }</div>
                    <div>
                      <div style={{ fontWeight:700, fontSize:16, color:text }}>{car.name}</div>
                      <div style={{ fontSize:12, fontWeight:600, color: isExpired ? "#ef4444" : isActive ? "#f59e0b" : "#22c55e" }}>
                        {isExpired ? "⏰ Время закончилось!" : isActive ? "🔒 Занята" : "✅ Свободна"}
                      </div>
                    </div>
                  </div>
                  {isActive && (
                    <TimerRing progress={progress} size={64} stroke={5}
                      color={isExpired ? "#ef4444" : remaining < 60 ? "#f59e0b" : car.color}>
                      <span style={{ fontSize:16, fontWeight:800, color: isExpired ? "#ef4444" : text, fontVariantNumeric:"tabular-nums" }}>
                        {fmt2(Math.floor(remaining / 60))}:{fmt2(remaining % 60)}
                      </span>
                    </TimerRing>
                  )}
                </div>

                {isActive && (
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    <button onClick={() => extendRental(car.id, 5)} style={{
                      ...btnBase, background: dark?"#334155":"#e2e8f0", color:text, padding:"10px 14px", fontSize:13, flex:1,
                    }}>+5 мин ({fmtMoney(prices[5])})</button>
                    <button onClick={() => extendRental(car.id, 10)} style={{
                      ...btnBase, background: dark?"#334155":"#e2e8f0", color:text, padding:"10px 14px", fontSize:13, flex:1,
                    }}>+10 мин ({fmtMoney(prices[10])})</button>
                    <button onClick={() => endRental(car.id)} style={{
                      ...btnBase, background:"#ef4444", color:"#fff", padding:"10px 14px", fontSize:13, flex:"1 1 100%",
                    }}><Square size={14}/> Завершить</button>
                  </div>
                )}

                {!isActive && (
                  <div style={{ display:"flex", gap:8, marginTop:12 }}>
                    {[5,10].map(min => (
                      <button key={min} onClick={() => startRental(car.id, min)} style={{
                        ...btnBase, background:car.color, color:"#fff", padding:"12px 8px", fontSize:13,
                        flex:1, boxShadow:`0 2px 8px ${car.color}33`, flexDirection:"column", gap:2,
                      }}>
                        <span style={{ fontSize:16, fontWeight:800 }}>{min} мин</span>
                        <span style={{ fontSize:11, opacity:0.9 }}>{fmtMoney(prices[min])}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {cars.length === 0 && (
          <div style={{ textAlign:"center", padding:40, color:textMuted, fontSize:15 }}>
            Нет транспорта. Добавьте в настройках.
          </div>
        )}
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════
     PAGE: ACTIVE RENTALS
     ═════════════════════════════════════════════════════════════════ */
  function PageActive() {
    return (
      <div style={pageStyle}>
        <h1 style={{ fontSize:28, fontWeight:800, color:text, marginBottom:16 }}>⏱ Аренда ({busyCars.length})</h1>
        {busyCars.length === 0 && (
          <div style={{ textAlign:"center", padding:60, color:textMuted, fontSize:16 }}>
            <Timer size={48} style={{ marginBottom:16, opacity:0.3 }}/><div>Нет активных аренд</div>
          </div>
        )}
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          {busyCars.map(car => {
            const rental = active[car.id];
            const remaining = getRemainingSeconds(rental);
            const total = rental.durationMinutes * 60;
            const progress = remaining / total;
            const isExpired = remaining <= 0;
            return (
              <div key={car.id} style={{
                ...cardStyle, border:`2px solid ${isExpired?"#ef4444":car.color}`,
                background: isExpired ? (dark?"#3b1111":"#fef2f2") : bgCard, textAlign:"center", padding:24,
              }}>
                <div style={{ fontSize:18, fontWeight:700, color:text, marginBottom:4 }}>{car.name}</div>
                {isExpired && <div style={{ color:"#ef4444", fontWeight:700, fontSize:14, marginBottom:8, animation:"pulse 1s infinite" }}>⏰ ВРЕМЯ ЗАКОНЧИЛОСЬ!</div>}
                <div style={{ display:"flex", justifyContent:"center", margin:"16px 0" }}>
                  <TimerRing progress={progress} size={140} stroke={10}
                    color={isExpired ? "#ef4444" : remaining < 60 ? "#f59e0b" : car.color}>
                    <span style={{ fontSize:32, fontWeight:800, fontVariantNumeric:"tabular-nums", color: isExpired?"#ef4444":text, lineHeight:1 }}>
                      {fmt2(Math.floor(remaining / 60))}:{fmt2(remaining % 60)}
                    </span>
                    <span style={{ fontSize:11, color:textMuted, marginTop:2 }}>из {rental.durationMinutes} мин</span>
                  </TimerRing>
                </div>
                <div style={{ fontSize:14, color:textMuted, marginBottom:16 }}>
                  Стоимость: <b style={{ color:text }}>{fmtMoney(rental.totalCost)}</b>{" · "}Начало: <b style={{ color:text }}>{fmtTime(rental.startTime)}</b>
                </div>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  <button onClick={() => extendRental(car.id, 5)} style={{ ...btnBase, background:"#3b82f6", color:"#fff", padding:"14px 16px", fontSize:14, flex:1 }}>+5 мин</button>
                  <button onClick={() => extendRental(car.id, 10)} style={{ ...btnBase, background:"#8b5cf6", color:"#fff", padding:"14px 16px", fontSize:14, flex:1 }}>+10 мин</button>
                  <button onClick={() => endRental(car.id)} style={{ ...btnBase, background:"#ef4444", color:"#fff", padding:"14px 16px", fontSize:14, flex:"1 1 100%" }}><Square size={16}/> Завершить аренду</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════
     PAGE: CASH + STATS
     ═════════════════════════════════════════════════════════════════ */
  function PageCash() {
    const [showStats, setShowStats] = useState(true);
    const carStats = cars.map(car => {
      const recs = history.filter(h => h.carId === car.id);
      return { ...car, trips: recs.length, minutes: recs.reduce((s,h)=>s+h.durationMinutes,0), revenue: recs.reduce((s,h)=>s+h.cost,0) };
    }).sort((a,b) => b.revenue - a.revenue);

    return (
      <div style={pageStyle}>
        <h1 style={{ fontSize:28, fontWeight:800, color:text, marginBottom:16 }}>💰 Касса</h1>
        <div style={{ ...cardStyle, marginBottom:16, textAlign:"center" }}>
          <div style={{ fontSize:13, fontWeight:600, color:textMuted, marginBottom:4 }}>Сегодня · {today}</div>
          <div style={{ fontSize:42, fontWeight:800, color:"#22c55e", lineHeight:1.1 }}>{fmtMoney(todayRevenue)}</div>
          <div style={{ display:"flex", justifyContent:"center", gap:24, marginTop:16 }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:28, fontWeight:800, color:text }}>{todayTrips}</div>
              <div style={{ fontSize:12, color:textMuted }}>поездок</div>
            </div>
            <div style={{ width:1, background:border }}/>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:28, fontWeight:800, color:text }}>{todayMinutes}</div>
              <div style={{ fontSize:12, color:textMuted }}>минут</div>
            </div>
          </div>
        </div>

        <button onClick={() => setShowStats(!showStats)} style={{
          ...btnBase, width:"100%", background: dark?"#334155":"#e2e8f0", color:text, padding:"14px 16px", fontSize:15, marginBottom:16, gap:8,
        }}><TrendingUp size={18}/>Статистика по транспорту {showStats ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}</button>

        {showStats && (
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {carStats.filter(c=>c.trips>0).length > 0 && (
              <div style={{ ...cardStyle, marginBottom:4 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
                  <Trophy size={18} color="#eab308"/><span style={{ fontWeight:700, fontSize:15, color:text }}>Рейтинг</span>
                </div>
                {carStats.filter(c=>c.trips>0).slice(0,3).map((car,i) => (
                  <div key={car.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", borderRadius:10, background: i===0?(dark?"#2a2311":"#fefce8"):"transparent" }}>
                    <span style={{ fontSize:20 }}>{["🥇","🥈","🥉"][i]}</span>
                    <div style={{ width:28, height:28, borderRadius:7, background:car.color, flexShrink:0 }}/>
                    <div style={{ flex:1 }}><div style={{ fontWeight:600, fontSize:14, color:text }}>{car.name}</div></div>
                    <div style={{ textAlign:"right" }}>
                      <div style={{ fontWeight:700, fontSize:14, color:"#22c55e" }}>{fmtMoney(car.revenue)}</div>
                      <div style={{ fontSize:11, color:textMuted }}>{car.trips} поездок</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {carStats.map(car => (
              <div key={car.id} style={{ ...cardStyle, borderLeft:`4px solid ${car.color}` }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                  <div style={{ width:32, height:32, borderRadius:8, background:car.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:16 }}>{car.emoji || "🚗"}</div>
                  <span style={{ fontWeight:700, fontSize:15, color:text }}>{car.name}</span>
                </div>
                <div style={{ display:"flex", gap:16 }}>
                  <div><div style={{ fontSize:20, fontWeight:700, color:text }}>{car.trips}</div><div style={{ fontSize:11, color:textMuted }}>поездок</div></div>
                  <div><div style={{ fontSize:20, fontWeight:700, color:text }}>{car.minutes} мин</div><div style={{ fontSize:11, color:textMuted }}>время</div></div>
                  <div><div style={{ fontSize:20, fontWeight:700, color:"#22c55e" }}>{fmtMoney(car.revenue)}</div><div style={{ fontSize:11, color:textMuted }}>выручка</div></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════
     PAGE: HISTORY
     ═════════════════════════════════════════════════════════════════ */
  function PageHistory() {
    const [search, setSearch] = useState("");
    const [confirmDel, setConfirmDel] = useState<string|null>(null);
    const filtered = history.filter(h => {
      if (!search) return true;
      const q = search.toLowerCase();
      return h.carName.toLowerCase().includes(q) || h.date.includes(q) || String(h.cost).includes(q);
    });
    const grouped: Record<string, HistoryRecord[]> = {};
    filtered.forEach(h => { if (!grouped[h.date]) grouped[h.date] = []; grouped[h.date].push(h); });

    return (
      <div style={pageStyle}>
        <h1 style={{ fontSize:28, fontWeight:800, color:text, marginBottom:16 }}>📋 История</h1>
        <div style={{ ...cardStyle, padding:"10px 14px", marginBottom:16, display:"flex", alignItems:"center", gap:10 }}>
          <Search size={18} color={textMuted}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск..."
            style={{ border:"none", outline:"none", background:"transparent", fontSize:15, color:text, width:"100%", fontFamily:"inherit" }}/>
          {search && <button onClick={() => setSearch("")} style={{ background:"none", border:"none", cursor:"pointer", padding:4 }}><X size={16} color={textMuted}/></button>}
        </div>
        {Object.keys(grouped).length === 0 && <div style={{ textAlign:"center", padding:40, color:textMuted }}>{search ? "Ничего не найдено" : "История пуста"}</div>}
        {Object.entries(grouped).map(([date, records]) => (
          <div key={date} style={{ marginBottom:20 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8, padding:"0 4px" }}>
              <span style={{ fontWeight:700, fontSize:15, color:text }}>{date}</span>
              <span style={{ fontWeight:600, fontSize:13, color:"#22c55e" }}>{fmtMoney(records.reduce((s,h)=>s+h.cost,0))}</span>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {records.map(h => (
                <div key={h.id} style={{ ...cardStyle, padding:"12px 14px", display:"flex", alignItems:"center", gap:12 }}>
                  <div style={{ width:10, height:40, borderRadius:5, background:h.carColor, flexShrink:0 }}/>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:600, fontSize:14, color:text }}>{h.carName}</div>
                    <div style={{ fontSize:12, color:textMuted }}>{fmtTime(h.startTime)}{h.endTime ? ` – ${fmtTime(h.endTime)}` : " – ..."} · {h.durationMinutes} мин</div>
                  </div>
                  <div style={{ fontWeight:700, fontSize:15, color:"#22c55e", flexShrink:0 }}>{fmtMoney(h.cost)}</div>
                  {confirmDel === h.id ? (
                    <div style={{ display:"flex", gap:4 }}>
                      <button onClick={() => { deleteHistoryRecord(h.id); setConfirmDel(null); }} style={{ ...btnBase, background:"#ef4444", color:"#fff", padding:"6px 10px", fontSize:12 }}><Check size={14}/></button>
                      <button onClick={() => setConfirmDel(null)} style={{ ...btnBase, background: dark?"#334155":"#e2e8f0", color:text, padding:"6px 10px", fontSize:12 }}><X size={14}/></button>
                    </div>
                  ) : (
                    <button onClick={() => setConfirmDel(h.id)} style={{ background:"none", border:"none", cursor:"pointer", padding:4, opacity:0.4 }}><Trash2 size={16} color={text}/></button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════
     PAGE: SETTINGS
     ═════════════════════════════════════════════════════════════════ */
  function PageSettings() {
    const [newName, setNewName] = useState("");
    const [newColor, setNewColor] = useState(CAR_COLORS[0]);
    const [editingId, setEditingId] = useState<string|null>(null);
    const [editName, setEditName] = useState("");
    const [editColor, setEditColor] = useState("");
    const [editPrices, setEditPrices] = useState<Prices>({ ...prices });
    const [showReset, setShowReset] = useState(false);

    return (
      <div style={pageStyle}>
        <h1 style={{ fontSize:28, fontWeight:800, color:text, marginBottom:16 }}>⚙️ Настройки</h1>

        {/* Theme */}
        <div style={{ ...cardStyle, marginBottom:16 }}>
          <div style={{ fontWeight:700, fontSize:15, color:text, marginBottom:12 }}>Оформление</div>
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={toggleDark} style={{ ...btnBase, flex:1, padding:"12px 16px", fontSize:14, background: dark?"#fbbf24":"#1e293b", color: dark?"#000":"#fff" }}>
              {dark ? <Sun size={16}/> : <Moon size={16}/>}{dark ? "Светлая тема" : "Тёмная тема"}
            </button>
            <button onClick={toggleSound} style={{ ...btnBase, padding:"12px 16px", fontSize:14, background: dark?"#334155":"#e2e8f0", color:text }}>
              {soundOn ? <Volume2 size={16}/> : <VolumeX size={16}/>}
            </button>
          </div>
        </div>

        {/* Prices */}
        <div style={{ ...cardStyle, marginBottom:16 }}>
          <div style={{ fontWeight:700, fontSize:15, color:text, marginBottom:12 }}>Тарифы</div>
          {[5,10].map(min => (
            <div key={min} style={{ display:"flex", alignItems:"center", gap:12, marginBottom:10 }}>
              <span style={{ fontWeight:600, fontSize:14, color:textMuted, width:60 }}>{min} мин</span>
              <input type="number" value={editPrices[min]} onChange={e => setEditPrices({...editPrices,[min]:Number(e.target.value)||0})}
                style={{ flex:1, padding:"10px 12px", borderRadius:10, fontSize:16, fontWeight:700, border:`1px solid ${border}`, background: dark?"#0f172a":"#f8fafc", color:text, fontFamily:"inherit", outline:"none" }}/>
              <span style={{ fontSize:14, color:textMuted }}>₽</span>
            </div>
          ))}
          <button onClick={() => { Object.entries(editPrices).forEach(([m,v]) => updatePrice(Number(m), Number(v))); }} style={{
            ...btnBase, width:"100%", background:"#3b82f6", color:"#fff", padding:"12px 16px", fontSize:14, marginTop:4,
          }}><Check size={16}/> Сохранить тарифы</button>
        </div>

        {/* Cars */}
        <div style={{ ...cardStyle, marginBottom:16 }}>
          <div style={{ fontWeight:700, fontSize:15, color:text, marginBottom:12 }}>Транспорт</div>
          <div style={{ display:"flex", gap:8, marginBottom:12 }}>
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Название..."
              style={{ flex:1, padding:"10px 12px", borderRadius:10, fontSize:15, border:`1px solid ${border}`, background: dark?"#0f172a":"#f8fafc", color:text, fontFamily:"inherit", outline:"none" }}/>
            <button onClick={() => { if(newName.trim()){ addCar(newName.trim(), newColor); setNewName(""); }}} disabled={!newName.trim()} style={{
              ...btnBase, background: newName.trim()?"#22c55e":(dark?"#334155":"#e2e8f0"), color: newName.trim()?"#fff":textMuted, padding:"10px 16px", fontSize:14,
            }}><Plus size={16}/></button>
          </div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:16 }}>
            {CAR_COLORS.map(c => <ColorDot key={c} color={c} size={28} selected={newColor===c} onClick={() => setNewColor(c)}/>)}
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {cars.map(car => (
              <div key={car.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:10, background: dark?"#0f172a":"#f8fafc" }}>
                {editingId === car.id ? (<>
                  <div style={{ width:28, height:28, borderRadius:7, background:editColor, flexShrink:0 }}/>
                  <input value={editName} onChange={e => setEditName(e.target.value)} style={{ flex:1, padding:"6px 8px", borderRadius:6, fontSize:14, fontWeight:600, border:`1px solid ${border}`, background:bgCard, color:text, fontFamily:"inherit", outline:"none" }}/>
                  <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
                    {CAR_COLORS.map(c => <ColorDot key={c} color={c} size={20} selected={editColor===c} onClick={() => setEditColor(c)}/>)}
                  </div>
                  <button onClick={() => { if(editName.trim()){ editCar(car.id, editName.trim(), editColor); setEditingId(null); }}} style={{ ...btnBase, background:"#22c55e", color:"#fff", padding:"6px 10px" }}><Check size={14}/></button>
                  <button onClick={() => setEditingId(null)} style={{ ...btnBase, background: dark?"#334155":"#e2e8f0", color:text, padding:"6px 10px" }}><X size={14}/></button>
                </>) : (<>
                  <div style={{ width:28, height:28, borderRadius:7, background:car.color, flexShrink:0 }}/>
                  <span style={{ flex:1, fontWeight:600, fontSize:14, color:text }}>{car.name}</span>
                  <button onClick={() => { setEditingId(car.id); setEditName(car.name); setEditColor(car.color); }} style={{ background:"none", border:"none", cursor:"pointer", padding:4 }}><Edit3 size={16} color={textMuted}/></button>
                  <button onClick={() => removeCar(car.id)} style={{ background:"none", border:"none", cursor:"pointer", padding:4 }}><Trash2 size={16} color="#ef4444"/></button>
                </>)}
              </div>
            ))}
          </div>
        </div>

        {/* Reset */}
        <div style={cardStyle}>
          <div style={{ fontWeight:700, fontSize:15, color:text, marginBottom:12 }}>Данные</div>
          {!showReset ? (
            <button onClick={() => setShowReset(true)} style={{ ...btnBase, width:"100%", background: dark?"#334155":"#fee2e2", color:"#ef4444", padding:"12px 16px", fontSize:14 }}>
              <RotateCcw size={16}/> Сбросить все данные
            </button>
          ) : (
            <div>
              <div style={{ fontSize:14, color:"#ef4444", marginBottom:10, fontWeight:600 }}>Это удалит все данные. Уверены?</div>
              <div style={{ display:"flex", gap:8 }}>
                <button onClick={() => { resetAll(); setShowReset(false); }} style={{ ...btnBase, flex:1, background:"#ef4444", color:"#fff", padding:"12px 16px", fontSize:14 }}>Да, сбросить</button>
                <button onClick={() => setShowReset(false)} style={{ ...btnBase, flex:1, background: dark?"#334155":"#e2e8f0", color:text, padding:"12px 16px", fontSize:14 }}>Отмена</button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ═════════════════════════════════════════════════════════════════
     RENDER
     ═════════════════════════════════════════════════════════════════ */
  const pages = [PageHome, PageActive, PageCash, PageHistory, PageSettings];
  const CurrentPage = pages[tab];
  const tabDefs = [
    { icon: Car, label: "Транспорт" },
    { icon: Timer, label: "Аренда", badge: busyCars.length || null },
    { icon: Wallet, label: "Касса" },
    { icon: ClipboardList, label: "История" },
    { icon: Settings, label: "Ещё" },
  ];

  return (
    <div style={{ background: bg, color: text, minHeight: "100vh",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', system-ui, sans-serif",
      WebkitFontSmoothing: "antialiased", transition: "background 0.3s",
    }}>
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.7} }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance:none; margin:0; }
        input[type=number] { -moz-appearance:textfield; }
        button:active { transform:scale(0.96); opacity:0.85; }
        ::-webkit-scrollbar { display:none; }
      `}</style>

      <CurrentPage/>

      {/* Bottom Nav */}
      <div style={{
        position:"fixed", bottom:0, left:0, right:0, background: dark?"#1e293b":"#ffffff",
        borderTop:`1px solid ${border}`, display:"flex", justifyContent:"space-around",
        paddingTop:6, paddingBottom:"max(8px, env(safe-area-inset-bottom))",
        zIndex:1000, maxWidth:480, margin:"0 auto",
        boxShadow: dark ? "0 -2px 12px rgba(0,0,0,0.4)" : "0 -2px 12px rgba(0,0,0,0.06)",
      }}>
        {tabDefs.map((t, i) => {
          const Icon = t.icon;
          const isAct = tab === i;
          const hasAlert = i === 0 && expiredCars.size > 0;
          return (
            <button key={i} onClick={() => setTab(i)} style={{
              background:"none", border:"none", cursor:"pointer", display:"flex", flexDirection:"column",
              alignItems:"center", gap:2, padding:"4px 12px", position:"relative",
              color: isAct ? "#3b82f6" : textMuted, fontFamily:"inherit", fontSize:10,
              fontWeight: isAct ? 700 : 500, transition:"color 0.2s",
            }}>
              <div style={{ position:"relative" }}>
                <Icon size={22} strokeWidth={isAct ? 2.5 : 1.8}/>
                {t.badge && <div style={{ position:"absolute", top:-4, right:-8, background:"#f59e0b", color:"#fff", borderRadius:10, fontSize:10, fontWeight:700, padding:"1px 5px", lineHeight:"1.3" }}>{t.badge}</div>}
                {hasAlert && <div style={{ position:"absolute", top:-4, right:-8, background:"#ef4444", width:10, height:10, borderRadius:"50%", animation:"pulse 1s infinite" }}/>}
              </div>
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
