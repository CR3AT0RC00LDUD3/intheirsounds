import { useState } from "react";
import { motion } from "framer-motion";
import { Search, SlidersHorizontal, Music, Moon, Sun } from "lucide-react";
import { useLocation } from "wouter";
import {
  useListTracks, useListFeaturedTracks, useListRecentTracks,
  useListGenres, useGetLibraryStats, useGetSiteSettings,
} from "@workspace/api-client-react";
import { useAudio } from "@/lib/audio-context";
import { useTheme } from "@/lib/theme-provider";
import TrackCard from "@/components/track-card";
import AnimatedBackground from "@/components/animated-background";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration } from "@/lib/utils";

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState<string>("");
  const [sort, setSort] = useState("sortOrder");
  const [order, setOrder] = useState("asc");
  const [, navigate] = useLocation();
  const { theme, toggleTheme } = useTheme();

  const { data: settings } = useGetSiteSettings();
  const { data: tracks, isLoading } = useListTracks(
    { search: search || undefined, genre: genre || undefined, sort: sort as "releaseDate" | "title" | "duration" | "sortOrder", order: order as "asc" | "desc" },
  );
  const { data: featured } = useListFeaturedTracks();
  const { data: recent } = useListRecentTracks({ limit: 6 });
  const { data: genreData } = useListGenres();
  const { data: stats } = useGetLibraryStats();
  const { playTrack } = useAudio();

  const showAnimatedBg = settings?.animatedBackground ?? true;

  return (
    <div className="min-h-screen pb-28">
      {showAnimatedBg && <AnimatedBackground />}

      {/* Header */}
      <header className="sticky top-0 z-40 glass-dark border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-foreground hover:text-primary transition-colors"
            data-testid="home-logo"
          >
            <Music className="w-5 h-5 text-primary" />
            <span className="font-serif font-semibold text-lg hidden sm:block">
              {settings?.siteTitle ?? "Official Soundtrack"}
            </span>
          </button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/admin")}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5"
              data-testid="link-admin"
            >
              Admin
            </button>
            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
              data-testid="btn-toggle-theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-12 text-center"
        >
          <h1 className="text-4xl md:text-6xl font-serif font-bold mb-4 leading-tight">
            {settings?.siteTitle ?? "Official Soundtrack"}
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto text-base md:text-lg">
            {settings?.siteDescription ?? "The official original soundtrack."}
          </p>

          {/* Stats */}
          {stats && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex items-center justify-center gap-6 mt-6 text-sm text-muted-foreground"
            >
              <span><span className="font-semibold text-foreground">{stats.totalTracks}</span> tracks</span>
              <span className="w-px h-3 bg-white/20" />
              <span><span className="font-semibold text-foreground">{stats.genreCount}</span> genres</span>
              <span className="w-px h-3 bg-white/20" />
              <span><span className="font-semibold text-foreground">{formatDuration(stats.totalDuration)}</span> total</span>
            </motion.div>
          )}
        </motion.section>

        {/* Featured */}
        {featured && featured.length > 0 && (
          <section className="mb-12" data-testid="section-featured">
            <h2 className="text-xl font-serif font-semibold mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary inline-block" />
              Featured
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {featured.map((track, i) => (
                <TrackCard key={track.id} track={track} queue={featured} index={i} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added */}
        {recent && recent.length > 0 && (
          <section className="mb-12" data-testid="section-recent">
            <h2 className="text-xl font-serif font-semibold mb-4 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-primary inline-block" />
              Recently Added
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {recent.map((track, i) => (
                <TrackCard key={track.id} track={track} queue={recent} index={i} />
              ))}
            </div>
          </section>
        )}

        {/* Library — search / filter / all tracks */}
        <section data-testid="section-library">
          <h2 className="text-xl font-serif font-semibold mb-4 flex items-center gap-2">
            <span className="w-1 h-5 rounded-full bg-primary inline-block" />
            Library
          </h2>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search tracks..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 bg-white/5 border-white/10"
                data-testid="input-search"
              />
            </div>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-36 bg-white/5 border-white/10" data-testid="select-sort">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sortOrder">Default</SelectItem>
                <SelectItem value="title">Title</SelectItem>
                <SelectItem value="releaseDate">Release Date</SelectItem>
                <SelectItem value="duration">Duration</SelectItem>
              </SelectContent>
            </Select>
            <Select value={order} onValueChange={setOrder}>
              <SelectTrigger className="w-28 bg-white/5 border-white/10" data-testid="select-order">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Asc</SelectItem>
                <SelectItem value="desc">Desc</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Genre pills */}
          {genreData && genreData.genres.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              <button
                onClick={() => setGenre("")}
                className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                  !genre ? "bg-primary text-primary-foreground border-primary" : "border-white/10 text-muted-foreground hover:border-white/20"
                }`}
                data-testid="genre-all"
              >
                All
              </button>
              {genreData.genres.map(g => (
                <button
                  key={g}
                  onClick={() => setGenre(g === genre ? "" : g)}
                  className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                    genre === g ? "bg-primary text-primary-foreground border-primary" : "border-white/10 text-muted-foreground hover:border-white/20"
                  }`}
                  data-testid={`genre-${g}`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {/* Track grid */}
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="aspect-square rounded-xl" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : tracks && tracks.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {tracks.map((track, i) => (
                <TrackCard key={track.id} track={track} queue={tracks} index={i} />
              ))}
            </div>
          ) : (
            <div className="text-center py-20 text-muted-foreground">
              <Music className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-serif text-lg">No tracks found</p>
              <p className="text-sm mt-1">
                {search || genre ? "Try a different search or filter" : "Add your first track from the admin dashboard"}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
