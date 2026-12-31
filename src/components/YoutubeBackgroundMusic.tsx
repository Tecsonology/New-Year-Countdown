import { useEffect, useRef, useState } from "react";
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

export default function YouTubeBackgroundMusic() {
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [queue, setQueue] = useState<YouTubeVideo[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showControls, setShowControls] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showQueue, setShowQueue] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);

  const currentSong = queue[currentIndex] || null;
  const videoId = currentSong?.id.videoId;

  // Search YouTube
  const searchMusic = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!query.trim()) return;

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
        q: query.trim(),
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
  };

  // Add song to queue
  const addToQueue = (video: YouTubeVideo) => {
    setQueue((previous) => {
      if (
        previous.some((song) => song.id.videoId === video.id.videoId)
      ) {
        return previous;
      }

      return [...previous, video];
    });
  };

  // Play song immediately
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
    setShowSearch(false);
  };

  // Play a specific queued song
  const playFromQueue = (index: number) => {
    setCurrentIndex(index);
    setPlaying(true);
  };

  // Next song
  const nextSong = () => {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((previous) => previous + 1);
      setPlaying(true);
    } else {
      setPlaying(false);
    }
  };

  // Previous song
  const previousSong = () => {
    if (currentIndex > 0) {
      setCurrentIndex((previous) => previous - 1);
      setPlaying(true);
    }
  };

  // Toggle playback
  const toggleMusic = () => {
    if (!currentSong) {
      setShowQueue(false);
      setShowSearch(true);
      return;
    }

    setPlaying((previous) => !previous);
  };

  // Remove song from queue
  const removeFromQueue = (index: number) => {
    setQueue((previous) => {
      const updated = previous.filter((_, i) => i !== index);

      if (index === currentIndex) {
        if (updated.length === 0) {
          setCurrentIndex(-1);
          setPlaying(false);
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

  // Clear queue
  const clearQueue = () => {
    setQueue([]);
    setCurrentIndex(-1);
    setPlaying(false);
  };

  // Listen for YouTube player events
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

        // YouTube ended state = 0
        if (data.event === "onStateChange" && data.info === 0) {
          nextSong();
        }
      } catch {
        // Ignore unrelated player messages
      }
    };

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [videoId, playing, currentIndex, queue.length]);

  const panelTop = showControls ? 116 : 68;

  return (
    <>
      {/* Hidden YouTube player */}
      {videoId && (
        <iframe
          key={videoId}
          ref={iframeRef}
          src={
            `https://www.youtube-nocookie.com/embed/${videoId}` +
            `?autoplay=${playing ? 1 : 0}` +
            `&playsinline=1` +
            `&controls=0` +
            `&enablejsapi=1` +
            `&origin=${encodeURIComponent(window.location.origin)}`
          }
          title="YouTube Background Music"
          allow="autoplay; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
          style={{
            position: "fixed",
            width: 1,
            height: 1,
            opacity: 0,
            pointerEvents: "none",
            border: 0,
          }}
        />
      )}

      {/* Toggle + hidden player controls */}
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
          </div>
        )}
      </div>

      {/* Search panel */}
      {showSearch && (
        <div style={{ ...panelStyle, top: panelTop }}>
          <div style={headerStyle}>
            <strong style={{ display: "flex", alignItems: "center", gap: 8 }}>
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

          <form onSubmit={searchMusic} style={{ display: "flex", gap: 8 }}>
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

          {error && (
            <p style={{ color: "#fca5a5", fontSize: 13, marginTop: 10 }}>
              {error}
            </p>
          )}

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
            <Plus size={12} /> Add songs to your queue or press play to listen
            immediately.
          </p>
        </div>
      )}

      {/* Queue panel */}
      {showQueue && (
        <div style={{ ...panelStyle, top: panelTop }}>
          <div style={headerStyle}>
            <strong style={{ display: "flex", alignItems: "center", gap: 8 }}>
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

      {/* Now playing mini-player */}
      {currentSong && (
        <div
          style={{
            position: "fixed",
            bottom: showControls ? 116 : 16,
            left: 16,
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: 10,
            width: "min(360px, calc(100vw - 32px))",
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

          <button type="button" onClick={previousSong} style={iconButton}>
            <SkipBack size={18} />
          </button>

          <button type="button" onClick={toggleMusic} style={iconButton}>
            {playing ? <Pause size={19} /> : <Play size={19} />}
          </button>

          <button type="button" onClick={nextSong} style={iconButton}>
            <SkipForward size={18} />
          </button>
        </div>
      )}
    </>
  );
}

// Styles
const buttonStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "10px 14px",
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
  maxHeight: "65vh",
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
  padding: 8,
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
