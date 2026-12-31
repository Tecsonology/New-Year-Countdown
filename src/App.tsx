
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

import "./App.css";
import YouTubeBackgroundMusic from "./components/YoutubeBackgroundMusic";

function Countdown() {
  const targetDate = new Date("2027-01-01T00:00:00+08:00").getTime();

  const calculateTimeLeft = () => {
    const difference = targetDate - Date.now();

    if (difference <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    }

    return {
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
      seconds: Math.floor((difference / 1000) % 60),
    };
  };

  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft);
  const [fireworks, setFireworks] = useState<FireworkEvent[]>([]);
  const [autoFireworks, setAutoFireworks] = useState<FireworkEvent[]>([]);
  const [clearSky, setClearSky] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const previousFireworkIds = useRef<Set<string>>(new Set());
  const hasInitializedFireworks = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  const guestUrl = "https://onlineputukan.vercel.app/guest";

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Firebase live fireworks listener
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

        // Play sound only for newly added guest fireworks.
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

  // Keep sound preference updated
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const isNewYear =
    timeLeft.days === 0 &&
    timeLeft.hours === 0 &&
    timeLeft.minutes === 0 &&
    timeLeft.seconds === 0;

  // Enable or disable fireworks sound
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

      // Small preview explosion
      playFireworkSound();
    } catch (error) {
      console.error("Unable to enable fireworks sound:", error);
    }
  };

  // Automatic midnight grand finale
  useEffect(() => {
    if (!isNewYear) return;

    const colors = [
      "#ff4d6d",
      "#ffd166",
      "#06d6a0",
      "#4cc9f0",
      "#c77dff",
      "#ffffff",
      "#ff9f1c",
    ];

    const launchFirework = () => {
      const now = Date.now();

      const event: FireworkEvent = {
        id: `auto-${now}-${Math.random()}`,
        name: "HAPPY 2027!",
        color: colors[Math.floor(Math.random() * colors.length)],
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

    launchFirework();

    const interval = window.setInterval(launchFirework, 650);

    return () => window.clearInterval(interval);
  }, [isNewYear]);

  const countdownItems = [
    { label: "DAYS", value: timeLeft.days },
    { label: "HOURS", value: timeLeft.hours },
    { label: "MINUTES", value: timeLeft.minutes },
    { label: "SECONDS", value: timeLeft.seconds },
  ];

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

  return (
    <main className="min-h-screen relative overflow-hidden bg-[#080817] text-white flex items-center justify-center px-6 py-12">

      {/* Background effects */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#28205b_0%,_#080817_70%)]" />

      <div className="absolute top-20 left-10 w-72 h-72 bg-purple-600/20 blur-[120px] rounded-full" />
      <div className="absolute bottom-10 right-10 w-72 h-72 bg-pink-500/20 blur-[120px] rounded-full" />

      {/* Stars */}
      {Array.from({ length: 50 }).map((_, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 bg-white rounded-full animate-pulse"
          style={{
            top: `${(i * 37 + 13) % 100}%`,
            left: `${(i * 61 + 7) % 100}%`,
            animationDelay: `${(i % 10) * 0.3}s`,
            opacity: 0.2 + ((i * 17) % 8) / 10,
          }}
        />
      ))}

      {/* Fireworks */}
      <Fireworks
        fireworks={[...fireworks, ...autoFireworks].map((firework) => ({
          ...firework,
          name: clearSky ? "" : firework.name,
        }))}
      />

      {/* Floating controls */}
      <div className="fixed top-5 right-5 z-50 flex items-center gap-2">

        <button
          onClick={toggleSound}
          title={soundEnabled ? "Turn sound off" : "Enable fireworks sound"}
          className="flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-4 py-3 text-sm text-white backdrop-blur-xl hover:bg-white/20 transition"
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}

          <span className="hidden sm:inline">
            {soundEnabled ? "Sound On" : "Sound Off"}
          </span>
        </button>

        <button
          onClick={() => setClearSky((current) => !current)}
          title={clearSky ? "Show countdown" : "Clear sky"}
          className="flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-600/30 px-4 py-3 text-sm text-white backdrop-blur-xl hover:bg-purple-500/40 transition"
        >
          {clearSky ? <Eye size={18} /> : <EyeOff size={18} />}

          <span className="hidden sm:inline">
            {clearSky ? "Show Content" : "Clear Sky"}
          </span>
        </button>

        <YouTubeBackgroundMusic />

      </div>

      {/* Main content */}
      {!clearSky && (
        <section className="relative z-10 w-full max-w-6xl text-center">

          {/* Header */}
          <div className="flex justify-center mb-8">
            <div className="flex items-center gap-2 px-5 py-2 rounded-full border border-purple-400/30 bg-purple-500/10 text-purple-200 text-sm tracking-widest">
              <Sparkles size={16} />
              A NEW BEGINNING
              <Sparkles size={16} />
            </div>
          </div>

          <p className="text-purple-300 uppercase tracking-[0.4em] text-sm md:text-base mb-5">
            The countdown to
          </p>

          <h1 className="text-6xl md:text-9xl font-black tracking-tight mb-4">
            <span className="bg-gradient-to-r from-purple-300 via-pink-300 to-yellow-200 bg-clip-text text-transparent">
              2027
            </span>
          </h1>

          <h2 className="text-2xl md:text-4xl font-bold mb-5">
            {isNewYear ? "Happy New Year!" : "New Year is Almost Here!"}
          </h2>

          <p className="text-gray-400 max-w-xl mx-auto mb-12 leading-relaxed">
            {isNewYear
              ? "A fresh chapter begins. May this year bring happiness, success, and endless possibilities!"
              : "New dreams, new opportunities, and new memories await. Let's welcome 2027 together!"}
          </p>

          {/* Countdown */}
          {isNewYear ? (
            <div className="flex flex-col items-center gap-5">
              <PartyPopper
                size={72}
                className="text-yellow-300 animate-bounce"
              />

              <p className="text-3xl md:text-5xl font-black text-yellow-200">
                HAPPY NEW YEAR 2027!
              </p>

              <p className="text-purple-200 text-sm tracking-widest animate-pulse">
                LET THE CELEBRATION BEGIN!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {countdownItems.map((item) => (
                <div
                  key={item.label}
                  className="group rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur-xl p-6 md:p-9 shadow-2xl hover:border-purple-400/50 transition-all"
                >
                  <div className="text-5xl md:text-7xl font-black tabular-nums bg-gradient-to-b from-white to-purple-300 bg-clip-text text-transparent">
                    {String(item.value).padStart(2, "0")}
                  </div>

                  <div className="mt-3 text-xs md:text-sm tracking-[0.25em] text-gray-400">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Date and time */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-gray-400 text-sm">
            <div className="flex items-center gap-2">
              <CalendarDays size={16} />
              January 1, 2027
            </div>

            <div className="flex items-center gap-2">
              <Clock size={16} />
              12:00 AM (PHT)
            </div>
          </div>

          {/* Community Fireworks QR + Safety Guide */}
          <div className="mt-14 mx-auto max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">

            {/* LEFT: QR CODE */}
            <div className="rounded-3xl border border-purple-400/20 bg-white/[0.05] backdrop-blur-xl p-6 md:p-8 shadow-2xl text-center">

              <div className="flex items-center justify-center gap-2 text-purple-200 mb-3">
                <PartyPopper size={20} />
                <span className="font-bold tracking-wide">
                  LAUNCH YOUR FIREWORKS
                </span>
              </div>

              <p className="text-gray-400 text-sm mb-6">
                I-scan ang QR code, ilagay ang iyong pangalan,
                pumili ng kulay, at ilunsad ang iyong sariling
                fireworks para makita ng lahat!
              </p>

              <div className="inline-flex rounded-2xl bg-white p-3">
                <QRCodeSVG
                  value={guestUrl}
                  size={170}
                  level="H"
                  includeMargin
                />
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-purple-200 text-sm">
                <Users size={16} />
                <span>{fireworks.length} kamakailang fireworks</span>
              </div>

              <p className="text-gray-500 text-xs mt-3 break-all">
                {guestUrl}
              </p>
            </div>

            {/* RIGHT: SAFETY GUIDE */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.05] backdrop-blur-xl p-6 md:p-8 shadow-2xl text-left">

              <div className="flex items-center gap-2 mb-6">
                <Sparkles className="text-yellow-300" size={22} />
                <h3 className="font-bold text-lg text-white">
                  GABAY SA LIGTAS NA BAGONG TAON
                </h3>
              </div>

              {/* MGA DAPAT GAWIN */}
              <div className="mb-7">
                <h4 className="flex items-center gap-2 text-green-300 font-bold tracking-wider text-sm mb-4">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-green-500/20">
                    ✓
                  </span>
                  MGA DAPAT GAWIN
                </h4>

                <ul className="space-y-3 text-sm text-gray-300">
                  {dos.map((tip, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className="text-green-400 font-bold">✓</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-white/10 my-5" />

              {/* MGA HINDI DAPAT GAWIN */}
              <div>
                <h4 className="flex items-center gap-2 text-red-300 font-bold tracking-wider text-sm mb-4">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-red-500/20">
                    ✕
                  </span>
                  MGA HINDI DAPAT GAWIN
                </h4>

                <ul className="space-y-3 text-sm text-gray-300">
                  {donts.map((tip, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className="text-red-400 font-bold">✕</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* PAALALA */}
              <div className="mt-7 rounded-xl border border-yellow-400/20 bg-yellow-400/10 p-4">
                <p className="text-yellow-200 text-xs leading-relaxed">
                  <strong>PAALALA:</strong> Ipagdiwang ang Bagong Taon
                  nang ligtas at responsable. Huwag hayaang masira
                  ng aksidente ang masayang pagsalubong sa 2027.
                  Kaligtasan ng bawat isa ang pinakamahalaga!
                </p>
              </div>

            </div>
          </div>

          {/* Footer */}
          <div className="mt-16 text-gray-600 text-xs tracking-widest">
            MADE WITH ✨ FOR A BRIGHTER YEAR AHEAD
          </div>

        </section>
      )}
    </main>
  );
}

// Application routes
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
