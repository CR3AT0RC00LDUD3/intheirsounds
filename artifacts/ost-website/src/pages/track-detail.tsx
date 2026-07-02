import { useEffect } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Music, Calendar, Clock, Star, Play, Pause } from "lucide-react";
import { useRoute, useLocation } from "wouter";
import { useGetTrack, useListTracks } from "@workspace/api-client-react";
import { useAudio } from "@/lib/audio-context";
import { useGetSiteSettings } from "@workspace/api-client-react";
import AnimatedBackground from "@/components/animated-background";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration, formatDate, getCoverUrl } from "@/lib/utils";

export default function TrackDetailPage() {
  const [, params] = useRoute("/track/:id");
  const [, navigate] = useLocation();
  const id = parseInt(params?.id ?? "0", 10);

  const { data: track, isLoading } = useGetTrack(id);
  const { data: allTracks } = useListTracks();
  const { data: settings } = useGetSiteSettings();
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudio();

  const isActive = currentTrack?.id === track?.id;
  const coverUrl = getCoverUrl(track?.coverArtPath);

  useEffect(() => {
    if (track) {
      document.title = `${track.title} — ${settings?.siteTitle ?? "OST"}`;
    }
  }, [track, settings]);

  function handlePlay() {
    if (!track) return;
    if (isActive) {
      togglePlayPause();
    } else {
      playTrack(track, allTracks ?? [track]);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen pb-28">
        <AnimatedBackground />
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Skeleton className="h-8 w-24 mb-8" />
          <div className="flex gap-8 flex-col md:flex-row">
            <Skeleton className="w-full md:w-72 aspect-square rounded-2xl" />
            <div className="flex-1 space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!track) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Track not found</p>
          <button onClick={() => navigate("/")} className="mt-4 text-primary hover:underline">
            Go home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28">
      <AnimatedBackground />

      {/* Header */}
      <header className="sticky top-0 z-40 glass-dark border-b border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            data-testid="btn-back"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">{settings?.siteTitle ?? "Library"}</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col md:flex-row gap-8 md:gap-12"
        >
          {/* Cover art */}
          <div className="flex-shrink-0">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="relative w-full md:w-72 aspect-square rounded-2xl overflow-hidden bg-card shadow-2xl"
              data-testid="track-cover"
            >
              {coverUrl ? (
                <img src={coverUrl} alt={track.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-secondary/50">
                  <Music className="w-20 h-20 text-muted-foreground/30" />
                </div>
              )}

              {/* Play overlay */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                <button
                  onClick={handlePlay}
                  className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-2xl hover:scale-110 transition-transform"
                  data-testid="btn-play-detail"
                >
                  {isActive && isPlaying ? (
                    <Pause className="w-7 h-7" />
                  ) : (
                    <Play className="w-7 h-7 ml-1" />
                  )}
                </button>
              </div>
            </motion.div>
          </div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="flex-1 min-w-0"
          >
            {track.isFeatured && (
              <div className="flex items-center gap-1.5 text-primary text-sm font-medium mb-3">
                <Star className="w-4 h-4 fill-current" />
                Featured
              </div>
            )}

            <h1 className="text-3xl md:text-4xl font-serif font-bold mb-2" data-testid="track-title">
              {track.title}
            </h1>

            {track.subtitle && (
              <p className="text-muted-foreground text-lg mb-4" data-testid="track-subtitle">
                {track.subtitle}
              </p>
            )}

            {/* Meta row */}
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-6">
              {track.releaseDate && (
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDate(track.releaseDate)}
                </span>
              )}
              {track.duration && (
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {formatDuration(track.duration)}
                </span>
              )}
            </div>

            {/* Genres */}
            {(track.genres ?? []).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6" data-testid="track-genres">
                {(track.genres ?? []).map(g => (
                  <Badge key={g} variant="secondary">{g}</Badge>
                ))}
              </div>
            )}

            {/* Description */}
            {track.description && (
              <div className="glass-card rounded-xl p-5">
                <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap" data-testid="track-description">
                  {track.description}
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      </main>
    </div>
  );
}
