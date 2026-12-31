
import { useState } from "react";
import { ref, push, set, serverTimestamp } from "firebase/database";
import { db } from "../firebase";
import { PartyPopper, Sparkles, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const COLORS = [
  "#ff4d6d",
  "#ffd166",
  "#06d6a0",
  "#4cc9f0",
  "#c77dff",
  "#ffffff",
];

export default function Guest() {
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const launchFireworks = async () => {
    if (!name.trim()) {
      setMessage("Please enter your name first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const newFirework = push(ref(db, "fireworks"));

      await set(newFirework, {
        name: name.trim().slice(0, 24),
        color,
        x: Math.floor(Math.random() * 60) + 20,
        y: Math.floor(Math.random() * 45) + 15,
        createdAt: serverTimestamp(),
      });

      setMessage("Your fireworks are launched! 🎆");
    } catch (error) {
      console.error("Fireworks error:", error);
      setMessage("Unable to launch fireworks. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#080817] text-white px-6 py-12">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-8 transition"
        >
          <ArrowLeft size={18} />
          Back to countdown
        </Link>

        <div className="rounded-3xl border border-purple-400/20 bg-white/[0.05] backdrop-blur-xl p-7 md:p-9 shadow-2xl">
          <div className="flex justify-center mb-5">
            <div className="p-4 rounded-2xl bg-purple-500/10 text-purple-300">
              <PartyPopper size={36} />
            </div>
          </div>

          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 text-purple-300 text-xs tracking-[0.3em] mb-3">
              <Sparkles size={14} />
              BE PART OF THE CELEBRATION
              <Sparkles size={14} />
            </div>

            <h1 className="text-3xl font-black mb-3">
              Launch Your Fireworks
            </h1>

            <p className="text-gray-400 text-sm leading-relaxed">
              Send your fireworks into the sky and let everyone see your
              celebration as we welcome 2027!
            </p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Your name / New Year's messae or resolution
              </label>

              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={24}
                placeholder="Enter your name"
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-purple-400 transition placeholder:text-gray-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Choose your fireworks color
              </label>

              <div className="flex items-center justify-between gap-3">
                {COLORS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setColor(item)}
                    aria-label={`Choose ${item}`}
                    className={`w-10 h-10 rounded-full border-2 transition ${
                      color === item
                        ? "border-white scale-110 shadow-lg"
                        : "border-white/20 hover:scale-105"
                    }`}
                    style={{ backgroundColor: item }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={launchFireworks}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 px-5 py-4 font-bold text-white shadow-lg shadow-purple-900/30 hover:scale-[1.02] transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <PartyPopper size={20} />
              {loading ? "Launching..." : "Launch Fireworks"}
            </button>

            {message && (
              <p className="text-center text-sm text-purple-200">
                {message}
              </p>
            )}
          </div>

          <p className="text-center text-gray-600 text-xs mt-8">
            MADE WITH ✨ FOR A BRIGHTER YEAR AHEAD
          </p>
        </div>
      </div>
    </main>
  );
}
