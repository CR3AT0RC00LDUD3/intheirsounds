import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Shuffle, Repeat, Repeat1, Music, Minimize2, PictureInPicture,
} from "lucide-react";
import { useAudio } from "@/lib/audio-context";
import { useListTracks } from "@workspace/api-client-react";
import { formatDuration, getCoverUrl } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";

function RepeatIcon({ mode }: { mode: "none" | "one" | "all" }) {
  if (mode === "one") return <Repeat1 className="w-4 h-4" />;
  return <Repeat className="w-4 h-4" />;
}

export default function AudioPlayer() {
  const {
    currentTrack, isPlaying, progress, duration,
    volume, isMuted, isShuffle, repeatMode,
    togglePlayPause, seek, setVolume, toggleMute,
    toggleShuffle, cycleRepeat, playNext, playPrev,
  } = useAudio();

  const { data: tracks } = useListTracks();
  const [minimized, setMinimized] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pipActive = useRef(false);
  const animFrameRef = useRef<number>(0);

  /* Set full queue when tracks load */
  const { setQueue } = useAudio();
  useEffect(() => {
    if (tracks && tracks.length > 0) {
      setQueue(tracks);
    }
  }, [tracks, setQueue]);

  /* Picture-in-Picture floating mini player */
  const drawPip = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !currentTrack) return;

    canvas.width = 360;
    canvas.height = 90;

    /* background */
    ctx.fillStyle = "#0a0a14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    /* pink accent bar */
    ctx.fillStyle = "#ff2d78";
    const pct = duration > 0 ? progress / duration : 0;
    ctx.fillRect(0, canvas.height - 3, canvas.width * pct, 3);
    ctx.fillStyle = "#1a1a2a";
    ctx.fillRect(canvas.width * pct, canvas.height - 3, canvas.width * (1 - pct), 3);

    /* cover art placeholder */
    ctx.fillStyle = "#1e1e30";
    ctx.beginPath();
    ctx.roundRect(10, 10, 70, 70, 6);
    ctx.fill();
    ctx.fillStyle = "#ff2d78";
    ctx.font = "28px serif";
    ctx.textAlign = "center";
    ctx.fillText("♫", 45, 53);

    /* title */
    ctx.fillStyle = "#f5f5f5";
    ctx.font = "bold 14px Manrope, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(currentTrack.title.slice(0, 28), 90, 30);

    /* subtitle */
    ctx.fillStyle = "#888899";
    ctx.font = "11px Manrope, sans-serif";
    ctx.fillText(currentTrack.subtitle ?? "", 90, 48);

    /* time */
    ctx.fillStyle = "#888899";
    ctx.font = "10px monospace";
    const cur = formatDuration(progress);
    const tot = formatDuration(duration);
    ctx.fillText(`${cur} / ${tot}`, 90, 65);

    /* play state dot */
    ctx.beginPath();
    ctx.arc(canvas.width - 20, 30, 5, 0, Math.PI * 2);
    ctx.fillStyle = isPlaying ? "#ff2d78" : "#555";
    ctx.fill();
  };

  const animatePip = () => {
    drawPip();
    if (videoRef.current && canvasRef.current) {
      // capture stream
    }
    animFrameRef.current = requestAnimationFrame(animatePip);
  };

  async function startPip() {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const stream = canvas.captureStream(10);
    video.srcObject = stream;
    video.muted = true;
    await video.play();

    try {
      await (video as HTMLVideoElement & { requestPictureInPicture: () => Promise<void> }).requestPictureInPicture();
      pipActive.current = true;
      animatePip();
    } catch {
      /* PiP not supported or blocked */
    }
  }

  async function stopPip() {
    cancelAnimationFrame(animFrameRef.current);
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture().catch(() => {});
    }
    pipActive.current = false;
  }

  /* cleanup on unmount */
  useEffect(() => () => { cancelAnimationFrame(animFrameRef.current); }, []);

  const coverUrl = getCoverUrl(currentTrack?.coverArtPath);
  const pct = duration > 0 ? (progress / duration) * 100 : 0;

  if (!currentTrack) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="audio-player"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        className="fixed bottom-0 left-0 right-0 z-50 glass-dark border-t border-white/10"
        data-testid="audio-player"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Hidden canvas + video for PiP */}
        <canvas ref={canvasRef} className="hidden" />
        <video ref={videoRef} className="hidden" playsInline />

        {minimized ? (
          /* Mini bar */
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="w-8 h-8 rounded overflow-hidden bg-secondary flex-shrink-0">
              {coverUrl
                ? <img src={coverUrl} alt={currentTrack.title} className="w-full h-full object-cover" />
                : <Music className="w-4 h-4 m-2 text-muted-foreground" />}
            </div>
            <span className="text-sm font-medium truncate flex-1">{currentTrack.title}</span>
            <button onClick={togglePlayPause} className="text-foreground hover:text-primary transition-colors">
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button onClick={() => setMinimized(false)} className="text-muted-foreground hover:text-foreground">
              <Minimize2 className="w-4 h-4 rotate-180" />
            </button>
          </div>
        ) : (
          <div className="px-4 pt-2 pb-3">
            {/* Seek bar */}
            <div className="mb-2 relative">
              <div className="relative h-1 rounded-full bg-white/10 cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = (e.clientX - rect.left) / rect.width;
                  seek(pct * duration);
                }}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pct}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary shadow-md"
                  style={{ left: `${pct}%`, transform: "translate(-50%, -50%)" }}
                />
              </div>
              <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                <span>{formatDuration(progress)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
            </div>

            {/* Controls row */}
            <div className="flex items-center gap-2 md:gap-4">
              {/* Track info */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                  {coverUrl
                    ? <img src={coverUrl} alt={currentTrack.title} className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center"><Music className="w-4 h-4 text-muted-foreground" /></div>}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate" data-testid="player-track-title">{currentTrack.title}</p>
                  {currentTrack.subtitle && (
                    <p className="text-xs text-muted-foreground truncate">{currentTrack.subtitle}</p>
                  )}
                </div>
              </div>

              {/* Main controls */}
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleShuffle}
                  className={`transition-colors ${isShuffle ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                  title="Shuffle"
                  data-testid="btn-shuffle"
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <button
                  onClick={playPrev}
                  className="text-foreground hover:text-primary transition-colors"
                  data-testid="btn-prev"
                >
                  <SkipBack className="w-5 h-5" />
                </button>

                <button
                  onClick={togglePlayPause}
                  className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:scale-110 transition-transform shadow-lg"
                  data-testid="btn-play-pause"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>

                <button
                  onClick={playNext}
                  className="text-foreground hover:text-primary transition-colors"
                  data-testid="btn-next"
                >
                  <SkipForward className="w-5 h-5" />
                </button>

                <button
                  onClick={cycleRepeat}
                  className={`transition-colors ${repeatMode !== "none" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                  title={`Repeat: ${repeatMode}`}
                  data-testid="btn-repeat"
                >
                  <RepeatIcon mode={repeatMode} />
                </button>
              </div>

              {/* Right controls */}
              <div className="flex items-center gap-2 flex-1 justify-end">
                <button
                  onClick={toggleMute}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  data-testid="btn-mute"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <div className="w-20 hidden sm:block">
                  <Slider
                    value={[isMuted ? 0 : volume]}
                    min={0}
                    max={1}
                    step={0.01}
                    onValueChange={([v]) => setVolume(v)}
                    data-testid="volume-slider"
                  />
                </div>
                <button
                  onClick={() => pipActive.current ? stopPip() : startPip()}
                  className="text-muted-foreground hover:text-foreground transition-colors ml-1"
                  title="Float mini-player (Picture-in-Picture)"
                  data-testid="btn-pip"
                >
                  <PictureInPicture className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setMinimized(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  data-testid="btn-minimize"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
