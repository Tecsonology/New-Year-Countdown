
import { useState } from "react";
import { Music, Music2, Pause, Play, Search, X } from "lucide-react";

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
  const [selectedVideo, setSelectedVideo] =
    useState<YouTubeVideo | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const searchMusic = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!query.trim()) return;

    if (!API_KEY) {
      setError("YouTube API key is missing. Please configure it in Vercel.");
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
        maxResults: "8",
        q: query.trim(),
        key: API_KEY,
      });

      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error?.message || "Unable to search YouTube right now."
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

  const selectMusic = (video: YouTubeVideo) => {
    setSelectedVideo(video);
    setPlaying(true);
    setShowSearch(false);
  };

  const toggleMusic = () => {
    if (!selectedVideo) {
      setShowSearch(true);
      return;
    }

    setPlaying((previous) => !previous);
  };

  const closeSearch = () => {
    setShowSearch(false);
  };

  const videoId = selectedVideo?.id.videoId;

  return (
    <>
      {/* Hidden YouTube music player */}
      {videoId && playing && (
        <iframe
          key={videoId}
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&controls=0&loop=1&playlist=${videoId}`}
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

      {/* Music controls */}
      <div
        style={{
          position: "fixed",
          top: 20,
          left: 20,
          zIndex: 10000,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <button
          onClick={toggleMusic}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "11px 16px",
            borderRadius: 30,
            border: "1px solid rgba(255,255,255,0.2)",
            background: "rgba(25,15,55,0.9)",
            color: "white",
            cursor: "pointer",
            backdropFilter: "blur(12px)",
          }}
        >
          {playing ? <Pause size={17} /> : <Music size={17} />}
          {playing ? "Music On" : "Play Music"}
        </button>

        <button
          onClick={() => setShowSearch((previous) => !previous)}
          aria-label="Search YouTube music"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "11px 14px",
            borderRadius: 30,
            border: "1px solid rgba(255,255,255,0.2)",
            background: "rgba(25,15,55,0.9)",
            color: "white",
            cursor: "pointer",
            backdropFilter: "blur(12px)",
          }}
        >
          <Search size={17} />
          Search Music
        </button>
      </div>

      {/* Search panel */}
      {showSearch && (
        <div
          style={{
            position: "fixed",
            top: 76,
            left: 20,
            zIndex: 10001,
            width: "min(390px, calc(100vw - 40px))",
            maxHeight: "70vh",
            overflowY: "auto",
            padding: 18,
            borderRadius: 18,
            border: "1px solid rgba(255,255,255,0.15)",
            background: "rgba(20,12,43,0.97)",
            color: "white",
            boxShadow: "0 15px 50px rgba(0,0,0,0.4)",
            backdropFilter: "blur(18px)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <strong style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Music2 size={19} />
              Find Your Music
            </strong>

            <button
              onClick={closeSearch}
              aria-label="Close music search"
              style={{
                background: "transparent",
                border: 0,
                color: "white",
                cursor: "pointer",
              }}
            >
              <X size={20} />
            </button>
          </div>

          <form
            onSubmit={searchMusic}
            style={{ display: "flex", gap: 8 }}
          >
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search songs, artists, music..."
              style={{
                flex: 1,
                minWidth: 0,
                padding: "11px 12px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(255,255,255,0.08)",
                color: "white",
                outline: "none",
              }}
            />

            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "0 14px",
                borderRadius: 10,
                border: 0,
                background: "#a78bfa",
                color: "#1b1234",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              {loading ? "..." : <Search size={18} />}
            </button>
          </form>

          {error && (
            <p style={{ color: "#fca5a5", fontSize: 13, marginTop: 12 }}>
              {error}
            </p>
          )}

          {videos.length > 0 && (
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {videos.map((video) => {
                const id = video.id.videoId;
                const thumbnail =
                  video.snippet.thumbnails.medium?.url ||
                  video.snippet.thumbnails.default?.url;

                return (
                  <button
                    key={id}
                    onClick={() => selectMusic(video)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      width: "100%",
                      padding: 8,
                      textAlign: "left",
                      borderRadius: 10,
                      border:
                        selectedVideo?.id.videoId === id
                          ? "1px solid #a78bfa"
                          : "1px solid rgba(255,255,255,0.1)",
                      background: "rgba(255,255,255,0.06)",
                      color: "white",
                      cursor: "pointer",
                    }}
                  >
                    {thumbnail && (
                      <img
                        src={thumbnail}
                        alt=""
                        style={{
                          width: 105,
                          aspectRatio: "16 / 9",
                          objectFit: "cover",
                          borderRadius: 7,
                        }}
                      />
                    )}

                    <span style={{ minWidth: 0 }}>
                      <span
                        style={{
                          display: "block",
                          fontSize: 13,
                          fontWeight: 600,
                          lineHeight: 1.4,
                        }}
                      >
                        {video.snippet.title}
                      </span>
                      <span
                        style={{
                          display: "block",
                          color: "#b8accf",
                          fontSize: 11,
                          marginTop: 5,
                        }}
                      >
                        {video.snippet.channelTitle}
                      </span>
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          color: "#c4b5fd",
                          fontSize: 11,
                          marginTop: 5,
                        }}
                      >
                        <Play size={12} /> Play this song
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p
            style={{
              color: "#9d91b5",
              fontSize: 11,
              marginTop: 14,
              lineHeight: 1.5,
            }}
          >
            Music plays through the YouTube player. Some videos may not allow
            playback on external websites.
          </p>
        </div>
      )}
    </>
  );
}
