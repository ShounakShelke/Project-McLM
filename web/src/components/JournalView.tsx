import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Mic,
  Plus,
  Search,
  Square,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { uploadMediaBlob } from '../storage/db';
import type { ExternalLink, JournalEntry, MediaAttachment } from '../types';
import {
  formatDateTime,
  normalizeExternalUrl,
  toDatetimeLocalValue,
  uid,
} from '../utils/helpers';
import { MarkdownLite } from './MarkdownLite';

interface JournalViewProps {
  entries: JournalEntry[];
  readOnly?: boolean;
  onSaveEntry: (entry: JournalEntry) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onSeedDecJournals?: () => Promise<void>;
}

function normalizeTag(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, '-');
  if (!clean) return '';
  return clean.startsWith('#') ? clean : `#${clean}`;
}

function getMonthKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getMonthLabel(monthKey: string): string {
  if (monthKey === 'unknown') return 'Undated';
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function getWeekInfo(iso: string): { key: string; label: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { key: 'unknown', label: 'Undated Week' };
  const day = d.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMonday);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const fmt = (dt: Date) =>
    dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { key, label: `Week of ${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}` };
}

export const JournalView: React.FC<JournalViewProps> = ({
  entries,
  readOnly = false,
  onSaveEntry,
  onDeleteEntry,
  onSeedDecJournals,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [layout, setLayout] = useState<'grid' | 'feed'>('grid');
  const [lightboxImg, setLightboxImg] = useState<MediaAttachment | null>(null);

  // Composer Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [title, setTitle] = useState('');
  const [timestamp, setTimestamp] = useState('');
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [futureNote, setFutureNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [images, setImages] = useState<MediaAttachment[]>([]);
  const [audioNotes, setAudioNotes] = useState<MediaAttachment[]>([]);
  const [links, setLinks] = useState<ExternalLink[]>([]);

  // Voice recorder & media upload state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((entry) => {
      (entry.tags || []).forEach((t) => {
        if (t.trim()) set.add(t);
      });
    });
    return Array.from(set);
  }, [entries]);

  const allMonths = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => set.add(getMonthKey(e.timestamp)));
    return Array.from(set).sort((a, b) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)));
  }, [entries, sortOrder]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (activeTag !== 'all' && !(entry.tags || []).includes(activeTag)) return false;
      if (selectedMonth !== 'all' && getMonthKey(entry.timestamp) !== selectedMonth) return false;
      if (!q) return true;
      return (
        (entry.title || '').toLowerCase().includes(q) ||
        (entry.notes || '').toLowerCase().includes(q) ||
        (entry.problem || '').toLowerCase().includes(q) ||
        (entry.solution || '').toLowerCase().includes(q) ||
        (entry.futureNote || '').toLowerCase().includes(q) ||
        (entry.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      const ta = Date.parse(a.timestamp) || 0;
      const tb = Date.parse(b.timestamp) || 0;
      return sortOrder === 'desc' ? tb - ta : ta - tb;
    });
  }, [entries, searchQuery, activeTag, selectedMonth, sortOrder]);

  const groupedByMonthAndWeek = useMemo(() => {
    const monthMap = new Map<string, Map<string, { label: string; entries: JournalEntry[] }>>();
    for (const entry of filteredEntries) {
      const mKey = getMonthKey(entry.timestamp);
      const { key: wKey, label: wLabel } = getWeekInfo(entry.timestamp);
      if (!monthMap.has(mKey)) monthMap.set(mKey, new Map());
      const weekMap = monthMap.get(mKey)!;
      if (!weekMap.has(wKey)) weekMap.set(wKey, { label: wLabel, entries: [] });
      weekMap.get(wKey)!.entries.push(entry);
    }
    return Array.from(monthMap.entries())
      .sort(([a], [b]) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)))
      .map(([monthKey, weekMap]) => ({
        monthKey,
        monthLabel: getMonthLabel(monthKey),
        weeks: Array.from(weekMap.entries())
          .sort(([a], [b]) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)))
          .map(([weekKey, data]) => ({ weekKey, weekLabel: data.label, entries: data.entries })),
      }));
  }, [filteredEntries, sortOrder]);

  const openComposer = (entry?: JournalEntry) => {
    setRecorderError(null);
    if (entry) {
      setEditingEntry(entry);
      setTitle(entry.title || '');
      setTimestamp(toDatetimeLocalValue(entry.timestamp));
      setNotes(entry.notes || '');
      setProblem(entry.problem || '');
      setSolution(entry.solution || '');
      setFutureNote(entry.futureNote || '');
      setTags(entry.tags || []);
      setImages(entry.images || []);
      setAudioNotes(entry.audioNotes || []);
      setLinks(entry.links || []);
    } else {
      setEditingEntry(null);
      setTitle('');
      setTimestamp(toDatetimeLocalValue(new Date().toISOString()));
      setNotes('');
      setProblem('');
      setSolution('');
      setFutureNote('');
      setTags([]);
      setImages([]);
      setAudioNotes([]);
      setLinks([]);
    }
    setCustomTagInput('');
    setModalOpen(true);
  };

  const closeComposer = () => {
    if (isRecording) stopRecording();
    setModalOpen(false);
  };

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const addCustomTag = () => {
    const normalized = normalizeTag(customTagInput);
    if (normalized && !tags.includes(normalized)) {
      setTags((prev) => [...prev, normalized]);
    }
    setCustomTagInput('');
  };

  const handleImageFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    setMediaBusy(true);
    setRecorderError(null);
    try {
      const loaded: MediaAttachment[] = [];
      for (const file of files) {
        const name = file.name || `image-${Date.now()}.png`;
        const mimeType = file.type || 'image/png';
        const publicUrl = await uploadMediaBlob(file, 'images', name, mimeType);
        loaded.push({
          id: uid('img'),
          name,
          mimeType,
          dataUrl: publicUrl,
          createdAt: new Date().toISOString(),
        });
      }
      setImages((prev) => [...prev, ...loaded]);
    } catch (err) {
      setRecorderError(`Image upload failed: ${String(err)}`);
    } finally {
      setMediaBusy(false);
    }
  };

  const handlePasteInModal = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) pastedImages.push(blob);
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      await handleImageFiles(pastedImages);
    }
  };

  const startRecording = async () => {
    setRecorderError(null);
    if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      setRecorderError('MediaRecorder API is not available in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setMediaBusy(true);
        try {
          const mime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: mime });
          const name = `voice-note-${Date.now()}.webm`;
          const publicUrl = await uploadMediaBlob(blob, 'audio', name, mime);
          setAudioNotes((prev) => [
            ...prev,
            {
              id: uid('audio'),
              name,
              mimeType: mime,
              dataUrl: publicUrl,
              createdAt: new Date().toISOString(),
            },
          ]);
        } catch (err) {
          setRecorderError(`Audio upload failed: ${String(err)}`);
        } finally {
          setMediaBusy(false);
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setRecorderError(`Microphone access error: ${String(err)}`);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaBusy || saving) return;
    setSaving(true);
    setRecorderError(null);
    const isoTime = timestamp ? new Date(timestamp).toISOString() : new Date().toISOString();
    const next: JournalEntry = {
      id: editingEntry?.id || uid('journal'),
      title,
      timestamp: Number.isNaN(Date.parse(isoTime)) ? new Date().toISOString() : isoTime,
      notes,
      problem,
      solution,
      futureNote,
      tags,
      images,
      audioNotes,
      links,
      updatedAt: new Date().toISOString(),
    };
    try {
      await onSaveEntry(next);
      closeComposer();
    } catch (err) {
      setRecorderError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="mclm-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-lg font-bold text-ink">
              Daily Study &amp; Experiment Journal
            </h1>
            <p className="text-xs text-muted">
              Isolated lab log for CampusX notes, PyTorch debugging, screenshots, and voice memos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && onSeedDecJournals && (
              <button
                type="button"
                onClick={() => void onSeedDecJournals()}
                className="rounded-lg border border-positive/50 bg-positive/10 px-2.5 py-1.5 text-xs font-semibold text-positive hover:bg-positive/20"
              >
                Sync Dec 20–22 Logs
              </button>
            )}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="mclm-input px-2.5 py-1.5 text-xs font-mono"
              title="Filter by month"
            >
              <option value="all">All Months</option>
              {allMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {getMonthLabel(mk)}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'desc' | 'asc')}
              className="mclm-input px-2.5 py-1.5 text-xs font-mono"
              title="Sort by month/date"
            >
              <option value="desc">Newest First</option>
              <option value="asc">Oldest First</option>
            </select>

            <div className="flex rounded-lg border border-borderc bg-surface-alt p-0.5">
              <button
                type="button"
                onClick={() => setLayout('grid')}
                className={`rounded-md p-1.5 ${
                  layout === 'grid'
                    ? 'bg-primary text-white dark:text-slate-950'
                    : 'text-muted hover:text-ink'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLayout('feed')}
                className={`rounded-md p-1.5 ${
                  layout === 'feed'
                    ? 'bg-primary text-white dark:text-slate-950'
                    : 'text-muted hover:text-ink'
                }`}
                title="Feed View"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={() => openComposer()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                New Log Entry
              </button>
            )}
          </div>
        </div>

        {/* Search + Tag Pills */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, titles, or tags..."
              className="mclm-input w-full py-2 pl-9 pr-3 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTag('all')}
              className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                activeTag === 'all'
                  ? 'border-primary bg-primary text-white dark:text-slate-950'
                  : 'border-borderc bg-surface-alt text-muted hover:text-ink'
              }`}
            >
              All ({entries.length})
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(activeTag === tag ? 'all' : tag)}
                className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                  activeTag === tag
                    ? 'border-primary bg-primary text-white dark:text-slate-950'
                    : 'border-borderc bg-surface-alt text-muted hover:text-ink'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Entries Grouped by Month & Week */}
      {filteredEntries.length === 0 ? (
        <div className="mclm-card border-dashed p-10 text-center">
          <p className="text-sm font-medium text-ink">No journal entries match this filter.</p>
          <p className="mt-1 text-xs text-muted">
            Create a study note, paste an architecture diagram screenshot, or record a quick voice memo.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByMonthAndWeek.map((monthGroup) => (
            <section key={monthGroup.monthKey} className="space-y-4">
              <div className="flex items-center justify-between border-b border-borderc pb-2">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-ink">
                  {monthGroup.monthLabel}
                </h2>
                <span className="font-mono text-[11px] text-muted">
                  {monthGroup.weeks.reduce((sum, w) => sum + w.entries.length, 0)} entries
                </span>
              </div>

              {monthGroup.weeks.map((weekGroup) => (
                <div key={weekGroup.weekKey} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-borderc bg-surface-alt px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                      {weekGroup.weekLabel}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      ({weekGroup.entries.length})
                    </span>
                  </div>

                  <div
                    className={
                      layout === 'grid'
                        ? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'
                        : 'mx-auto max-w-3xl space-y-4'
                    }
                  >
                    {weekGroup.entries.map((entry) => (
                      <article
                        key={entry.id}
                        className={`mclm-card flex flex-col p-4 ${
                          layout === 'grid' ? 'h-[340px]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 pb-2 border-b border-borderc/60 shrink-0">
                          <div className="min-w-0">
                            <h3 className="truncate font-heading text-sm font-bold text-ink">
                              {entry.title?.trim() || '(Untitled Log)'}
                            </h3>
                            <div className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
                              <Calendar className="h-3 w-3 shrink-0" />
                              <span className="truncate">{formatDateTime(entry.timestamp)}</span>
                            </div>
                          </div>
                          {!readOnly && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openComposer(entry)}
                                className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-primary"
                                title="Edit entry"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry.id)}
                                className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-accent"
                                title="Delete entry"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div
                          className={`mt-2.5 space-y-3 ${
                            layout === 'grid' ? 'flex-1 overflow-y-auto pr-1' : ''
                          }`}
                        >
                          {(entry.tags || []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {entry.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface-alt px-2 py-0.5 font-mono text-[11px] text-primary"
                                >
                                  <Tag className="h-2.5 w-2.5" />
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          <MarkdownLite content={entry.notes} />

                          {/* Problem / Solution / Note for Future */}
                          {(entry.problem?.trim() || entry.solution?.trim() || entry.futureNote?.trim()) && (
                            <div className="rounded-lg border border-borderc bg-surface-alt/60 p-2.5 space-y-2 text-[11px]">
                              {entry.problem?.trim() && (
                                <div>
                                  <span className="font-mono font-semibold uppercase tracking-wide text-accent">
                                    Problem:
                                  </span>{' '}
                                  <span className="text-ink whitespace-pre-wrap">{entry.problem}</span>
                                </div>
                              )}
                              {entry.solution?.trim() && (
                                <div>
                                  <span className="font-mono font-semibold uppercase tracking-wide text-primary">
                                    Solution:
                                  </span>{' '}
                                  <span className="text-ink whitespace-pre-wrap">{entry.solution}</span>
                                </div>
                              )}
                              {entry.futureNote?.trim() && (
                                <div>
                                  <span className="font-mono font-semibold uppercase tracking-wide text-muted">
                                    Note for Future:
                                  </span>{' '}
                                  <span className="text-ink whitespace-pre-wrap">{entry.futureNote}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Images */}
                          {(entry.images || []).length > 0 && (
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              {entry.images.map((img) => (
                                <button
                                  key={img.id}
                                  type="button"
                                  onClick={() => setLightboxImg(img)}
                                  className="overflow-hidden rounded-lg border border-borderc bg-surface-alt text-left hover:border-primary"
                                >
                                  <img
                                    src={img.dataUrl}
                                    alt={img.name}
                                    className="h-28 w-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Inline Voice Recordings */}
                          {(entry.audioNotes || []).length > 0 && (
                            <div className="space-y-2 pt-1">
                              {entry.audioNotes.map((aud) => (
                                <div
                                  key={aud.id}
                                  className="rounded-lg border border-borderc bg-surface-alt p-2 space-y-1"
                                >
                                  <div className="flex items-center justify-between font-mono text-[11px] text-muted">
                                    <span className="inline-flex items-center gap-1 text-ink truncate">
                                      <Mic className="h-3 w-3 shrink-0 text-primary" />
                                      {aud.name}
                                    </span>
                                  </div>
                                  <audio controls src={aud.dataUrl} className="h-8 w-full" />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* External Links */}
                          {(entry.links || []).length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {entry.links
                                .filter((l) => l.url?.trim())
                                .map((link) => (
                                  <a
                                    key={link.id}
                                    href={normalizeExternalUrl(link.url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface-alt px-2 py-1 text-[11px] font-medium text-primary hover:border-primary"
                                  >
                                    <ExternalLinkIcon className="h-3 w-3" />
                                    <span>{link.label?.trim() || link.url}</span>
                                  </a>
                                ))}
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      {/* Composer Modal (Supports Ctrl/Cmd+V Paste, File Upload, MediaRecorder, Links; All Fields Optional) */}
      {!readOnly && modalOpen && (
        <div
          onPaste={handlePasteInModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSave}
            className="mclm-card flex max-h-[90vh] w-full max-w-2xl flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-borderc px-5 py-3.5">
              <div>
                <h3 className="font-heading text-base font-bold text-ink">
                  {editingEntry ? 'Edit Journal Log' : 'New Journal Log'}
                </h3>
                <p className="text-[11px] text-muted">
                  All fields optional · Tip: press <kbd className="font-mono">Cmd+V</kbd> /{' '}
                  <kbd className="font-mono">Ctrl+V</kbd> anywhere here to paste screenshots.
                </p>
              </div>
              <button
                type="button"
                onClick={closeComposer}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-medium text-muted">Title</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. PyTorch KV-Cache & Logit Entropy Notes"
                    className="mclm-input w-full px-3 py-2"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-medium text-muted">Timestamp</span>
                  <input
                    type="datetime-local"
                    value={timestamp}
                    onChange={(e) => setTimestamp(e.target.value)}
                    className="mclm-input w-full px-3 py-2 font-mono"
                  />
                </label>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <span className="font-medium text-muted">Tags</span>
                {Array.from(new Set([...allTags, ...tags])).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...allTags, ...tags])).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`rounded-full border px-2.5 py-1 font-mono text-[11px] transition ${
                          tags.includes(tag)
                            ? 'border-primary bg-primary text-white dark:text-slate-950'
                            : 'border-borderc bg-surface-alt text-muted hover:text-ink'
                        }`}
                      >
                        {tag} {tags.includes(tag) ? '×' : ''}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTag();
                      }
                    }}
                    placeholder="Add custom tag (e.g. #halueval)"
                    className="mclm-input flex-1 px-3 py-1.5 font-mono"
                  />
                  <button
                    type="button"
                    onClick={addCustomTag}
                    className="rounded-lg border border-borderc px-3 py-1.5 font-medium text-ink hover:border-primary"
                  >
                    Add Tag
                  </button>
                </div>
              </div>

              {/* Markdown Notes */}
              <label className="block space-y-1">
                <span className="font-medium text-muted">Markdown Notes</span>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write observations, loss curves, equations, or debug findings..."
                  className="mclm-input w-full p-3 font-mono text-xs"
                />
              </label>

              {/* Problem, Solution & Note for Future */}
              <div className="rounded-xl border border-borderc bg-surface-alt/50 p-3 space-y-2.5">
                <span className="block font-semibold text-ink">
                  Problem, Solution &amp; Note for Future
                </span>
                <label className="block space-y-1">
                  <span className="font-medium text-accent">Problem</span>
                  <textarea
                    rows={2}
                    value={problem}
                    onChange={(e) => setProblem(e.target.value)}
                    placeholder="What issue or blocker did you hit?"
                    className="mclm-input w-full p-2.5 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-primary">Solution</span>
                  <textarea
                    rows={2}
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    placeholder="How did you fix or work around it?"
                    className="mclm-input w-full p-2.5 font-mono text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-muted">Note for Future</span>
                  <textarea
                    rows={2}
                    value={futureNote}
                    onChange={(e) => setFutureNote(e.target.value)}
                    placeholder="Key takeaway or reminder to review later..."
                    className="mclm-input w-full p-2.5 font-mono text-xs"
                  />
                </label>
              </div>

              {/* Image Upload & Paste */}
              <div className="rounded-xl border border-borderc bg-surface-alt/50 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <ImagePlus className="h-3.5 w-3.5 text-primary" />
                    Images ({images.length}) {mediaBusy && '· Uploading...'}
                  </span>
                  <button
                    type="button"
                    onClick={() => imgInputRef.current?.click()}
                    className="rounded-md border border-borderc bg-surface px-2.5 py-1 font-medium text-ink hover:border-primary"
                  >
                    Upload Image(s)
                  </button>
                  <input
                    ref={imgInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      if (e.target.files) handleImageFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {images.map((img) => (
                      <div key={img.id} className="relative overflow-hidden rounded-lg border border-borderc">
                        <img src={img.dataUrl} alt={img.name} className="h-24 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((i) => i.id !== img.id))}
                          className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white hover:bg-accent"
                          title="Remove image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* In-Browser Voice Recorder */}
              <div className="rounded-xl border border-borderc bg-surface-alt/50 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Mic className="h-3.5 w-3.5 text-primary" />
                    Voice Notes ({audioNotes.length})
                  </span>
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 font-semibold text-white dark:text-slate-950"
                    >
                      <Mic className="h-3.5 w-3.5" /> Record Audio
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1 font-semibold text-white animate-pulse"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      Stop ({formatTimer(recordSeconds)})
                    </button>
                  )}
                </div>

                {recorderError && (
                  <p className="text-xs text-accent">{recorderError}</p>
                )}

                {audioNotes.length > 0 && (
                  <div className="space-y-2">
                    {audioNotes.map((aud) => (
                      <div key={aud.id} className="flex items-center gap-2">
                        <audio controls src={aud.dataUrl} className="h-8 flex-1" />
                        <button
                          type="button"
                          onClick={() =>
                            setAudioNotes((prev) => prev.filter((a) => a.id !== aud.id))
                          }
                          className="rounded p-1 text-muted hover:text-accent"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Links */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-medium text-muted">
                    <Link2 className="h-3.5 w-3.5 text-primary" /> External Links
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLinks((prev) => [...prev, { id: uid('jlink'), label: '', url: '' }])
                    }
                    className="inline-flex items-center gap-1 rounded border border-borderc px-2 py-1 text-[11px] font-medium text-ink hover:border-primary"
                  >
                    <Plus className="h-3 w-3" /> Add Link
                  </button>
                </div>
                {links.map((link) => (
                  <div key={link.id} className="flex gap-2">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) =>
                        setLinks((prev) =>
                          prev.map((l) => (l.id === link.id ? { ...l, label: e.target.value } : l))
                        )
                      }
                      placeholder="Label"
                      className="mclm-input flex-1 px-2.5 py-1.5"
                    />
                    <input
                      type="url"
                      value={link.url}
                      onChange={(e) =>
                        setLinks((prev) =>
                          prev.map((l) => (l.id === link.id ? { ...l, url: e.target.value } : l))
                        )
                      }
                      placeholder="https://..."
                      className="mclm-input flex-[2] px-2.5 py-1.5 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setLinks((prev) => prev.filter((l) => l.id !== link.id))}
                      className="rounded border border-borderc p-1.5 text-muted hover:text-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-borderc px-5 py-3.5">
              <button
                type="button"
                onClick={closeComposer}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mediaBusy || saving}
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950 disabled:opacity-50"
              >
                {mediaBusy ? 'Uploading Media...' : saving ? 'Saving...' : 'Save Log Entry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
        >
          <div className="relative max-h-[90vh] max-w-4xl">
            <img
              src={lightboxImg.dataUrl}
              alt={lightboxImg.name}
              className="max-h-[85vh] rounded-xl border border-borderc object-contain"
            />
            <div className="mt-2 text-center font-mono text-xs text-white/80">
              {lightboxImg.name} (click anywhere to close)
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
