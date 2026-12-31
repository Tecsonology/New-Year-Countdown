import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Music,
  Music2,
  Pause,
  Play,
  Search,
  X,
  SkipBack,
  SkipForward,
  ListMusic,
  Plus,
  Trash2,
  Volume2,
  CheckCircle2,
  Tv,
  Sparkles,
} from "lucide-react";

const API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY;

type YouTubeVideo = {
  id: {
    videoId: string;
  };
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails: {
      medium?: { url: string };
      default?: { url: string };
    };
  };
};

type YouTubeBackgroundMusicProps = {
  showVideo?: boolean;
  onShowVideoChange?: (visible: boolean) => void;
};

// SMART TV KEYBOARD LAYOUT
const tvKeyboardRows = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["SHIFT", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
  ["SPACE", "CLEAR", "SEARCH"],
];

const QUERY_SUFFIX_SUGGESTIONS = [
  "official audio",
  "lyrics",
  "live",
  "karaoke",
  "remix",
];

function cleanSearchTitle(title: string) {
  return title
    .replace(
      /\(official.*?\)|\[official.*?\]|\(lyrics.*?\)|\[lyrics.*?\]|\(audio.*?\)|\[audio.*?\]/gi,
      ""
    )
    .replace(/feat\..*$/i, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function YouTubeBackgroundMusic({
  showVideo: controlledShowVideo,
  onShowVideoChange,
}: YouTubeBackgroundMusicProps) {
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [queue, setQueue] = useState<YouTubeVideo[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [showControls, setShowControls] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [internalShowVideo, setInternalShowVideo] = useState(false);

  const showVideo = controlledShowVideo ?? internalShowVideo;
  const setShowVideo = useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      const next =
        typeof value === "function" ? value(showVideo) : value;
      if (onShowVideoChange) {
        onShowVideoChange(next);
      } else {
        setInternalShowVideo(next);
      }
    },
    [onShowVideoChange, showVideo]
  );

  // TV KEYBOARD STATES
  const [selectedKey, setSelectedKey] = useState({
    row: 0,
    col: 0,
  });

  const [shiftEnabled, setShiftEnabled] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const searchFormRef = useRef<HTMLFormElement>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const playedVideoIdsRef = useRef<Set<string>>(new Set());

  const currentSong = queue[currentIndex] || null;
  const videoId = currentSong?.id.videoId;

  const searchSuggestions = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const lower = trimmed.toLowerCase();
    const localMatches = [...videos, ...queue]
      .map((item) => cleanSearchTitle(item.snippet.title))
      .filter(
        (title) =>
          title &&
          title.toLowerCase().includes(lower) &&
          title.toLowerCase() !== lower
      );

    const suffixMatches = QUERY_SUFFIX_SUGGESTIONS.filter(
      (suffix) => !lower.includes(suffix)
    ).map((suffix) => `${trimmed} ${suffix}`);

    return Array.from(new Set([...localMatches, ...suffixMatches])).slice(0, 5);
  }, [query, videos, queue]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);

    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (videoId) {
      playedVideoIdsRef.current.add(videoId);
    }
  }, [videoId]);

  const runSearch = useCallback(async (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    if (!API_KEY) {
      setError("YouTube API key is missing.");
      return;
    }

    setLoading(true);
    setError("");
    setVideos([]);

    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        maxResults: "10",
        q: trimmed,
        key: API_KEY,
      });

      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error?.message || "Unable to search YouTube."
        );
      }

      setVideos(data.items || []);

      if (!data.items?.length) {
        setError("No music found. Try another search.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // SEARCH YOUTUBE
  const searchMusic = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(query);
  };

  const applySuggestion = (suggestion: string) => {
    setQuery(suggestion);
    void runSearch(suggestion);
  };

  // AUTO-PLAY NEXT RELATED SONG WHEN QUEUE ENDS
  const playRelatedSong = useCallback(async () => {
    if (!API_KEY || !currentSong) {
      setPlaying(false);
      return;
    }

    const baseTitle = cleanSearchTitle(currentSong.snippet.title);
    const searchTerm =
      `${baseTitle || currentSong.snippet.channelTitle} ${currentSong.snippet.channelTitle}`.trim();

    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        maxResults: "8",
        q: searchTerm,
        key: API_KEY,
      });

      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params}`
      );
      const data = await response.json();

      if (!response.ok || !Array.isArray(data.items)) {
        setPlaying(false);
        return;
      }

      const candidate = (data.items as YouTubeVideo[]).find(
        (item) =>
          item.id?.videoId &&
          item.id.videoId !== currentSong.id.videoId &&
          !playedVideoIdsRef.current.has(item.id.videoId)
      );

      if (!candidate) {
        setPlaying(false);
        return;
      }

      setQueue((previous) => {
        const nextQueue = [...previous, candidate];
        setCurrentIndex(nextQueue.length - 1);
        return nextQueue;
      });
      setPlaying(true);
      showToast(`Auto-playing related: ${candidate.snippet.title}`);
    } catch {
      setPlaying(false);
    }
  }, [currentSong, showToast]);

  // ADD SONG TO QUEUE
  const addToQueue = (video: YouTubeVideo) => {
    let added = false;

    setQueue((previous) => {
      if (
        previous.some((song) => song.id.videoId === video.id.videoId)
      ) {
        return previous;
      }

      added = true;
      return [...previous, video];
    });

    showToast(
      added
        ? `Added to playlist: ${video.snippet.title}`
        : `Already in playlist: ${video.snippet.title}`
    );
  };

  // PLAY SONG IMMEDIATELY
  const playNow = (video: YouTubeVideo) => {
    setQueue((previous) => {
      const existingIndex = previous.findIndex(
        (song) => song.id.videoId === video.id.videoId
      );

      if (existingIndex !== -1) {
        setCurrentIndex(existingIndex);
        return previous;
      }

      const nextQueue = [...previous, video];
      setCurrentIndex(nextQueue.length - 1);

      return nextQueue;
    });

    setPlaying(true);
    setShowVideo(true);
    setShowSearch(false);
  };

  // PLAY A SPECIFIC QUEUED SONG
  const playFromQueue = (index: number) => {
    setCurrentIndex(index);
    setPlaying(true);
  };

  // NEXT SONG
  const nextSong = useCallback(() => {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((previous) => previous + 1);
      setPlaying(true);
    } else {
      void playRelatedSong();
    }
  }, [currentIndex, queue.length, playRelatedSong]);

  // PREVIOUS SONG
  const previousSong = () => {
    if (currentIndex > 0) {
      setCurrentIndex((previous) => previous - 1);
      setPlaying(true);
    }
  };

  // TOGGLE PLAYBACK
  const toggleMusic = () => {
    if (!currentSong) {
      setShowQueue(false);
      setShowSearch(true);
      return;
    }

    setPlaying((previous) => !previous);
  };

  // REMOVE SONG FROM QUEUE
  const removeFromQueue = (index: number) => {
    setQueue((previous) => {
      const updated = previous.filter((_, i) => i !== index);

      if (index === currentIndex) {
        if (updated.length === 0) {
          setCurrentIndex(-1);
          setPlaying(false);
          setShowVideo(false);
        } else {
          const nextIndex = Math.min(index, updated.length - 1);

          setCurrentIndex(nextIndex);
          setPlaying(true);
        }
      } else if (index < currentIndex) {
        setCurrentIndex((previousIndex) => previousIndex - 1);
      }

      return updated;
    });
  };

  // CLEAR QUEUE
  const clearQueue = () => {
    setQueue([]);
    setCurrentIndex(-1);
    setPlaying(false);
    setShowVideo(false);
  };

  // ==========================================
  // SMART TV VIRTUAL KEYBOARD
  // ==========================================

  const pressVirtualKey = (key: string) => {
    if (key === "SHIFT") {
      setShiftEnabled((previous) => !previous);
      return;
    }

    if (key === "⌫") {
      setQuery((previous) => previous.slice(0, -1));
      return;
    }

    if (key === "SPACE") {
      setQuery((previous) => previous + " ");
      return;
    }

    if (key === "CLEAR") {
      setQuery("");
      return;
    }

    if (key === "SEARCH") {
      searchFormRef.current?.requestSubmit();
      return;
    }

    const character = shiftEnabled ? key : key.toLowerCase();

    setQuery((previous) => previous + character);
  };

  // SMART TV / ANDROID TV REMOTE NAVIGATION
  useEffect(() => {
    const keyMap: Record<string, string> = {
      "19": "ArrowUp",
      "20": "ArrowDown",
      "21": "ArrowLeft",
      "22": "ArrowRight",
      "23": "Enter",
      "66": "Enter",
    };

    const isVisible = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        !element.hasAttribute("disabled")
      );
    };

    const handleTVRemote = (event: KeyboardEvent) => {
      const mappedKey = keyMap[String(event.keyCode)] || event.key;
      const target = event.target as HTMLElement | null;
      const isTextEntry =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (
        ["Escape", "Back", "BrowserBack", "GoBack"].includes(mappedKey) ||
        event.keyCode === 4
      ) {
        if (showSearch) {
          event.preventDefault();
          setShowSearch(false);
          return;
        }
        if (showQueue) {
          event.preventDefault();
          setShowQueue(false);
          return;
        }
        if (showVideo) {
          event.preventDefault();
          setShowVideo(false);
          return;
        }
        if (showControls) {
          event.preventDefault();
          setShowControls(false);
          return;
        }
        return;
      }

      if (mappedKey === "Enter" && event.key !== "Enter") {
        event.preventDefault();
        (document.activeElement as HTMLElement | null)?.click();
        return;
      }

      const directions = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (!directions.includes(mappedKey)) return;

      if (
        isTextEntry &&
        (mappedKey === "ArrowLeft" || mappedKey === "ArrowRight")
      ) {
        return;
      }

      const focusable = Array.from(
        document.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(isVisible);

      if (!focusable.length) return;
      event.preventDefault();

      const active = document.activeElement as HTMLElement | null;
      const current = active && focusable.includes(active) ? active : null;
      if (!current) {
        focusable[0].focus();
        focusable[0].scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }

      const currentRect = current.getBoundingClientRect();
      const cx = currentRect.left + currentRect.width / 2;
      const cy = currentRect.top + currentRect.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const candidate of focusable) {
        if (candidate === current) continue;
        const rect = candidate.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const dx = x - cx;
        const dy = y - cy;

        const inDirection =
          mappedKey === "ArrowRight"
            ? dx > 4
            : mappedKey === "ArrowLeft"
              ? dx < -4
              : mappedKey === "ArrowDown"
                ? dy > 4
                : dy < -4;
        if (!inDirection) continue;

        const primary =
          mappedKey === "ArrowLeft" || mappedKey === "ArrowRight"
            ? Math.abs(dx)
            : Math.abs(dy);
        const secondary =
          mappedKey === "ArrowLeft" || mappedKey === "ArrowRight"
            ? Math.abs(dy)
            : Math.abs(dx);
        const score = primary + secondary * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      }

      if (best) {
        best.focus();
        best.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "smooth",
        });
      }
    };

    window.addEventListener("keydown", handleTVRemote, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleTVRemote, { capture: true });
  }, [showSearch, showQueue, showVideo, showControls, setShowVideo]);

  // RESET KEYBOARD POSITION WHEN SEARCH OPENS
  useEffect(() => {
    if (showSearch) {
      setSelectedKey({ row: 0, col: 0 });
    }
  }, [showSearch]);

  // ==========================================
  // YOUTUBE PLAYER EVENTS
  // ==========================================

  useEffect(() => {
    if (!videoId || !playing) return;

    const iframe = iframeRef.current;

    if (!iframe) return;

    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== "https://www.youtube-nocookie.com" &&
        event.origin !== "https://www.youtube.com"
      ) {
        return;
      }

      if (typeof event.data !== "string") return;

      try {
        const data = JSON.parse(event.data);

        if (data.event === "onStateChange" && data.info === 0) {
          nextSong();
        }
      } catch {
        // Ignore unrelated player messages.
      }
    };

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [videoId, playing, nextSong]);

  const panelTop = showControls ? 116 : 68;

  return (
    <>
      <style>{`
        .tv-music-panel button,
        .tv-music-panel input,
        button:focus-visible,
        input:focus-visible {
          outline: 3px solid #c4b5fd !important;
          outline-offset: 3px !important;
          box-shadow: 0 0 0 5px rgba(167,139,250,.22), 0 0 18px rgba(167,139,250,.55) !important;
        }
        @media (min-width: 900px) {
          .tv-music-panel {
            width: min(560px, calc(100vw - 48px)) !important;
            max-height: 78vh !important;
            padding: 22px !important;
          }
          .tv-music-panel button { min-height: 44px; }
          .tv-music-panel input { min-height: 48px; font-size: 16px; }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; }
        }
      `}</style>

      {/* PLAYLIST TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: currentSong ? (showControls ? 192 : 92) : 20,
            left: 16,
            zIndex: 10002,
            display: "flex",
            alignItems: "center",
            gap: 8,
            maxWidth: "min(360px, calc(100vw - 32px))",
            padding: "10px 14px",
            borderRadius: 12,
            background: "rgba(35, 20, 78, 0.96)",
            border: "1px solid rgba(196, 181, 253, 0.45)",
            color: "#f5f3ff",
            fontSize: 12,
            fontWeight: 600,
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.4)",
            backdropFilter: "blur(14px)",
          }}
        >
          <CheckCircle2
            size={16}
            style={{ color: "#a78bfa", flexShrink: 0 }}
          />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {toastMessage}
          </span>
        </div>
      )}

      {/* YOUTUBE PLAYER (HIDDEN OR MAXIMIZED RIGHT SCREEN) */}
      {videoId && (
        <div
          style={
            showVideo
              ? {
                  position: "relative",
                  width: "100%",
                  height: "100%",
                  minHeight: "min(62vh, 520px)",
                  borderRadius: 24,
                  overflow: "hidden",
                  background: "rgba(12,8,28,0.96)",
                  border: "1px solid rgba(196,181,253,0.35)",
                  boxShadow: "0 20px 60px rgba(0,0,0,0.55)",
                  display: "flex",
                  flexDirection: "column",
                }
              : {
                  position: "fixed",
                  width: 1,
                  height: 1,
                  opacity: 0,
                  pointerEvents: "none",
                  overflow: "hidden",
                }
          }
        >
          {showVideo && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 14px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
                background: "rgba(20,12,43,0.95)",
                color: "white",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 0,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <Tv size={16} style={{ color: "#c4b5fd", flexShrink: 0 }} />
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {currentSong?.snippet.title}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowVideo(false)}
                aria-label="Hide video"
                title="Hide video"
                style={{
                  ...iconButton,
                  minWidth: 36,
                  minHeight: 36,
                  padding: 6,
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div
            style={{
              position: "relative",
              flex: 1,
              width: "100%",
              minHeight: 320,
            }}
          >
            <iframe
              key={videoId}
              ref={iframeRef}
              src={
                `https://www.youtube-nocookie.com/embed/${videoId}` +
                `?autoplay=${playing ? 1 : 0}` +
                `&playsinline=1` +
                `&controls=1` +
                `&enablejsapi=1` +
                `&origin=${encodeURIComponent(window.location.origin)}`
              }
              title="YouTube Background Music"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                border: 0,
              }}
            />
          </div>
        </div>
      )}

      {/* MUSIC CONTROLS */}
      <div
        style={{
          position: "fixed",
          top: 16,
          left: 16,
          zIndex: 10000,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 8,
          maxWidth: "calc(100vw - 32px)",
        }}
      >
        <button
          type="button"
          aria-expanded={showControls}
          onClick={() => {
            setShowControls((previous) => {
              const next = !previous;

              if (!next) {
                setShowSearch(false);
                setShowQueue(false);
              }

              return next;
            });
          }}
          style={{
            ...buttonStyle,
            border: "1px solid rgba(196,181,253,0.45)",
            background: showControls
              ? "rgba(124,58,237,0.75)"
              : "rgba(25,15,55,0.95)",
          }}
        >
          {showControls ? <X size={17} /> : <Music size={17} />}

          <span>{showControls ? "Close Music" : "Music"}</span>

          {playing && !showControls && (
            <Volume2 size={15} style={{ color: "#c4b5fd" }} />
          )}
        </button>

        {showControls && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
            }}
          >
            <button type="button" onClick={toggleMusic} style={buttonStyle}>
              {playing ? <Pause size={17} /> : <Play size={17} />}
              {playing ? "Pause" : "Play Music"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowQueue(false);
                setShowSearch((previous) => !previous);
              }}
              style={buttonStyle}
            >
              <Search size={17} />
              Search
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSearch(false);
                setShowQueue((previous) => !previous);
              }}
              style={buttonStyle}
            >
              <ListMusic size={17} />
              Queue ({queue.length})
            </button>

            {currentSong && (
              <button
                type="button"
                onClick={() => setShowVideo((previous) => !previous)}
                style={{
                  ...buttonStyle,
                  background: showVideo
                    ? "rgba(124,58,237,0.75)"
                    : "rgba(25,15,55,0.95)",
                }}
              >
                <Tv size={17} />
                {showVideo ? "Hide Video" : "Video"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* ====================================== */}
      {/* YOUTUBE SEARCH PANEL */}
      {/* ====================================== */}

      {showSearch && (
        <div className="tv-music-panel" style={{ ...panelStyle, top: panelTop }}>
          <div style={headerStyle}>
            <strong
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Music2 size={18} />
              Search YouTube Music
            </strong>

            <button
              type="button"
              onClick={() => setShowSearch(false)}
              style={iconButton}
            >
              <X size={19} />
            </button>
          </div>

          {/* SEARCH INPUT */}
          <form
            ref={searchFormRef}
            onSubmit={searchMusic}
            style={{
              display: "flex",
              gap: 8,
            }}
          >
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search songs or artists..."
              style={inputStyle}
            />

            <button type="submit" disabled={loading} style={searchButton}>
              {loading ? "..." : <Search size={18} />}
            </button>
          </form>

          {/* SEARCH SUGGESTIONS ABOVE KEYBOARD */}
          {query.trim().length > 0 && (
            <div
              style={{
                marginTop: 12,
                padding: "10px 12px",
                borderRadius: 12,
                background: "rgba(167,139,250,0.1)",
                border: "1px solid rgba(196,181,253,0.28)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#ddd6fe",
                  marginBottom: 8,
                }}
              >
                <Sparkles size={13} />
                <span>Suggestions for &ldquo;{query.trim()}&rdquo;</span>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                {searchSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => applySuggestion(suggestion)}
                    style={{
                      minHeight: 34,
                      padding: "6px 11px",
                      borderRadius: 999,
                      border: "1px solid rgba(196,181,253,0.35)",
                      background: "rgba(25,15,55,0.9)",
                      color: "#f5f3ff",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ================================== */}
          {/* SMART TV VIRTUAL KEYBOARD */}
          {/* ================================== */}

          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 14,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: "#b8accf",
                marginBottom: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 5,
              }}
            >
              <span>TV REMOTE KEYBOARD</span>

              <span>↑ ↓ ← → Navigate · OK Select</span>
            </div>

            <div style={{ display: "grid", gap: 7 }}>
              {tvKeyboardRows.map((row, rowIndex) => (
                <div
                  key={rowIndex}
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: 5,
                  }}
                >
                  {row.map((key, colIndex) => {
                    const isSelected =
                      selectedKey.row === rowIndex &&
                      selectedKey.col === colIndex;

                    const isSpecial = [
                      "SHIFT",
                      "⌫",
                      "SPACE",
                      "CLEAR",
                      "SEARCH",
                    ].includes(key);

                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={
                          key === "⌫"
                            ? "Backspace"
                            : key === "SPACE"
                              ? "Space"
                              : key
                        }
                        onClick={() => {
                          setSelectedKey({ row: rowIndex, col: colIndex });
                          pressVirtualKey(key);
                        }}
                        onFocus={() =>
                          setSelectedKey({ row: rowIndex, col: colIndex })
                        }
                        onMouseEnter={() =>
                          setSelectedKey({ row: rowIndex, col: colIndex })
                        }
                        style={{
                          flex:
                            key === "SPACE"
                              ? 3
                              : key === "CLEAR" || key === "SEARCH"
                                ? 1.5
                                : 1,
                          minWidth: 0,
                          height: 38,
                          borderRadius: 7,
                          border: isSelected
                            ? "2px solid #c4b5fd"
                            : "1px solid rgba(255,255,255,0.12)",
                          background: isSelected
                            ? "#a78bfa"
                            : isSpecial
                              ? "rgba(124,58,237,0.35)"
                              : "rgba(255,255,255,0.08)",
                          color: isSelected ? "#1b1234" : "white",
                          fontSize: key.length > 1 ? 9 : 13,
                          fontWeight: 700,
                          cursor: "pointer",
                          boxShadow: isSelected
                            ? "0 0 14px rgba(167,139,250,0.65)"
                            : "none",
                          transition: "all 0.12s ease",
                          outline: "none",
                        }}
                      >
                        {key === "SPACE"
                          ? "SPACE"
                          : key === "SEARCH"
                            ? "SEARCH"
                            : key === "CLEAR"
                              ? "CLEAR"
                              : key === "SHIFT"
                                ? "⇧"
                                : key === "⌫"
                                  ? "⌫"
                                  : shiftEnabled
                                    ? key
                                    : key.toLowerCase()}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <p
              style={{
                color: "#9d91b5",
                fontSize: 10,
                textAlign: "center",
                margin: "12px 0 0",
              }}
            >
              Use your TV remote to navigate and select keys.
            </p>
          </div>

          {/* SEARCH ERROR */}
          {error && (
            <p
              style={{
                color: "#fca5a5",
                fontSize: 13,
                marginTop: 10,
              }}
            >
              {error}
            </p>
          )}

          {/* SEARCH RESULTS */}
          <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
            {videos.map((video) => {
              const id = video.id.videoId;

              return (
                <div key={id} style={songStyle}>
                  <img
                    src={
                      video.snippet.thumbnails.medium?.url ||
                      video.snippet.thumbnails.default?.url
                    }
                    alt=""
                    style={thumbnailStyle}
                  />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={songTitleStyle}>{video.snippet.title}</div>

                    <small style={{ color: "#b8accf" }}>
                      {video.snippet.channelTitle}
                    </small>
                  </div>

                  <div style={{ display: "flex", gap: 5 }}>
                    <button
                      type="button"
                      onClick={() => addToQueue(video)}
                      title="Add to queue"
                      style={iconButton}
                    >
                      <Plus size={19} />
                    </button>

                    <button
                      type="button"
                      onClick={() => playNow(video)}
                      title="Play now"
                      style={iconButton}
                    >
                      <Play size={19} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p style={hintStyle}>
            <Plus size={12} />
            Add songs to your queue or press play to listen immediately.
          </p>
        </div>
      )}

      {/* ====================================== */}
      {/* MUSIC QUEUE PANEL */}
      {/* ====================================== */}

      {showQueue && (
        <div className="tv-music-panel" style={{ ...panelStyle, top: panelTop }}>
          <div style={headerStyle}>
            <strong
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <ListMusic size={18} />
              Your Music Queue ({queue.length})
            </strong>

            <button
              type="button"
              onClick={() => setShowQueue(false)}
              style={iconButton}
            >
              <X size={19} />
            </button>
          </div>

          {queue.length === 0 ? (
            <p style={{ color: "#b8accf", fontSize: 13 }}>
              Your queue is empty. Search and add some songs!
            </p>
          ) : (
            <>
              <div style={{ display: "grid", gap: 10 }}>
                {queue.map((song, index) => (
                  <div
                    key={song.id.videoId}
                    style={{
                      ...songStyle,
                      border:
                        index === currentIndex
                          ? "1px solid #a78bfa"
                          : "1px solid rgba(255,255,255,0.08)",
                      background:
                        index === currentIndex
                          ? "rgba(167,139,250,0.15)"
                          : "rgba(255,255,255,0.04)",
                    }}
                  >
                    <img
                      src={
                        song.snippet.thumbnails.medium?.url ||
                        song.snippet.thumbnails.default?.url
                      }
                      alt=""
                      style={thumbnailStyle}
                    />

                    <button
                      type="button"
                      onClick={() => playFromQueue(index)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        textAlign: "left",
                        background: "transparent",
                        border: 0,
                        color: "white",
                        cursor: "pointer",
                      }}
                    >
                      <div style={songTitleStyle}>
                        {index === currentIndex && playing ? (
                          <Volume2 size={13} />
                        ) : null}

                        {song.snippet.title}
                      </div>

                      <small style={{ color: "#b8accf" }}>
                        {song.snippet.channelTitle}
                      </small>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeFromQueue(index)}
                      style={iconButton}
                      title="Remove from queue"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={clearQueue}
                style={{
                  ...buttonStyle,
                  width: "100%",
                  justifyContent: "center",
                  marginTop: 12,
                  color: "#fca5a5",
                }}
              >
                <Trash2 size={15} />
                Clear Queue
              </button>
            </>
          )}
        </div>
      )}

      {/* ====================================== */}
      {/* NOW PLAYING MINI PLAYER */}
      {/* ====================================== */}

      {currentSong && (
        <div
          style={{
            position: "fixed",
            bottom: showControls ? 116 : 16,
            left: 16,
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: 10,
            width: "min(400px, calc(100vw - 32px))",
            borderRadius: 16,
            background: "rgba(25,15,55,0.95)",
            border: "1px solid rgba(255,255,255,0.15)",
            color: "white",
            backdropFilter: "blur(15px)",
            boxShadow: "0 10px 35px rgba(0,0,0,0.3)",
            transition: "bottom 0.2s ease",
          }}
        >
          <img
            src={
              currentSong.snippet.thumbnails.medium?.url ||
              currentSong.snippet.thumbnails.default?.url
            }
            alt=""
            style={{
              width: 52,
              height: 52,
              borderRadius: 9,
              objectFit: "cover",
              flexShrink: 0,
            }}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={songTitleStyle}>{currentSong.snippet.title}</div>

            <small style={{ color: "#b8accf" }}>
              {currentSong.snippet.channelTitle}
            </small>
          </div>

          <button
            type="button"
            onClick={() => setShowVideo((prev) => !prev)}
            style={{
              ...iconButton,
              background: showVideo
                ? "rgba(124,58,237,0.75)"
                : "rgba(255,255,255,0.08)",
            }}
            aria-label={showVideo ? "Hide video" : "Show video"}
            title={showVideo ? "Hide video" : "Show video"}
          >
            <Tv size={18} />
          </button>

          <button
            type="button"
            onClick={previousSong}
            style={iconButton}
            aria-label="Previous song"
          >
            <SkipBack size={18} />
          </button>

          <button
            type="button"
            onClick={toggleMusic}
            style={iconButton}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={19} /> : <Play size={19} />}
          </button>

          <button
            type="button"
            onClick={nextSong}
            style={iconButton}
            aria-label="Next song"
          >
            <SkipForward size={18} />
          </button>
        </div>
      )}
    </>
  );
}

// ==========================================
// STYLES
// ==========================================

const buttonStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minHeight: 44,
  padding: "11px 16px",
  borderRadius: 30,
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(25,15,55,0.95)",
  color: "white",
  cursor: "pointer",
  backdropFilter: "blur(12px)",
  fontSize: 13,
};

const panelStyle: React.CSSProperties = {
  position: "fixed",
  left: 16,
  zIndex: 10001,
  width: "min(410px, calc(100vw - 32px))",
  maxHeight: "78vh",
  overflowY: "auto",
  padding: 16,
  borderRadius: 18,
  border: "1px solid rgba(255,255,255,0.15)",
  background: "rgba(20,12,43,0.98)",
  color: "white",
  boxShadow: "0 15px 50px rgba(0,0,0,0.4)",
  backdropFilter: "blur(18px)",
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 14,
};

const iconButton: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 9,
  color: "white",
  minWidth: 44,
  minHeight: 44,
  padding: 10,
  cursor: "pointer",
  flexShrink: 0,
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: "11px 12px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(255,255,255,0.08)",
  color: "white",
  outline: "none",
};

const searchButton: React.CSSProperties = {
  padding: "0 14px",
  borderRadius: 10,
  border: 0,
  background: "#a78bfa",
  color: "#1b1234",
  cursor: "pointer",
};

const songStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: 8,
  borderRadius: 10,
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.08)",
};

const thumbnailStyle: React.CSSProperties = {
  width: 76,
  aspectRatio: "16 / 9",
  objectFit: "cover",
  borderRadius: 7,
  flexShrink: 0,
};

const songTitleStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 5,
  fontSize: 12,
  fontWeight: 600,
  lineHeight: 1.4,
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const hintStyle: React.CSSProperties = {
  color: "#9d91b5",
  fontSize: 11,
  marginTop: 14,
  display: "flex",
  alignItems: "center",
  gap: 5,
};
