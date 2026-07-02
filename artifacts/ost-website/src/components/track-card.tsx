import { motion } from "framer-motion";
import { Play, Pause, Music, Star } from "lucide-react";
import { useLocation } from "wouter";
import { Track } from "@workspace/api-client-react";
import { useAudio } from "@/lib/audio-context";
import { formatDuration, getCoverUrl } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface TrackCardProps {
  track: Track;
  queue?: Track[];
  index?: number;
}

export default function TrackCard({ track, queue, index = 0 }: TrackCardProps) {
  const [, navigate] = useLocation();
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudio();

  const isActive = currentTrack?.id === track.id;
  const coverUrl = getCoverUrl(track.coverArtPath);

  function handlePlay(e: React.MouseEvent) {
    e.stopPropagation();
    if (isActive) {
      togglePlayPause();
    } else {
      playTrack(track, queue);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4, ease: "easeOut" }}
      className="glass-card rounded-xl overflow-hidden cursor-pointer group"
      onClick={() => navigate(`/track/${track.id}`)}
      data-testid={`track-card-${track.id}`}
    >
      {/* Cover */}
      <div className="relative aspect-square overflow-hidden bg-card">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={track.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-secondary/50">
            <Music className="w-12 h-12 text-muted-foreground/40" />
          </div>
        )}

        {/* Play overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <button
            onClick={handlePlay}
            className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg hover:scale-110 transition-transform"
            data-testid={`play-btn-${track.id}`}
          >
            {isActive && isPlaying ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5 ml-0.5" />
            )}
          </button>
        </div>

        {/* Featured badge */}
        {track.isFeatured && (
          <div className="absolute top-2 right-2">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/90 text-primary-foreground">
              <Star className="w-3 h-3" />
              Featured
            </span>
          </div>
        )}

        {/* Now playing indicator */}
        {isActive && (
          <div className="absolute bottom-2 left-2 flex gap-0.5 items-end h-4">
            {[1, 2, 3].map((i) => (
              <motion.div
                key={i}
                className="w-1 rounded-sm bg-primary"
                animate={isPlaying ? {
                  height: ["4px", "12px", "6px", "14px", "4px"],
                } : { height: "4px" }}
                transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <h3 className={`font-semibold text-sm truncate ${isActive ? "text-primary" : "text-foreground"}`}>
          {track.title}
        </h3>
        {track.subtitle && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{track.subtitle}</p>
        )}
        <div className="flex items-center justify-between mt-2">
          <div className="flex gap-1 flex-wrap">
            {(track.genres ?? []).slice(0, 2).map(g => (
              <Badge key={g} variant="secondary" className="text-xs px-1.5 py-0">
                {g}
              </Badge>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{formatDuration(track.duration)}</span>
        </div>
      </div>
    </motion.div>
  );
}
