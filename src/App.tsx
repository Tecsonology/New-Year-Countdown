import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  PartyPopper,
  Clock,
  CalendarDays,
  Users,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  ref,
  onValue,
  query,
  orderByChild,
  limitToLast,
} from "firebase/database";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import { db } from "./firebase";
import Fireworks, { type FireworkEvent } from "./components/Fireworks";
import Guest from "./pages/Guest";

import {
  enableFireworksAudio,
  playFireworkSound,
} from "./utils/fireworksSound";

import YouTubeBackgroundMusic from "./components/YoutubeBackgroundMusic";

import "./App.css";
import "./TVCompatibility.css";

const TARGET_DATE = new Date("2027-01-01T00:00:00+08:00").getTime();

const FIREWORK_COLORS = [
  "#ff4d6d",
  "#ffd166",
  "#06d6a0",
  "#4cc9f0",
  "#c77dff",
  "#ffffff",
  "#ff9f1c",
];

function calculateTimeLeft() {
  const difference = TARGET_DATE - Date.now();

  if (difference <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  return {
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / 1000 / 60) % 60),
    seconds: Math.floor((difference / 1000) % 60),
  };
}

function Countdown() {
  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft);
  const [fireworks, setFireworks] = useState<FireworkEvent[]>([]);
  const [autoFireworks, setAutoFireworks] = useState<FireworkEvent[]>([]);
  const [clearSky, setClearSky] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showVideo, setShowVideo] = useState(false);

  const countdownPageRef = useRef<HTMLElement | null>(null);

  const previousFireworkIds = useRef<Set<string>>(new Set());
  const hasInitializedFireworks = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  const guestUrl = "https://onlineputukan.vercel.app/guest";

  // ==========================================
  // TV CSS COMPATIBILITY DETECTION
  // ==========================================

  useEffect(() => {
    const page = countdownPageRef.current;

    if (!page) return;

    const styles = window.getComputedStyle(page);

    const tailwindWorking =
      styles.display === "flex" &&
      styles.backgroundColor === "rgb(8, 8, 23)";

    page.classList.toggle("tv-compat", !tailwindWorking);
  }, []);

  // ==========================================
  // COUNTDOWN TIMER
  // ==========================================

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  // ==========================================
  // FULLSCREEN LISTENER
  // ==========================================

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  // ==========================================
  // FIREBASE FIREWORKS LISTENER
  // ==========================================

  useEffect(() => {
    const fireworksQuery = query(
      ref(db, "fireworks"),
      orderByChild("createdAt"),
      limitToLast(25)
    );

    const unsubscribe = onValue(
      fireworksQuery,
      (snapshot) => {
        const data = snapshot.val();

        if (!data) {
          setFireworks([]);
          previousFireworkIds.current = new Set();
          hasInitializedFireworks.current = true;
          return;
        }

        const events: FireworkEvent[] = Object.entries(data).map(
          ([id, value]) => ({
            id,
            ...(value as Omit<FireworkEvent, "id">),
          })
        );

        const currentIds = new Set(events.map((event) => event.id));

        if (hasInitializedFireworks.current) {
          const newEvents = events.filter(
            (event) => !previousFireworkIds.current.has(event.id)
          );

          if (soundEnabledRef.current) {
            newEvents.forEach(() => playFireworkSound());
          }
        }

        previousFireworkIds.current = currentIds;
        hasInitializedFireworks.current = true;

        setFireworks(events);
      },
      (error) => {
        console.error("Firebase fireworks error:", error);
      }
    );

    return unsubscribe;
  }, []);

  // ==========================================
  // SOUND STATE
  // ==========================================

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // ==========================================
  // NEW YEAR DETECTION
  // ==========================================

  const isNewYear =
    timeLeft.days === 0 &&
    timeLeft.hours === 0 &&
    timeLeft.minutes === 0 &&
    timeLeft.seconds === 0;

  // ==========================================
  // SOUND CONTROL
  // ==========================================

  const toggleSound = async () => {
    if (soundEnabled) {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
      return;
    }

    try {
      await enableFireworksAudio();

      soundEnabledRef.current = true;
      setSoundEnabled(true);

      playFireworkSound();
    } catch (error) {
      console.error("Unable to enable fireworks sound:", error);
    }
  };

  // ==========================================
  // FULLSCREEN CONTROL
  // ==========================================

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Unable to toggle fullscreen:", error);
    }
  };

  // ==========================================
  // SPAWN FIREWORKS
  // ==========================================

  const spawnLocalFirework = (prefix: string, name: string) => {
    const now = Date.now();

    const event: FireworkEvent = {
      id: `${prefix}-${now}-${Math.random()}`,
      name,
      color:
        FIREWORK_COLORS[
          Math.floor(Math.random() * FIREWORK_COLORS.length)
        ],
      x: Math.floor(Math.random() * 76) + 12,
      y: Math.floor(Math.random() * 45) + 12,
    };

    setAutoFireworks((current) => [
      ...current.filter((firework) => {
        const timestamp = Number(firework.id.split("-")[1]);
        return now - timestamp < 3000;
      }),
      event,
    ]);

    if (soundEnabledRef.current) {
      playFireworkSound();
    }
  };

  const launchQuickFirework = () => {
    spawnLocalFirework("quick", "");
  };

  // ==========================================
  // AUTOMATIC NEW YEAR FIREWORKS
  // ==========================================

  useEffect(() => {
    if (!isNewYear) return;

    const launchFirework = () => {
      spawnLocalFirework("auto", "HAPPY 2027!");
    };

    launchFirework();

    const interval = window.setInterval(launchFirework, 650);

    return () => window.clearInterval(interval);
  }, [isNewYear]);

  // ==========================================
  // COUNTDOWN DATA
  // ==========================================

  const countdownItems = [
    { label: "DAYS", value: timeLeft.days },
    { label: "HOURS", value: timeLeft.hours },
    { label: "MINUTES", value: timeLeft.minutes },
    { label: "SECONDS", value: timeLeft.seconds },
  ];

  // ==========================================
  // SAFETY GUIDE
  // ==========================================

  const dos = [
    "Maghanda ng first-aid kit at mga emergency contact number.",
    "Ilayo ang mga bata at alagang hayop sa mga paputok.",
    "Gumamit lamang ng legal na paputok at sundin ang mga tagubilin sa kaligtasan.",
    "Maghanda ng tubig o fire extinguisher kung sakaling magkaroon ng sunog.",
    "Uminom ng sapat na tubig at magdiwang nang responsable.",
    "Linisin at itapon nang maayos ang mga pinaggamitan ng paputok.",
  ];

  const donts = [
    "Huwag kailanman humawak ng paputok habang sinisindihan ito.",
    "Huwag itutok ang paputok sa ibang tao, bahay, o hayop.",
    "Huwag lapitan o pulutin ang paputok na hindi pumutok.",
    "Huwag gumamit ng paputok malapit sa mga madaling magliyab na bagay.",
    "Huwag hayaang humawak ng paputok ang mga bata.",
    "Huwag magmaneho o magsindi ng paputok kung nakainom ng alak.",
  ];

  const isSplitScreen = showVideo && !clearSky;

  return (
    <main
      ref={countdownPageRef}
      className="countdown-page min-h-screen relative overflow-x-hidden bg-[#080817] text-white flex flex-col items-center justify-start md:justify-center px-4 sm:px-6 pt-20 pb-12 sm:py-12"
    >
      {/* BACKGROUND EFFECTS */}

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#28205b_0%,_#080817_70%)]" />

      <div className="pointer-events-none absolute top-16 left-4 sm:left-10 w-48 sm:w-72 h-48 sm:h-72 bg-purple-600/20 blur-[120px] rounded-full" />

      <div className="pointer-events-none absolute bottom-10 right-4 sm:right-10 w-48 sm:w-72 h-48 sm:h-72 bg-pink-500/20 blur-[120px] rounded-full" />

      {/* STARS */}

      {Array.from({ length: 50 }).map((_, i) => (
        <div
          key={i}
          className="pointer-events-none absolute w-1 h-1 bg-white rounded-full animate-pulse"
          style={{
            top: `${(i * 37 + 13) % 100}%`,
            left: `${(i * 61 + 7) % 100}%`,
            animationDelay: `${(i % 10) * 0.3}s`,
            opacity: 0.2 + ((i * 17) % 8) / 10,
          }}
        />
      ))}

      {/* FIREWORKS */}

      <Fireworks
        fireworks={[...fireworks, ...autoFireworks].map((firework) => ({
          ...firework,
          name: firework.name,
        }))}
      />

      {/* FLOATING CONTROLS */}

      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 z-50 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={
            soundEnabled ? "Turn sound off" : "Enable fireworks sound"
          }
          title={
            soundEnabled ? "Turn sound off" : "Enable fireworks sound"
          }
          className="tv-control-button tv-sound-button flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm text-white backdrop-blur-xl hover:bg-white/20 transition"
        >
          {soundEnabled ? (
            <Volume2 size={18} />
          ) : (
            <VolumeX size={18} />
          )}

          <span className="hidden sm:inline">
            {soundEnabled ? "Sound On" : "Sound Off"}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={
            isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
          }
          title={
            isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
          }
          className="tv-control-button tv-fullscreen-button flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm text-white backdrop-blur-xl hover:bg-white/20 transition"
        >
          {isFullscreen ? (
            <Minimize2 size={18} />
          ) : (
            <Maximize2 size={18} />
          )}

          <span className="hidden sm:inline">
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setClearSky((current) => !current)}
          aria-label={clearSky ? "Show countdown" : "Clear sky"}
          title={clearSky ? "Show countdown" : "Clear sky"}
          className="tv-control-button tv-clear-button flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-600/35 px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm text-white backdrop-blur-xl hover:bg-purple-500/40 transition"
        >
          {clearSky ? (
            <Eye size={18} />
          ) : (
            <EyeOff size={18} />
          )}

          <span className="hidden sm:inline">
            {clearSky ? "Show Content" : "Clear Sky"}
          </span>
        </button>
      </div>

      {/* SPLIT-SCREEN WRAPPER: LEFT COUNTDOWN, RIGHT MAXIMIZED YOUTUBE VIDEO */}

      <div
        className={
          isSplitScreen
            ? "relative z-10 w-full max-w-[1640px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            : "relative z-10 w-full max-w-6xl"
        }
      >
        {!clearSky && (
          <section
            className={
              isSplitScreen
                ? "countdown-content lg:col-span-6 text-center"
                : "countdown-content w-full text-center"
            }
          >
            {/* HEADER */}

            <div className="flex justify-center mb-6 sm:mb-8">
              <div className="inline-flex items-center gap-2 px-4 sm:px-5 py-1.5 sm:py-2 rounded-full border border-purple-400/30 bg-purple-500/10 text-purple-200 text-xs sm:text-sm tracking-[0.2em] sm:tracking-widest">
                <Sparkles size={15} className="shrink-0" />
                <span>A NEW BEGINNING</span>
                <Sparkles size={15} className="shrink-0" />
              </div>
            </div>

            <p className="text-purple-300 uppercase tracking-[0.25em] sm:tracking-[0.4em] text-xs sm:text-sm md:text-base mb-3 sm:mb-5">
              The countdown to
            </p>

            <h1 className="countdown-year text-5xl sm:text-7xl md:text-9xl font-black tracking-tight mb-3 sm:mb-4 leading-none">
              <span className="bg-gradient-to-r from-purple-300 via-pink-300 to-yellow-200 bg-clip-text text-transparent">
                2027
              </span>
            </h1>

            <h2 className="text-xl sm:text-2xl md:text-4xl font-bold mb-4 sm:mb-5 px-2">
              {isNewYear
                ? "Happy New Year!"
                : "New Year is Almost Here!"}
            </h2>

            <p className="text-gray-400 text-sm sm:text-base max-w-xl mx-auto mb-8 sm:mb-12 leading-relaxed px-2">
              {isNewYear
                ? "A fresh chapter begins. May this year bring happiness, success, and endless possibilities!"
                : "New dreams, new opportunities, and new memories await. Let's welcome 2027 together!"}
            </p>

            {/* COUNTDOWN */}

            {isNewYear ? (
              <div className="flex flex-col items-center gap-4 sm:gap-5 px-2">
                <PartyPopper
                  size={64}
                  className="text-yellow-300 animate-bounce sm:w-[72px] sm:h-[72px]"
                />

                <p className="text-2xl sm:text-3xl md:text-5xl font-black text-yellow-200">
                  HAPPY NEW YEAR 2027!
                </p>

                <p className="text-purple-200 text-xs sm:text-sm tracking-[0.2em] sm:tracking-widest animate-pulse">
                  LET THE CELEBRATION BEGIN!
                </p>
              </div>
            ) : (
              <div className="countdown-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
                {countdownItems.map((item) => (
                  <div
                    key={item.label}
                    className="countdown-card min-w-0 group rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur-xl p-4 sm:p-6 md:p-9 shadow-2xl hover:border-purple-400/50 transition-all"
                  >
                    <div className="countdown-number text-4xl sm:text-6xl md:text-7xl font-black tabular-nums bg-gradient-to-b from-white to-purple-300 bg-clip-text text-transparent">
                      {String(item.value).padStart(2, "0")}
                    </div>

                    <div className="countdown-label mt-2 sm:mt-3 text-[11px] sm:text-xs md:text-sm tracking-[0.18em] sm:tracking-[0.25em] text-gray-400">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* DATE AND TIME */}

            <div className="countdown-date mt-8 sm:mt-12 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-gray-400 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <CalendarDays size={16} />
                January 1, 2027
              </div>

              <div className="flex items-center gap-2">
                <Clock size={16} />
                12:00 AM (PHT)
              </div>
            </div>

            {/* QR CODE AND SAFETY GUIDE */}

            <div className="countdown-info-grid mt-10 sm:mt-14 mx-auto max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
              {/* QR CODE */}

              <div className="countdown-qr-card min-w-0 rounded-3xl border border-purple-400/20 bg-white/[0.05] backdrop-blur-xl p-5 sm:p-6 md:p-8 shadow-2xl text-center flex flex-col items-center justify-center">
                <div className="flex items-center justify-center gap-2 text-purple-200 mb-3">
                  <PartyPopper size={20} className="shrink-0" />

                  <span className="font-bold tracking-wide text-sm sm:text-base">
                    LAUNCH YOUR FIREWORKS
                  </span>
                </div>

                <p className="text-gray-400 text-xs sm:text-sm mb-5 sm:mb-6 max-w-sm">
                  I-scan ang QR code, ilagay ang iyong pangalan, pumili ng
                  kulay, at ilunsad ang iyong sariling fireworks para makita
                  ng lahat!
                </p>

                <button
                  type="button"
                  onClick={launchQuickFirework}
                  className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-300/40 bg-gradient-to-r from-purple-600/80 to-pink-500/80 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-purple-500/20 hover:from-purple-500 hover:to-pink-400 active:scale-95 transition"
                >
                  <Sparkles size={16} className="shrink-0" />
                  <span>Test Launch Firework</span>
                </button>

                <div className="inline-flex rounded-2xl bg-white p-2.5 sm:p-3 max-w-full">
                  <QRCodeSVG
                    value={guestUrl}
                    size={156}
                    level="H"
                    includeMargin
                    className="w-36 h-36 sm:w-[170px] sm:h-[170px]"
                  />
                </div>

                <div className="mt-5 flex items-center justify-center gap-2 text-purple-200 text-xs sm:text-sm">
                  <Users size={16} className="shrink-0" />

                
                </div>

                <p className="text-gray-500 text-xs mt-3 break-all max-w-full">
                  {guestUrl}
                </p>
              </div>

              {/* SAFETY GUIDE */}

              <div className="countdown-safety-card min-w-0 rounded-3xl border border-white/10 bg-white/[0.05] backdrop-blur-xl p-5 sm:p-6 md:p-8 shadow-2xl text-left">
                <div className="flex items-center gap-2 mb-5 sm:mb-6">
                  <Sparkles
                    className="text-yellow-300 shrink-0"
                    size={22}
                  />

                  <h3 className="font-bold text-base sm:text-lg text-white">
                    GABAY SA LIGTAS NA BAGONG TAON
                  </h3>
                </div>

                <div className="mb-6 sm:mb-7">
                  <h4 className="flex items-center gap-2 text-green-300 font-bold tracking-wider text-xs sm:text-sm mb-3 sm:mb-4">
                    <span className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-green-500/20 shrink-0">
                      ✓
                    </span>

                    MGA DAPAT GAWIN
                  </h4>

                  <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-gray-300">
                    {dos.map((tip, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-2.5 sm:gap-3"
                      >
                        <span className="text-green-400 font-bold shrink-0">
                          ✓
                        </span>

                        <span className="leading-relaxed">
                          {tip}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-white/10 my-4 sm:my-5" />

                <div>
                  <h4 className="flex items-center gap-2 text-red-300 font-bold tracking-wider text-xs sm:text-sm mb-3 sm:mb-4">
                    <span className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-red-500/20 shrink-0">
                      ✕
                    </span>

                    MGA HINDI DAPAT GAWIN
                  </h4>

                  <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-gray-300">
                    {donts.map((tip, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-2.5 sm:gap-3"
                      >
                        <span className="text-red-400 font-bold shrink-0">
                          ✕
                        </span>

                        <span className="leading-relaxed">
                          {tip}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 sm:mt-7 rounded-xl border border-yellow-400/20 bg-yellow-400/10 p-3.5 sm:p-4">
                  <p className="text-yellow-200 text-xs leading-relaxed">
                    <strong>PAALALA:</strong> Ipagdiwang ang Bagong Taon
                    nang ligtas at responsable. Huwag hayaang masira ng
                    aksidente ang masayang pagsalubong sa 2027.
                    Kaligtasan ng bawat isa ang pinakamahalaga!
                  </p>
                </div>
              </div>
            </div>

            {/* FOOTER */}

            <div className="mt-12 sm:mt-16 text-gray-500 text-[11px] sm:text-xs tracking-[0.2em] sm:tracking-widest px-2">
              MADE WITH ✨ FOR A BRIGHTER YEAR AHEAD
            </div>
          </section>
        )}

        {/* YOUTUBE BACKGROUND MUSIC & RIGHT-SCREEN VIDEO SLOT */}

        <div
          className={
            isSplitScreen
              ? "lg:col-span-6 lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]"
              : ""
          }
        >
          <YouTubeBackgroundMusic
            showVideo={showVideo}
            onShowVideoChange={setShowVideo}
          />
        </div>
      </div>
    </main>
  );
}

// ==========================================
// APP ROUTER
// ==========================================

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Countdown />} />
        <Route path="/guest" element={<Guest />} />
      </Routes>
    </BrowserRouter>
  );
}
