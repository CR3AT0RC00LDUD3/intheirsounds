import { createContext, useContext, useState, useRef, useEffect, useCallback, ReactNode } from "react";
import { Track } from "@workspace/api-client-react";

interface AudioPlayerState {
  currentTrack: Track | null;
  queue: Track[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: "none" | "one" | "all";
}

interface AudioContextType extends AudioPlayerState {
  playTrack: (track: Track, queue?: Track[]) => void;
  togglePlayPause: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  playNext: () => void;
  playPrev: () => void;
  setQueue: (tracks: Track[]) => void;
}

const AudioCtx = createContext<AudioContextType | undefined>(undefined);

const STORAGE_KEY = "ost-player-state";

function loadPersistedState(): Partial<AudioPlayerState> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return {};
    return JSON.parse(saved);
  } catch {
    return {};
  }
}

function saveState(state: Partial<AudioPlayerState>) {
  try {
    const { progress, duration, isPlaying, ...rest } = state as AudioPlayerState;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...rest,
      progress: progress ?? 0,
    }));
  } catch { /* ignore */ }
}

export const useAudio = () => {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error("useAudio must be used within AudioProvider");
  return ctx;
};

export const AudioProvider = ({ children }: { children: ReactNode }) => {
  const persisted = loadPersistedState();

  const [currentTrack, setCurrentTrack] = useState<Track | null>(persisted.currentTrack ?? null);
  const [queue, setQueueState] = useState<Track[]>(persisted.queue ?? []);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(persisted.progress ?? 0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(persisted.volume ?? 0.85);
  const [isMuted, setIsMuted] = useState(persisted.isMuted ?? false);
  const [isShuffle, setIsShuffle] = useState(persisted.isShuffle ?? false);
  const [repeatMode, setRepeatMode] = useState<"none" | "one" | "all">(persisted.repeatMode ?? "none");
  const [shuffleQueue, setShuffleQueue] = useState<Track[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeProgressRef = useRef<number>(persisted.progress ?? 0);

  /* initialize audio element once */
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    audio.volume = persisted.volume ?? 0.85;
    audio.muted = persisted.isMuted ?? false;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onDurationChange = () => setDuration(isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => handleEnded();
    const onCanPlay = () => {
      if (resumeProgressRef.current > 0 && isFinite(resumeProgressRef.current)) {
        audio.currentTime = resumeProgressRef.current;
        resumeProgressRef.current = 0;
      }
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("canplay", onCanPlay);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("canplay", onCanPlay);
      audio.pause();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* restore track on mount */
  useEffect(() => {
    if (currentTrack?.audioPath && audioRef.current) {
      audioRef.current.src = `/api/storage${currentTrack.audioPath}`;
      audioRef.current.load();
      // don't auto-play on restore
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* persist state on change */
  useEffect(() => {
    saveState({ currentTrack, queue, volume, isMuted, isShuffle, repeatMode, progress });
  }, [currentTrack, queue, volume, isMuted, isShuffle, repeatMode, progress]);

  const handleEnded = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setIsPlaying(false);

    const currentRepeat = (document.getElementById("ost-repeat-state") as HTMLInputElement)?.value as "none" | "one" | "all" ?? "none";

    if (currentRepeat === "one") {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      setIsPlaying(true);
    } else {
      /* advance queue */
      setQueueState(prev => {
        const idx = prev.findIndex(t => t.id === currentTrack?.id);
        if (idx === -1 || prev.length === 0) return prev;
        const nextIdx = idx + 1;
        if (nextIdx < prev.length) {
          const next = prev[nextIdx];
          setCurrentTrack(next);
          if (audio) {
            audio.src = next.audioPath ? `/api/storage${next.audioPath}` : "";
            audio.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        } else if (currentRepeat === "all" && prev.length > 0) {
          const first = prev[0];
          setCurrentTrack(first);
          if (audio) {
            audio.src = first.audioPath ? `/api/storage${first.audioPath}` : "";
            audio.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        }
        return prev;
      });
    }
  }, [currentTrack]);

  /* update handle on state changes */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handler = () => {
      setIsPlaying(false);
      handleEnded();
    };
    audio.addEventListener("ended", handler);
    return () => audio.removeEventListener("ended", handler);
  }, [handleEnded]);

  const playTrack = useCallback((track: Track, newQueue?: Track[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTrack(track);
    if (newQueue) {
      setQueueState(newQueue);
      if (isShuffle) {
        const shuffled = [...newQueue].filter(t => t.id !== track.id).sort(() => Math.random() - 0.5);
        setShuffleQueue([track, ...shuffled]);
      }
    }
    const src = track.audioPath ? `/api/storage${track.audioPath}` : "";
    audio.src = src;
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  }, [isShuffle]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [currentTrack, isPlaying]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setProgress(time);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = vol;
    setVolumeState(vol);
    if (vol > 0 && isMuted) {
      audio.muted = false;
      setIsMuted(false);
    }
  }, [isMuted]);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  }, [isMuted]);

  const toggleShuffle = useCallback(() => {
    setIsShuffle(s => !s);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode(m => m === "none" ? "all" : m === "all" ? "one" : "none");
  }, []);

  const playNext = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || queue.length === 0) return;
    const source = isShuffle && shuffleQueue.length > 0 ? shuffleQueue : queue;
    const idx = source.findIndex(t => t.id === currentTrack?.id);
    const next = source[idx + 1] ?? (repeatMode === "all" ? source[0] : null);
    if (next) playTrack(next);
  }, [queue, shuffleQueue, isShuffle, currentTrack, repeatMode, playTrack]);

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    /* if more than 3 seconds in, restart current */
    if (audio.currentTime > 3) {
      seek(0);
      return;
    }
    const source = isShuffle && shuffleQueue.length > 0 ? shuffleQueue : queue;
    const idx = source.findIndex(t => t.id === currentTrack?.id);
    const prev = source[idx - 1] ?? (repeatMode === "all" ? source[source.length - 1] : null);
    if (prev) playTrack(prev);
  }, [queue, shuffleQueue, isShuffle, currentTrack, repeatMode, playTrack, seek]);

  const setQueue = useCallback((tracks: Track[]) => {
    setQueueState(tracks);
  }, []);

  return (
    <AudioCtx.Provider value={{
      currentTrack, queue, isPlaying, progress, duration,
      volume, isMuted, isShuffle, repeatMode,
      playTrack, togglePlayPause, seek, setVolume, toggleMute,
      toggleShuffle, cycleRepeat, playNext, playPrev, setQueue,
    }}>
      {/* hidden element for repeat state, accessed by handleEnded */}
      <input type="hidden" id="ost-repeat-state" value={repeatMode} />
      {children}
    </AudioCtx.Provider>
  );
};
