import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Shuffle, Repeat, Repeat1, Music, ChevronDown, ChevronUp,
  X,
} from "lucide-react";
import { useAudio } from "@/lib/audio-context";
import { useListTracks } from "@workspace/api-client-react";
import { formatDuration, getCoverUrl } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { useEffect } from "react";

function RepeatIcon({ mode }: { mode: "none" | "one" | "all" }) {
  if (mode === "one") return <Repeat1 className="w-4 h-4" />;
  return <Repeat className="w-4 h-4" />;
}

/* ─── Now Playing Notification Card ────────────────────────────────── */
function NowPlayingNotification({
  onExpand,
  onDismiss,
}: {
  onExpand: () => void;
  onDismiss: () => void;
}) {
  const { currentTrack, isPlaying, togglePlayPause, playNext } = useAudio();
  const coverUrl = getCoverUrl(currentTrack?.coverArtPath);

  if (!currentTrack) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.92 }}
      transition={{ type: "spring", damping: 24, stiffness: 300 }}
      className="fixed bottom-5 right-5 z-50 w-72 rounded-2xl overflow-hidden shadow-2xl"
      style={{
        background: "rgba(12, 12, 22, 0.88)",
        backdropFilter: "blur(28px)",
        WebkitBackdropFilter: "blur(28px)",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 8px 40px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,45,120,0.12)",
      }}
      data-testid="now-playing-notification"
    >
      {/* Pink accent top line */}
      <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-primary to-transparent opacity-70" />

      <div className="p-3">
        <div className="flex items-center gap-3">
          {/* Cover art */}
          <div className="relative w-11 h-11 rounded-xl overflow-hidden flex-shrink-0 bg-secondary">
            {coverUrl ? (
              <img src={coverUrl} alt={currentTrack.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Music className="w-5 h-5 text-muted-foreground/60" />
              </div>
            )}
            {/* Playing indicator dots */}
            {isPlaying && (
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center gap-0.5">
                {[0, 1, 2].map((i) => (
                  <motion.div
                    key={i}
                    className="w-0.5 rounded-full bg-primary"
                    animate={{ height: ["3px", "10px", "5px", "12px", "3px"] }}
                    transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.18 }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Track info */}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wider mb-0.5">
              Now Playing
            </p>
            <p className="text-sm font-semibold truncate text-foreground leading-tight">
              {currentTrack.title}
            </p>
            {currentTrack.subtitle && (
              <p className="text-xs text-muted-foreground/70 truncate mt-0.5">
                {currentTrack.subtitle}
              </p>
            )}
          </div>

          {/* Dismiss */}
          <button
            onClick={onDismiss}
            className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-muted-foreground/50 hover:text-foreground hover:bg-white/10 transition-colors"
            data-testid="btn-notification-dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between mt-3 px-1">
          <button
            onClick={playNext}
            className="text-muted-foreground/60 hover:text-foreground transition-colors rotate-180"
            data-testid="notification-btn-prev"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            onClick={togglePlayPause}
            className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            data-testid="notification-btn-play"
          >
            {isPlaying
              ? <Pause className="w-4 h-4 text-white" />
              : <Play className="w-4 h-4 text-white ml-0.5" />}
          </button>

          <button
            onClick={playNext}
            className="text-muted-foreground/60 hover:text-foreground transition-colors"
            data-testid="notification-btn-next"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Expand back */}
        <button
          onClick={onExpand}
          className="w-full mt-2 py-1.5 rounded-xl text-xs text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/5 flex items-center justify-center gap-1 transition-colors"
          data-testid="btn-notification-expand"
        >
          <ChevronUp className="w-3 h-3" />
          Show full player
        </button>
      </div>
    </motion.div>
  );
}

/* ─── Main Audio Player Bar ─────────────────────────────────────────── */
export default function AudioPlayer() {
  const {
    currentTrack, isPlaying, progress, duration,
    volume, isMuted, isShuffle, repeatMode,
    togglePlayPause, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, playNext, playPrev,
    setQueue,
  } = useAudio();

  const { data: tracks } = useListTracks();
  const [minimized, setMinimized] = useState(false);

  /* Sync full track list into player queue */
  useEffect(() => {
    if (tracks && tracks.length > 0) {
      setQueue(tracks);
    }
  }, [tracks, setQueue]);

  const coverUrl = getCoverUrl(currentTrack?.coverArtPath);
  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  if (!currentTrack) return null;

  return (
    <AnimatePresence mode="wait">
      {minimized ? (
        <NowPlayingNotification
          key="notification"
          onExpand={() => setMinimized(false)}
          onDismiss={() => setMinimized(false)}
        />
      ) : (
        <motion.div
          key="player-bar"
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          className="fixed bottom-0 left-0 right-0 z-50"
          data-testid="audio-player"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {/* Glass bar */}
          <div
            style={{
              background: "rgba(8, 8, 16, 0.85)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              borderTop: "1px solid rgba(255,255,255,0.07)",
              boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
            }}
          >
            {/* Seek bar — sits flush at top of player */}
            <div
              className="relative h-1 cursor-pointer group"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                seek((e.clientX - rect.left) / rect.width * duration);
              }}
            >
              {/* Track */}
              <div className="absolute inset-0 bg-white/8" />
              {/* Fill */}
              <div
                className="absolute inset-y-0 left-0 bg-primary transition-none"
                style={{ width: `${pct}%` }}
              />
              {/* Thumb — visible on hover */}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary shadow-md opacity-0 group-hover:opacity-100 transition-opacity -ml-1.5"
                style={{ left: `${pct}%` }}
              />
            </div>

            <div className="px-4 py-3">
              <div className="flex items-center gap-3 md:gap-5">

                {/* Track info */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                    {coverUrl
                      ? <img src={coverUrl} alt={currentTrack.title} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center"><Music className="w-4 h-4 text-muted-foreground" /></div>}
                    {/* Live equalizer bars */}
                    {isPlaying && (
                      <div className="absolute inset-0 bg-black/40 flex items-end justify-center pb-1 gap-0.5">
                        {[0, 1, 2].map(i => (
                          <motion.div
                            key={i}
                            className="w-0.5 rounded-sm bg-primary"
                            animate={{ height: ["2px", "8px", "4px", "10px", "2px"] }}
                            transition={{ duration: 0.65, repeat: Infinity, delay: i * 0.15 }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate leading-tight" data-testid="player-track-title">
                      {currentTrack.title}
                    </p>
                    {currentTrack.subtitle && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">{currentTrack.subtitle}</p>
                    )}
                  </div>
                </div>

                {/* Center controls */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button
                    onClick={toggleShuffle}
                    title="Shuffle"
                    className={`transition-colors ${isShuffle ? "text-primary" : "text-muted-foreground/60 hover:text-foreground"}`}
                    data-testid="btn-shuffle"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>

                  <button
                    onClick={playPrev}
                    className="text-foreground/80 hover:text-foreground transition-colors"
                    data-testid="btn-prev"
                  >
                    <SkipBack className="w-5 h-5" />
                  </button>

                  <button
                    onClick={togglePlayPause}
                    className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-lg hover:scale-110 transition-transform text-white"
                    data-testid="btn-play-pause"
                  >
                    {isPlaying
                      ? <Pause className="w-5 h-5" />
                      : <Play className="w-5 h-5 ml-0.5" />}
                  </button>

                  <button
                    onClick={playNext}
                    className="text-foreground/80 hover:text-foreground transition-colors"
                    data-testid="btn-next"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>

                  <button
                    onClick={cycleRepeat}
                    title={`Repeat: ${repeatMode}`}
                    className={`transition-colors ${repeatMode !== "none" ? "text-primary" : "text-muted-foreground/60 hover:text-foreground"}`}
                    data-testid="btn-repeat"
                  >
                    <RepeatIcon mode={repeatMode} />
                  </button>
                </div>

                {/* Right — time + volume + minimize */}
                <div className="flex items-center gap-3 flex-1 justify-end">
                  <span className="text-xs text-muted-foreground/60 tabular-nums hidden sm:block">
                    {formatDuration(progress)} / {formatDuration(duration)}
                  </span>

                  <button
                    onClick={toggleMute}
                    className="text-muted-foreground/60 hover:text-foreground transition-colors hidden sm:block"
                    data-testid="btn-mute"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <div className="w-20 hidden md:block">
                    <Slider
                      value={[isMuted ? 0 : volume]}
                      min={0} max={1} step={0.01}
                      onValueChange={([v]) => setVolume(v)}
                      data-testid="volume-slider"
                    />
                  </div>

                  <button
                    onClick={() => setMinimized(true)}
                    className="text-muted-foreground/50 hover:text-foreground transition-colors"
                    title="Minimize to notification"
                    data-testid="btn-minimize"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
