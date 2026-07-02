import { createContext, useContext, useState, useRef, useEffect, useCallback, ReactNode } from "react";
import { Track } from "@workspace/api-client-react";
import { getCoverUrl } from "./utils";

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
    const { duration, isPlaying, ...rest } = state as AudioPlayerState;
    void duration; void isPlaying;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch { /* ignore */ }
}

/* ─── Media Session API ─────────────────────────────────────────────── */
function updateMediaSession(
  track: Track | null,
  isPlaying: boolean,
  progress: number,
  duration: number,
  handlers: {
    play: () => void;
    pause: () => void;
    prev: () => void;
    next: () => void;
    seek: (time: number) => void;
  },
) {
  if (!("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;

  if (!track) {
    ms.metadata = null;
    ms.playbackState = "none";
    return;
  }

  /* Metadata — title, artist, artwork */
  const coverUrl = getCoverUrl(track.coverArtPath);
  ms.metadata = new MediaMetadata({
    title: track.title,
    artist: track.subtitle ?? "",
    album: (track.genres ?? []).join(", "),
    artwork: coverUrl
      ? [
          { src: coverUrl, sizes: "512x512", type: "image/jpeg" },
          { src: coverUrl, sizes: "256x256", type: "image/jpeg" },
        ]
      : [],
  });

  /* Playback state */
  ms.playbackState = isPlaying ? "playing" : "paused";

  /* Action handlers */
  ms.setActionHandler("play", handlers.play);
  ms.setActionHandler("pause", handlers.pause);
  ms.setActionHandler("previoustrack", handlers.prev);
  ms.setActionHandler("nexttrack", handlers.next);
  ms.setActionHandler("seekto", (details) => {
    if (details.seekTime != null) handlers.seek(details.seekTime);
  });
  ms.setActionHandler("seekbackward", (details) => {
    handlers.seek(Math.max(0, progress - (details.seekOffset ?? 10)));
  });
  ms.setActionHandler("seekforward", (details) => {
    handlers.seek(Math.min(duration, progress + (details.seekOffset ?? 10)));
  });

  /* Position state */
  if (duration > 0 && isFinite(duration)) {
    try {
      ms.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(progress, duration),
      });
    } catch { /* some browsers throw if duration/position invalid */ }
  }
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
  /* Refs to latest values for use inside Media Session callbacks */
  const progressRef = useRef(progress);
  const durationRef = useRef(duration);
  const repeatModeRef = useRef(repeatMode);
  const queueRef = useRef(queue);
  const shuffleQueueRef = useRef(shuffleQueue);
  const isShuffleRef = useRef(isShuffle);
  const currentTrackRef = useRef(currentTrack);

  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { durationRef.current = duration; }, [duration]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { shuffleQueueRef.current = shuffleQueue; }, [shuffleQueue]);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { currentTrackRef.current = currentTrack; }, [currentTrack]);

  /* ── seek (needs stable ref for media session) ── */
  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setProgress(time);
  }, []);

  /* ── playNext / playPrev (stable refs) ── */
  const playTrackRef = useRef<(track: Track, newQueue?: Track[]) => void>(() => {});

  const playNext = useCallback(() => {
    const source = isShuffleRef.current && shuffleQueueRef.current.length > 0
      ? shuffleQueueRef.current : queueRef.current;
    const idx = source.findIndex(t => t.id === currentTrackRef.current?.id);
    const next = source[idx + 1] ?? (repeatModeRef.current === "all" ? source[0] : null);
    if (next) playTrackRef.current(next);
  }, []);

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.currentTime > 3) { seek(0); return; }
    const source = isShuffleRef.current && shuffleQueueRef.current.length > 0
      ? shuffleQueueRef.current : queueRef.current;
    const idx = source.findIndex(t => t.id === currentTrackRef.current?.id);
    const prev = source[idx - 1] ?? (repeatModeRef.current === "all" ? source[source.length - 1] : null);
    if (prev) playTrackRef.current(prev);
  }, [seek]);

  /* ── initialize audio element once ── */
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    audio.volume = persisted.volume ?? 0.85;
    audio.muted = persisted.isMuted ?? false;

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onDurationChange = () => setDuration(isFinite(audio.duration) ? audio.duration : 0);
    const onCanPlay = () => {
      if (resumeProgressRef.current > 0 && isFinite(resumeProgressRef.current)) {
        audio.currentTime = resumeProgressRef.current;
        resumeProgressRef.current = 0;
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      const rm = repeatModeRef.current;
      if (rm === "one") {
        audio.currentTime = 0;
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        const source = isShuffleRef.current && shuffleQueueRef.current.length > 0
          ? shuffleQueueRef.current : queueRef.current;
        const idx = source.findIndex(t => t.id === currentTrackRef.current?.id);
        const next = source[idx + 1] ?? (rm === "all" ? source[0] : null);
        if (next) playTrackRef.current(next);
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

  /* restore track src on mount (no autoplay) */
  useEffect(() => {
    if (currentTrack?.audioPath && audioRef.current) {
      audioRef.current.src = `/api/storage${currentTrack.audioPath}`;
      audioRef.current.load();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* persist on change */
  useEffect(() => {
    saveState({ currentTrack, queue, volume, isMuted, isShuffle, repeatMode, progress });
  }, [currentTrack, queue, volume, isMuted, isShuffle, repeatMode, progress]);

  /* ── Media Session updates ── */
  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrackRef.current) return;
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    updateMediaSession(currentTrack, isPlaying, progress, duration, {
      play: () => { audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {}); },
      pause: () => { audioRef.current?.pause(); setIsPlaying(false); },
      prev: playPrev,
      next: playNext,
      seek,
    });
  }, [currentTrack, isPlaying, progress, duration, playPrev, playNext, seek]);

  /* ── playTrack ── */
  const playTrack = useCallback((track: Track, newQueue?: Track[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTrack(track);
    if (newQueue) {
      setQueueState(newQueue);
      if (isShuffleRef.current) {
        const shuffled = [...newQueue].filter(t => t.id !== track.id).sort(() => Math.random() - 0.5);
        setShuffleQueue([track, ...shuffled]);
      }
    }
    const src = track.audioPath ? `/api/storage${track.audioPath}` : "";
    audio.src = src;
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  }, []);

  /* Keep playTrackRef in sync */
  useEffect(() => { playTrackRef.current = playTrack; }, [playTrack]);

  const setVolume = useCallback((vol: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = vol;
    setVolumeState(vol);
    if (vol > 0 && isMuted) { audio.muted = false; setIsMuted(false); }
  }, [isMuted]);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  }, [isMuted]);

  const toggleShuffle = useCallback(() => setIsShuffle(s => !s), []);
  const cycleRepeat = useCallback(() => {
    setRepeatMode(m => m === "none" ? "all" : m === "all" ? "one" : "none");
  }, []);

  const setQueue = useCallback((tracks: Track[]) => setQueueState(tracks), []);

  return (
    <AudioCtx.Provider value={{
      currentTrack, queue, isPlaying, progress, duration,
      volume, isMuted, isShuffle, repeatMode,
      playTrack, togglePlayPause, seek, setVolume, toggleMute,
      toggleShuffle, cycleRepeat, playNext, playPrev, setQueue,
    }}>
      {children}
    </AudioCtx.Provider>
  );
};
