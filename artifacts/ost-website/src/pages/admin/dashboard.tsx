import { useState, useRef, useEffect, DragEvent } from "react";
import { motion } from "framer-motion";
import {
  Music, Plus, Pencil, Trash2, GripVertical, Star, StarOff,
  ArrowLeft, LogOut, Settings, Upload, X, Save, Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import {
  useAdminMe, useAdminLogout, useListTracks, useCreateTrack,
  useUpdateTrack, useDeleteTrack, useReorderTracks,
  useGetSiteSettings, useUpdateSiteSettings,
  useRequestUploadUrl, Track,
} from "@workspace/api-client-react";
import AnimatedBackground from "@/components/animated-background";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { formatDuration, getCoverUrl } from "@/lib/utils";

/* ─── Track Form ──────────────────────────────────────────────────── */
interface TrackFormData {
  title: string;
  subtitle: string;
  description: string;
  genres: string;
  releaseDate: string;
  duration: string;
  isFeatured: boolean;
  coverArtPath: string;
  audioPath: string;
}

const emptyForm = (): TrackFormData => ({
  title: "", subtitle: "", description: "", genres: "",
  releaseDate: "", duration: "", isFeatured: false,
  coverArtPath: "", audioPath: "",
});

function trackToForm(track: Track): TrackFormData {
  return {
    title: track.title ?? "",
    subtitle: track.subtitle ?? "",
    description: track.description ?? "",
    genres: (track.genres ?? []).join(", "),
    releaseDate: track.releaseDate ?? "",
    duration: track.duration != null ? String(track.duration) : "",
    isFeatured: track.isFeatured ?? false,
    coverArtPath: track.coverArtPath ?? "",
    audioPath: track.audioPath ?? "",
  };
}

function formToPayload(f: TrackFormData) {
  return {
    title: f.title,
    subtitle: f.subtitle || undefined,
    description: f.description || undefined,
    genres: f.genres ? f.genres.split(",").map(g => g.trim()).filter(Boolean) : [],
    releaseDate: f.releaseDate || undefined,
    duration: f.duration ? parseInt(f.duration, 10) : undefined,
    isFeatured: f.isFeatured,
    coverArtPath: f.coverArtPath || undefined,
    audioPath: f.audioPath || undefined,
  };
}

/* ─── File Upload Helper ──────────────────────────────────────────── */
function uploadWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload failed: ${xhr.status}`));
    });
    xhr.addEventListener("error", () => reject(new Error("Network error during upload")));
    xhr.send(file);
  });
}

interface UploadState {
  name: string | null;
  progress: number; // 0-100
}

function useFileUpload() {
  const requestUrl = useRequestUploadUrl();
  const [coverUpload, setCoverUpload] = useState<UploadState>({ name: null, progress: 0 });
  const [audioUpload, setAudioUpload] = useState<UploadState>({ name: null, progress: 0 });

  async function upload(
    file: File,
    kind: "cover" | "audio",
    onPath: (path: string) => void,
  ) {
    const setUpload = kind === "cover" ? setCoverUpload : setAudioUpload;
    setUpload({ name: file.name, progress: 0 });
    try {
      const result = await requestUrl.mutateAsync({
        data: { contentType: file.type, name: file.name, size: file.size },
      });
      await uploadWithProgress(result.uploadURL, file, (pct) =>
        setUpload({ name: file.name, progress: pct }),
      );
      onPath(result.objectPath);
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setUpload({ name: null, progress: 0 });
    }
  }

  return { upload, coverUpload, audioUpload };
}

/* ─── Track Form Dialog ───────────────────────────────────────────── */
interface TrackFormProps {
  initial: TrackFormData;
  onSave: (data: TrackFormData) => void;
  onCancel: () => void;
  isSaving: boolean;
}

function TrackForm({ initial, onSave, onCancel, isSaving }: TrackFormProps) {
  const [form, setForm] = useState<TrackFormData>(initial);
  const { upload, coverUpload, audioUpload } = useFileUpload();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const set = (key: keyof TrackFormData, value: string | boolean) =>
    setForm(f => ({ ...f, [key]: value }));

  async function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await upload(file, "cover", path => set("coverArtPath", path));
  }

  async function handleAudioChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const audioEl = new Audio(URL.createObjectURL(file));
    audioEl.addEventListener("loadedmetadata", () => {
      if (isFinite(audioEl.duration)) set("duration", String(Math.round(audioEl.duration)));
    });
    await upload(file, "audio", path => set("audioPath", path));
  }

  const isUploading = !!coverUpload.name || !!audioUpload.name;

  return (
    <div className="glass-card rounded-xl p-6 space-y-4" data-testid="track-form">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Title *</label>
          <Input value={form.title} onChange={e => set("title", e.target.value)}
            className="bg-white/5 border-white/10" placeholder="Track title" data-testid="form-title" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Subtitle</label>
          <Input value={form.subtitle} onChange={e => set("subtitle", e.target.value)}
            className="bg-white/5 border-white/10" placeholder="Optional subtitle" data-testid="form-subtitle" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Genres (comma-separated)</label>
          <Input value={form.genres} onChange={e => set("genres", e.target.value)}
            className="bg-white/5 border-white/10" placeholder="Cinematic, Orchestral" data-testid="form-genres" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Release Date</label>
          <Input type="date" value={form.releaseDate} onChange={e => set("releaseDate", e.target.value)}
            className="bg-white/5 border-white/10" data-testid="form-release-date" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Duration (seconds)</label>
          <Input type="number" value={form.duration} onChange={e => set("duration", e.target.value)}
            className="bg-white/5 border-white/10" placeholder="180" data-testid="form-duration" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Featured</label>
          <div className="flex items-center gap-3 mt-2">
            <Switch
              checked={form.isFeatured}
              onCheckedChange={v => set("isFeatured", v)}
              data-testid="form-is-featured"
            />
            <span className="text-sm">{form.isFeatured ? "Yes — show in featured" : "No"}</span>
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Description</label>
        <Textarea value={form.description} onChange={e => set("description", e.target.value)}
          className="bg-white/5 border-white/10 min-h-20 resize-none" placeholder="Track description..."
          data-testid="form-description" />
      </div>

      {/* File uploads */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Cover art */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Cover Art</label>
          <div
            className="border border-dashed border-white/15 rounded-lg p-4 text-center cursor-pointer hover:border-primary/40 transition-colors"
            onClick={() => !coverUpload.name && coverInputRef.current?.click()}
            data-testid="upload-cover"
          >
            {coverUpload.name ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="truncate max-w-[120px]">{coverUpload.name}</span>
                  <span className="font-medium text-primary">{coverUpload.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-150"
                    style={{ width: `${coverUpload.progress}%` }}
                  />
                </div>
              </div>
            ) : form.coverArtPath ? (
              <div className="flex items-center gap-2 text-sm">
                <img src={getCoverUrl(form.coverArtPath) ?? ""} alt="cover" className="w-10 h-10 rounded object-cover" />
                <span className="text-muted-foreground truncate">Cover uploaded ✓</span>
                <button className="ml-auto text-destructive" onClick={e => { e.stopPropagation(); set("coverArtPath", ""); }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="text-muted-foreground text-sm">
                <Upload className="w-5 h-5 mx-auto mb-1" />
                Click to upload image
              </div>
            )}
          </div>
          <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handleCoverChange} />
        </div>

        {/* Audio file */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Audio File</label>
          <div
            className="border border-dashed border-white/15 rounded-lg p-4 text-center cursor-pointer hover:border-primary/40 transition-colors"
            onClick={() => !audioUpload.name && audioInputRef.current?.click()}
            data-testid="upload-audio"
          >
            {audioUpload.name ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="truncate max-w-[120px]">{audioUpload.name}</span>
                  <span className="font-medium text-primary">{audioUpload.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-150"
                    style={{ width: `${audioUpload.progress}%` }}
                  />
                </div>
              </div>
            ) : form.audioPath ? (
              <div className="flex items-center gap-2 text-sm">
                <Music className="w-5 h-5 text-primary flex-shrink-0" />
                <span className="text-muted-foreground truncate">Audio uploaded ✓</span>
                <button className="ml-auto text-destructive" onClick={e => { e.stopPropagation(); set("audioPath", ""); }}>
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="text-muted-foreground text-sm">
                <Upload className="w-5 h-5 mx-auto mb-1" />
                Click to upload audio
              </div>
            )}
          </div>
          <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={handleAudioChange} />
        </div>
      </div>

      <div className="flex gap-3 justify-end pt-2">
        <Button variant="ghost" onClick={onCancel} data-testid="form-cancel">Cancel</Button>
        <Button
          onClick={() => onSave(form)}
          disabled={isSaving || !form.title.trim() || isUploading}
          data-testid="form-save"
        >
          {isSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</> : <><Save className="w-4 h-4 mr-2" /> Save</>}
        </Button>
      </div>
    </div>
  );
}

/* ─── Main Dashboard ──────────────────────────────────────────────── */
export default function AdminDashboardPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: session, isLoading: sessionLoading } = useAdminMe();
  const logout = useAdminLogout();
  const { data: tracks, isLoading: tracksLoading } = useListTracks();
  const { data: settings } = useGetSiteSettings();
  const createTrack = useCreateTrack();
  const updateTrack = useUpdateTrack();
  const deleteTrack = useDeleteTrack();
  const reorderTracks = useReorderTracks();
  const updateSettings = useUpdateSiteSettings();

  /* Editing state */
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  /* Drag-and-drop */
  const [orderedTracks, setOrderedTracks] = useState<typeof tracks>(undefined);
  const dragIdRef = useRef<number | null>(null);
  const dragOverIdRef = useRef<number | null>(null);

  /* Settings form */
  const [settingsForm, setSettingsForm] = useState({
    siteTitle: "", siteDescription: "", animatedBackground: true, darkModeDefault: true,
  });

  useEffect(() => {
    if (settings) {
      setSettingsForm({
        siteTitle: settings.siteTitle ?? "",
        siteDescription: settings.siteDescription ?? "",
        animatedBackground: settings.animatedBackground ?? true,
        darkModeDefault: settings.darkModeDefault ?? true,
      });
    }
  }, [settings]);

  useEffect(() => {
    if (tracks) setOrderedTracks(tracks);
  }, [tracks]);

  /* Auth guard */
  useEffect(() => {
    if (!sessionLoading && session && !session.authenticated) {
      navigate("/admin/login");
    }
  }, [session, sessionLoading, navigate]);

  if (sessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.authenticated) return null;

  /* ── Handlers ── */
  async function handleCreate(form: TrackFormData) {
    const payload = formToPayload(form);
    createTrack.mutate({ data: payload as Parameters<typeof createTrack.mutate>[0]["data"] }, {
      onSuccess: () => { toast({ title: "Track created" }); setShowCreate(false); },
      onError: () => toast({ title: "Failed to create track", variant: "destructive" }),
    });
  }

  async function handleUpdate(id: number, form: TrackFormData) {
    const payload = formToPayload(form);
    updateTrack.mutate({ id, data: payload as Parameters<typeof updateTrack.mutate>[0]["data"] }, {
      onSuccess: () => { toast({ title: "Track updated" }); setEditingId(null); },
      onError: () => toast({ title: "Failed to update track", variant: "destructive" }),
    });
  }

  async function handleDelete(id: number, title: string) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    deleteTrack.mutate({ id }, {
      onSuccess: () => toast({ title: "Track deleted" }),
      onError: () => toast({ title: "Failed to delete track", variant: "destructive" }),
    });
  }

  /* ── Drag-and-drop ── */
  function onDragStart(e: DragEvent<HTMLDivElement>, id: number) {
    dragIdRef.current = id;
    e.currentTarget.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
  }

  function onDragOver(e: DragEvent<HTMLDivElement>, id: number) {
    e.preventDefault();
    dragOverIdRef.current = id;
    e.dataTransfer.dropEffect = "move";
    e.currentTarget.classList.add("drag-over");
  }

  function onDragLeave(e: DragEvent<HTMLDivElement>) {
    e.currentTarget.classList.remove("drag-over");
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.classList.remove("drag-over", "dragging");
    if (!orderedTracks || dragIdRef.current === null || dragOverIdRef.current === null) return;
    if (dragIdRef.current === dragOverIdRef.current) return;

    const newOrder = [...orderedTracks];
    const fromIdx = newOrder.findIndex(t => t.id === dragIdRef.current);
    const toIdx = newOrder.findIndex(t => t.id === dragOverIdRef.current);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = newOrder.splice(fromIdx, 1);
    newOrder.splice(toIdx, 0, moved);
    setOrderedTracks(newOrder);
    reorderTracks.mutate({ data: { orderedIds: newOrder.map(t => t.id) } }, {
      onSuccess: () => toast({ title: "Order saved" }),
      onError: () => toast({ title: "Failed to save order", variant: "destructive" }),
    });
    dragIdRef.current = null;
    dragOverIdRef.current = null;
  }

  function onDragEnd(e: DragEvent<HTMLDivElement>) {
    e.currentTarget.classList.remove("dragging");
  }

  /* ── Settings save ── */
  function saveSettings() {
    updateSettings.mutate({ data: settingsForm }, {
      onSuccess: () => toast({ title: "Settings saved" }),
      onError: () => toast({ title: "Failed to save settings", variant: "destructive" }),
    });
  }

  const displayTracks = orderedTracks ?? tracks ?? [];

  return (
    <div className="min-h-screen pb-16">
      <AnimatedBackground />

      {/* Header */}
      <header className="sticky top-0 z-40 glass-dark border-b border-white/5">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground transition-colors" data-testid="btn-admin-home">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <Music className="w-5 h-5 text-primary" />
            <h1 className="font-serif font-semibold">Admin Dashboard</h1>
          </div>
          <button
            onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/admin/login") })}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            data-testid="btn-logout"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <Tabs defaultValue="tracks">
          <TabsList className="mb-6 glass bg-transparent border border-white/10">
            <TabsTrigger value="tracks" className="gap-2" data-testid="tab-tracks">
              <Music className="w-4 h-4" /> Tracks
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2" data-testid="tab-settings">
              <Settings className="w-4 h-4" /> Site Settings
            </TabsTrigger>
          </TabsList>

          {/* ── Tracks Tab ── */}
          <TabsContent value="tracks">
            <div className="flex items-center justify-between mb-4">
              <p className="text-muted-foreground text-sm">
                {displayTracks.length} track{displayTracks.length !== 1 ? "s" : ""} — drag rows to reorder
              </p>
              <Button onClick={() => { setShowCreate(true); setEditingId(null); }} size="sm" data-testid="btn-create-track">
                <Plus className="w-4 h-4 mr-1" /> Add Track
              </Button>
            </div>

            {/* Create form */}
            {showCreate && (
              <div className="mb-6">
                <h3 className="text-sm font-medium mb-3 text-primary">New Track</h3>
                <TrackForm
                  initial={emptyForm()}
                  onSave={handleCreate}
                  onCancel={() => setShowCreate(false)}
                  isSaving={createTrack.isPending}
                />
              </div>
            )}

            {/* Track list */}
            {tracksLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="space-y-2" data-testid="track-list">
                {displayTracks.map((track) => (
                  <div key={track.id}>
                    {editingId === track.id ? (
                      <div className="mb-2">
                        <h3 className="text-sm font-medium mb-3 text-primary">Edit: {track.title}</h3>
                        <TrackForm
                          initial={trackToForm(track)}
                          onSave={form => handleUpdate(track.id, form)}
                          onCancel={() => setEditingId(null)}
                          isSaving={updateTrack.isPending}
                        />
                      </div>
                    ) : (
                      <div
                        draggable
                        onDragStart={e => onDragStart(e, track.id)}
                        onDragOver={e => onDragOver(e, track.id)}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        onDragEnd={onDragEnd}
                        className="glass-card rounded-xl px-4 py-3 flex items-center gap-3 transition-all"
                        data-testid={`track-row-${track.id}`}
                      >
                        <GripVertical className="w-4 h-4 text-muted-foreground/40 cursor-grab active:cursor-grabbing flex-shrink-0" />

                        {/* Cover thumbnail */}
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                          {track.coverArtPath ? (
                            <img src={getCoverUrl(track.coverArtPath) ?? ""} alt={track.title} className="w-full h-full object-cover" />
                          ) : (
                            <Music className="w-5 h-5 m-2.5 text-muted-foreground/40" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{track.title}</span>
                            {track.isFeatured && <Star className="w-3 h-3 text-primary flex-shrink-0 fill-current" />}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-muted-foreground">{formatDuration(track.duration)}</span>
                            {(track.genres ?? []).slice(0, 2).map(g => (
                              <Badge key={g} variant="secondary" className="text-xs px-1.5 py-0">{g}</Badge>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => updateTrack.mutate({ id: track.id, data: { isFeatured: !track.isFeatured } }, {
                              onSuccess: () => toast({ title: track.isFeatured ? "Removed from featured" : "Added to featured" }),
                            })}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary transition-colors hover:bg-white/5"
                            title={track.isFeatured ? "Remove from featured" : "Mark featured"}
                            data-testid={`btn-toggle-featured-${track.id}`}
                          >
                            {track.isFeatured ? <StarOff className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => { setEditingId(track.id); setShowCreate(false); }}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors hover:bg-white/5"
                            data-testid={`btn-edit-${track.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(track.id, track.title)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive transition-colors hover:bg-destructive/10"
                            data-testid={`btn-delete-${track.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {displayTracks.length === 0 && !showCreate && (
                  <div className="text-center py-16 text-muted-foreground">
                    <Music className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No tracks yet. Click "Add Track" to get started.</p>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* ── Settings Tab ── */}
          <TabsContent value="settings">
            <div className="glass-card rounded-xl p-6 max-w-lg space-y-5" data-testid="settings-form">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Site Title</label>
                <Input
                  value={settingsForm.siteTitle}
                  onChange={e => setSettingsForm(f => ({ ...f, siteTitle: e.target.value }))}
                  className="bg-white/5 border-white/10"
                  data-testid="settings-title"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Site Description</label>
                <Textarea
                  value={settingsForm.siteDescription}
                  onChange={e => setSettingsForm(f => ({ ...f, siteDescription: e.target.value }))}
                  className="bg-white/5 border-white/10 resize-none"
                  rows={3}
                  data-testid="settings-description"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Animated Background</p>
                  <p className="text-xs text-muted-foreground">Show floating orb animations</p>
                </div>
                <Switch
                  checked={settingsForm.animatedBackground}
                  onCheckedChange={v => setSettingsForm(f => ({ ...f, animatedBackground: v }))}
                  data-testid="settings-animated-bg"
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Dark Mode Default</p>
                  <p className="text-xs text-muted-foreground">Default theme for new visitors</p>
                </div>
                <Switch
                  checked={settingsForm.darkModeDefault}
                  onCheckedChange={v => setSettingsForm(f => ({ ...f, darkModeDefault: v }))}
                  data-testid="settings-dark-mode"
                />
              </div>
              <Button onClick={saveSettings} disabled={updateSettings.isPending} data-testid="btn-save-settings">
                {updateSettings.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Settings</>}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
