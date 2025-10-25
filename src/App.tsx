import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  MessageSquare, Paperclip, Send, Search, BookOpen, Database, FileText,
  Link, Sparkles, Building2, Plus, Lock, Info,
  ChevronDown, ChevronLeft, ChevronRight, History, GitCommit, BarChart3,
  Download, AlertTriangle, Settings, X, Copy as CopyIcon, ThumbsUp
} from "lucide-react";

/**
 * B2B Chat Workspace — Interactive Prototype (3‑pane)
 *
 * Interaction upgrades (visual system kept clean):
 *  - Versions tab: fixed navigation (Older/Newer), disabled edges, and a version dropdown.
 *  - Message bubbles: themed pastels (assistant) and soft gray (user) with accent stripe.
 *  - Toast notifications for feedback (copy/like/export/attach/add source).
 *  - Settings panel (Theme: Sky/Emerald/Violet; Density: Comfortable/Compact).
 *  - Pinned sources: add/remove chips; drag‑drop; filter Pinned/All/Fresh.
 *  - Export presets with confirmation toasts.
 *  - Hover message actions: Copy & Like.
 *  - Slash‑command palette (Cmd/Ctrl+K or typing '/') with keyboard nav.
 *  - Keyboard shortcuts: F → Focus, Esc → close overlays.
 *
 * Dev notes:
 *  - Small pure components with typed props; inline comments where it helps.
 *  - No raw newlines inside quoted strings; use "\\n" consistently.
 *  - Runtime smoke tests assert key layout contracts.
 */

// ---------- Theme tokens (CSS variables) ----------
const THEMES = {
  sky: {
    name: "Sky",
    vars: {
      "--accent-50": "#F0F9FF",
      "--accent-100": "#E0F2FE",
      "--accent-200": "#BAE6FD",
      "--accent-400": "#60A5FA",
      "--accent-600": "#2563EB",
      "--success-500": "#10B981",
      "--surface-muted": "#F8FAFC",
      "--text-strong": "#0F172A",
    },
  },
  emerald: {
    name: "Emerald",
    vars: {
      "--accent-50": "#ECFDF5",
      "--accent-100": "#D1FAE5",
      "--accent-200": "#A7F3D0",
      "--accent-400": "#34D399",
      "--accent-600": "#059669",
      "--success-500": "#22C55E",
      "--surface-muted": "#F6FEF8",
      "--text-strong": "#052e24",
    },
  },
  violet: {
    name: "Violet",
    vars: {
      "--accent-50": "#F5F3FF",
      "--accent-100": "#EDE9FE",
      "--accent-200": "#DDD6FE",
      "--accent-400": "#A78BFA",
      "--accent-600": "#7C3AED",
      "--success-500": "#16A34A",
      "--surface-muted": "#FAF8FF",
      "--text-strong": "#1c1136",
    },
  },
} as const;

type ThemeKey = keyof typeof THEMES;

type InspectorTab = "citations" | "actions" | "versions" | "metrics";

// ---------- Density ----------
const DENSITIES = {
  comfortable: { pad: "p-4", gap: "gap-4", row: "py-2", text: "text-sm", msgSpace: "space-y-4", minGap: 16 },
  compact: { pad: "p-3", gap: "gap-2", row: "py-1.5", text: "text-[13px]", msgSpace: "space-y-2", minGap: 8 },
} as const;

type DensityKey = keyof typeof DENSITIES;

// ---------- Small atoms ----------
const TagChip: React.FC<{ label: string; onRemove?: () => void }> = ({ label, onRemove }) => (
  <span
    className="inline-flex items-center gap-1.5 rounded-full border bg-white pl-2 pr-1 py-0.5 text-xs"
    style={{ borderColor: "var(--accent-200)", color: "var(--accent-600)" }}
  >
    {label}
    {onRemove && (
      <button onClick={onRemove} className="p-0.5 rounded hover:bg-gray-100" title="Remove">
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </span>
);

const SourceChip: React.FC<{ icon: any; label: string }> = ({ icon: Icon, label }) => (
  <button
    className="inline-flex items-center gap-2 rounded-full border bg-white px-2.5 py-1 text-xs hover:bg-gray-50"
    style={{ borderColor: "#E5E7EB" }}
  >
    <Icon className="h-3.5 w-3.5 text-gray-500" />
    <span className="text-gray-700 truncate max-w-[180px]">{label}</span>
  </button>
);

const Avatar: React.FC<{ name: string; color?: string }> = ({ name, color = "#111827" }) => {
  const initials = name.split(" ").filter(Boolean).map((n) => n[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="h-6 w-6 rounded-full grid place-items-center text-[10px] font-semibold text-white ring-2 ring-white" style={{ background: color }}>
      {initials}
    </div>
  );
};

const SeenBy: React.FC<{ names?: string[] }> = ({ names = [] }) => {
  if (!names.length) return null;
  return (
    <div className="invisible group-hover:visible absolute -bottom-5 left-9 text-[11px] text-gray-500">
      Seen by {names.join(", ")}
    </div>
  );
};

const Sentence: React.FC<{ children: React.ReactNode; source?: string }> = ({ children, source }) => (
  <span className="relative hover:cursor-help" style={{ background: "transparent" }}>
    {children}
    {source && (
      <span className="absolute z-10 hidden group-hover:inline-block left-0 top-full mt-2 w-72 rounded-md border bg-white text-xs text-gray-800 p-2 shadow" style={{ borderColor: "#E5E7EB" }}>
        <div className="font-medium mb-1">Source snippet</div>
        <div className="text-gray-700">{source}</div>
      </span>
    )}
  </span>
);

// ---------- Message cell with hover actions + pastel theming ----------
const Message: React.FC<{
  role: "assistant" | "user";
  children: React.ReactNode;
  sources?: { icon: any; label: string }[];
  selectedByColor?: string;
  seenByNames?: string[];
  density: typeof DENSITIES[DensityKey];
  onToast?: (t: string) => void;
}> = ({ role, children, sources, selectedByColor, seenByNames = [], density, onToast }) => {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [liked, setLiked] = useState(false);
  const handleCopy = async () => {
    try {
      const text = bodyRef.current?.innerText || "";
      await navigator.clipboard.writeText(text);
      onToast?.("Copied message to clipboard");
    } catch {
      onToast?.("Copy failed");
    }
  };
  const handleLike = () => {
    setLiked((v) => !v);
    onToast?.(liked ? "Removed like" : "Thanks for the feedback");
  };
  const isAssistant = role === "assistant";
  return (
    <div className={`chat-msg group relative flex ${density.gap} ${isAssistant ? "" : "flex-row-reverse"}`}>
      <div className={`h-8 w-8 shrink-0 rounded-full grid place-items-center text-white`} style={{ background: isAssistant ? "var(--accent-600)" : "#111827" }}>
        {isAssistant ? "AI" : "You"}
      </div>
      <div className="flex-1 space-y-2">
        <div
          className={`relative rounded-md border ${density.pad}`}
          style={{
            background: isAssistant ? "var(--accent-50)" : "#FCFCFD",
            borderColor: isAssistant ? "var(--accent-100)" : "#E5E7EB",
            boxShadow: `${isAssistant ? "inset 3px 0 0 var(--accent-200)" : "inset 3px 0 0 #E5E7EB"}${selectedByColor ? ", 0 0 0 2px var(--accent-50) inset" : ""}`,
          }}
        >
          {/* Hover action bar */}
          <div className="absolute right-2 -top-3 hidden rounded-full border bg-white px-2 py-0.5 text-xs text-gray-600 shadow-sm group-hover:flex" style={{ borderColor: "#E5E7EB" }}>
            <button onClick={handleCopy} className="inline-flex items-center gap-1 px-1 py-0.5 hover:text-gray-900" title="Copy">
              <CopyIcon className="h-3.5 w-3.5" /> Copy
            </button>
            <span className="mx-1 text-gray-300">·</span>
            <button onClick={handleLike} className={`inline-flex items-center gap-1 px-1 py-0.5 hover:text-gray-900 ${liked ? "text-[color:var(--accent-600)]" : ""}`} title="Like">
              <ThumbsUp className="h-3.5 w-3.5" /> {liked ? "Liked" : "Like"}
            </button>
          </div>
          <div ref={bodyRef} className={`prose ${density.text} max-w-none prose-p:mb-[20px] prose-ul:my-0 prose-li:my-[20px] prose-a:text-[color:var(--accent-600)]`}>
            {children}
          </div>
          {sources?.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sources.map((s, i) => (
                <SourceChip key={i} icon={s.icon} label={s.label} />
              ))}
            </div>
          ) : null}
        </div>
        <SeenBy names={seenByNames} />
      </div>
    </div>
  );
};

// ---------- Command palette ----------
const COMMANDS = [
  { id: "brief", title: "Brief", shortcut: "/brief", insert: "Create an executive brief with sections: Executive Summary, Patterns, Localization, Timing risk." },
  { id: "sop", title: "SOP", shortcut: "/sop", insert: "Draft a step-by-step SOP with owners, inputs, outputs, and SLAs." },
  { id: "jira", title: "Jira", shortcut: "/jira", insert: "Generate a Jira summary with issue counts, status breakdown, and top blockers." },
  { id: "confluence", title: "Confluence", shortcut: "/confluence", insert: "Prepare a Confluence page outline with headings and a references section." },
] as const;

type Command = typeof COMMANDS[number];

function useToasts() {
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const push = (text: string) => {
    const id = Math.floor(Date.now() + Math.random() * 1000);
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2000);
  };
  const ToastHost = () => (
    <div className="fixed bottom-4 right-4 z-[9999] space-y-2">
      {toasts.map((t) => (
        <div key={t.id} className="rounded-md border bg-white px-3 py-2 text-sm shadow" style={{ borderColor: "#E5E7EB" }}>
          {t.text}
        </div>
      ))}
    </div>
  );
  return { push, ToastHost } as const;
}

export default function App() {
  // Settings state (interactive)
  const [tenant, setTenant] = useState<ThemeKey>("sky");
  const [densityKey, setDensityKey] = useState<DensityKey>("comfortable");
  const density = DENSITIES[densityKey];
  const [focus, setFocus] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Inspector & sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("citations");

  // Data states
  const [grounding, setGrounding] = useState(true);
  const [sourcesFresh, setSourcesFresh] = useState(true);
  const [filter, setFilter] = useState<"Pinned" | "All" | "Fresh">("Pinned");

  // Pinned sources (stateful)
  type Source = { id: number; label: string; pinned?: boolean; fresh?: boolean };
  const [pinnedSources, setPinnedSources] = useState<Source[]>([
    { id: 1, label: "H500 Manual.pdf", pinned: true },
    { id: 2, label: "Jira Filter: H500 install", pinned: true, fresh: true },
    { id: 3, label: "Confluence KB", pinned: true },
  ]);

  const visibleChips = useMemo(() => {
    if (filter === "All") return pinnedSources;
    if (filter === "Fresh") return pinnedSources.filter((s) => s.fresh);
    return pinnedSources.filter((s) => s.pinned);
  }, [filter, pinnedSources]);

  const addSource = (label: string) => setPinnedSources((list) => [{ id: Math.floor(Math.random() * 1e6), label, pinned: true }, ...list]);
  const removeSource = (id: number) => setPinnedSources((list) => list.filter((s) => s.id !== id));

  // Compose
  const [query, setQuery] = useState("");

  // Toasts
  const { push: pushToast, ToastHost } = useToasts();

  // Theme vars
  const themeVars = THEMES[tenant].vars as React.CSSProperties;

  // Demo collaborators
  const collaborators = useMemo(() => ([
    { name: "Lea", color: "#2563EB" },
    { name: "Arun", color: "#059669" },
    { name: "Marta", color: "#DB2777" },
  ]), []);

  // Versions: order = oldest → newest for intuitive navigation
  const versions: { id: string; title: string; time: string; diff: string }[] = [
    { id: "v0", title: "v0 · Seed", time: "5 minutes ago", diff: "+ Added: Baseline structure" },
    { id: "v1", title: "v1 · AI draft", time: "2 minutes ago", diff: "+ Added: Pre‑flight firmware check\\n- Removed: Duplicate PSU note" },
  ];
  const [versionIndex, setVersionIndex] = useState(0);
  const prevVersion = () => setVersionIndex((i) => Math.max(i - 1, 0)); // Older
  const nextVersion = () => setVersionIndex((i) => Math.min(i + 1, versions.length - 1)); // Newer

  // Slash palette state
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("/");
  const [paletteIdx, setPaletteIdx] = useState(0);
  const filteredCmds: Command[] = useMemo(() => {
    const q = paletteQuery.replace(/^\//, "").toLowerCase();
    return COMMANDS.filter((c) => c.id.includes(q) || c.title.toLowerCase().includes(q));
  }, [paletteQuery]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
        setPaletteQuery("/");
        setPaletteIdx(0);
      }
      // Focus mode
      if (!/input|textarea|select/i.test((e.target as HTMLElement)?.tagName || "") && e.key.toLowerCase() === "f") {
        setFocus((v) => !v);
      }
      // Escape overlays
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setSettingsOpen(false);
        setExportOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // When the textarea input startswith '/', open palette
  useEffect(() => {
    if (query.startsWith("/") && !paletteOpen) setPaletteOpen(true);
    if (!query.startsWith("/") && paletteOpen) setPaletteOpen(false);
    if (query.startsWith("/")) setPaletteQuery(query);
  }, [query, paletteOpen]);

  // ---------- Runtime smoke tests (pseudo-tests) ----------
  useEffect(() => {
    try {
      // Equal heights check for composer controls
      const attach = document.querySelector('[data-testid="composer-attach"]') as HTMLElement | null;
      const input = document.querySelector('[data-testid="composer-input"]') as HTMLElement | null;
      const send = document.querySelector('[data-testid="composer-send"]') as HTMLElement | null;
      if (attach && input && send) {
        const ah = attach.offsetHeight, ih = input.offsetHeight, sh = send.offsetHeight;
        console.assert(ah === 40 && ih === 40 && sh === 40, `Composer controls should be 40px tall; got ${ah}/${ih}/${sh}`);
      }

      // Spacing checks
      const summary = document.querySelector('[data-testid="exec-summary"]') as HTMLElement | null;
      if (summary) {
        const mb = getComputedStyle(summary).marginBottom;
        console.assert(mb === "20px", `Exec Summary bottom margin should be 20px; got ${mb}`);
      }
      const items = document.querySelectorAll('[data-testid="issues-list"] li');
      items.forEach((li) => {
        const mb = getComputedStyle(li as Element).marginBottom;
        console.assert(mb === "20px", `List item margin should be 20px; got ${mb}`);
      });

      // Diff split sanity (test cases)
      const sample = "+ A\\n- B";
      console.assert(sample.split("\\n").length === 2, "Diff should split into two lines");
      console.assert(versions[1].diff.includes("+ ") && versions[1].diff.includes("- "), "Version diff should include add/remove markers");

      // Chat vertical spacing sanity
      const msgs = Array.from(document.querySelectorAll('.chat-msg')) as HTMLElement[];
      if (msgs.length >= 2) {
        const a = msgs[0].getBoundingClientRect();
        const b = msgs[1].getBoundingClientRect();
        const gap = Math.round(b.top - a.bottom);
        console.assert(gap >= density.minGap, `Chat messages should have at least ${density.minGap}px vertical gap; got ${gap}`);
      }
    } catch (e) {
      console.error("Smoke test failed:", e);
    }
  }, [density.minGap]);

  // Helpers
  const insertCommand = (cmd: Command) => {
    setQuery(cmd.insert);
    setPaletteOpen(false);
    pushToast(`Inserted ${cmd.title}`);
  };

  const onDropPinboard: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    const text = e.dataTransfer.getData("text/plain");
    addSource(text || "New source");
    pushToast("Pinned to context");
  };

  // ---------- Render ----------
  return (
    <div className="h-screen w-full text-gray-900" style={{ background: focus ? "#FFFFFF" : "var(--surface-muted)", ...themeVars }}>
      {/* Header */}
      <header className="h-14 border-b border-gray-200 bg-white sticky top-0 z-40">
        <div className="mx-auto max-w-[1400px] h-full px-4 flex items-center gap-3 relative">
          <Building2 className="h-5 w-5 text-[color:var(--text-strong)]" />
          <div className="font-semibold">KI Cockpit — Conversations</div>
          <div className="ml-auto w-full max-w-xl relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input placeholder="Search" className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-9 text-sm outline-none focus:ring-2" />
          </div>
          <div className="ml-2 hidden md:flex -space-x-2">
            {collaborators.map((c) => (
              <Avatar key={c.name} name={c.name} color={c.color} />
            ))}
          </div>
          <button onClick={() => setFocus((v) => !v)} className="ml-2 text-sm rounded-lg border border-gray-200 px-2.5 py-1.5 bg-white hover:bg-gray-50" title="Focus mode">
            {focus ? "Exit focus" : "Focus"}
          </button>
          <button onClick={() => setSettingsOpen((v) => !v)} className="ml-2 rounded-lg border border-gray-200 p-2 bg-white hover:bg-gray-50" title="Settings">
            <Settings className="h-4 w-4" />
          </button>

          {/* Settings panel */}
          {settingsOpen && (
            <div className="absolute right-3 top-12 z-50 w-72 rounded-xl border bg-white p-3 shadow" style={{ borderColor: "#E5E7EB" }}>
              <div className="text-sm font-semibold mb-2">Workspace settings</div>
              <div className="mb-3">
                <div className="text-xs text-gray-600 mb-1">Theme</div>
                <div className="flex items-center gap-2">
                  {(["sky", "emerald", "violet"] as ThemeKey[]).map((k) => (
                    <label key={k} className={`cursor-pointer inline-flex items-center gap-2 rounded-lg border px-2 py-1 text-sm ${tenant === k ? "bg-gray-50" : "bg-white"}`} style={{ borderColor: "#E5E7EB" }}>
                      <input type="radio" name="theme" checked={tenant === k} onChange={() => setTenant(k)} /> {THEMES[k].name}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-600 mb-1">Density</div>
                <div className="flex items-center gap-2">
                  {(["comfortable", "compact"] as DensityKey[]).map((k) => (
                    <label key={k} className={`cursor-pointer inline-flex items-center gap-2 rounded-lg border px-2 py-1 text-sm ${densityKey === k ? "bg-gray-50" : "bg-white"}`} style={{ borderColor: "#E5E7EB" }}>
                      <input type="radio" name="density" checked={densityKey === k} onChange={() => setDensityKey(k)} /> {k}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* 3‑pane layout */}
      <div className={`mx-auto max-w-[1400px] grid grid-cols-12 gap-4 p-4`}>
        {/* Left Sidebar */}
        {!focus && (
          <aside className={`${sidebarCollapsed ? "col-span-1" : "col-span-2"} bg-white rounded-xl border border-gray-200 p-2 flex flex-col`}>
            <div className="flex items-center justify-between mb-2">
              {!sidebarCollapsed && <div className="text-xs font-semibold text-gray-600 uppercase">Workspace</div>}
              <button data-testid="sidebar-toggle" onClick={() => setSidebarCollapsed((v) => !v)} className="rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50" title={sidebarCollapsed ? "Expand" : "Collapse"}>
                {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            </div>
            <div className={sidebarCollapsed ? "flex flex-col items-center gap-2" : "flex flex-col gap-1"}>
              <SidebarItem icon={MessageSquare} label="All Chats" active collapsed={sidebarCollapsed} />
              <SidebarItem icon={BookOpen} label="Docs" collapsed={sidebarCollapsed} />
              <SidebarItem icon={Database} label="Knowledge Bases" collapsed={sidebarCollapsed} />
              <SidebarItem icon={FileText} label="PDFs" collapsed={sidebarCollapsed} />
              <SidebarItem icon={Link} label="URLs" collapsed={sidebarCollapsed} />
            </div>
            {!sidebarCollapsed && (
              <button onClick={() => { addSource("Manual_Add.pdf"); pushToast("Source added"); }} className="mt-2 inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2 text-sm hover:bg-gray-50">
                <Plus className="h-4 w-4" /> Add source
              </button>
            )}
          </aside>
        )}

        {/* Main Column */}
        <main className={`${!focus ? (sidebarCollapsed ? "col-span-8" : "col-span-7") : "col-span-12"} ${density.pad} bg-white rounded-xl border border-gray-200 flex flex-col min-h-[70vh]`}>
          {/* Error ribbons */}
          {(!grounding || !sourcesFresh) && (
            <div className="mb-3 flex items-center justify-between rounded-md border px-3 py-2 text-sm" style={{ background: "var(--accent-50)", borderColor: "var(--accent-200)" }}>
              <div className="inline-flex items-center gap-2 text-gray-800">
                <AlertTriangle className="h-4 w-4" /> {grounding ? "Sources are stale." : "Grounding is off."}
              </div>
              <div className="inline-flex items-center gap-2">
                <button onClick={() => setGrounding(true)} className="rounded border px-2 py-1 text-sm" style={{ borderColor: "var(--accent-200)" }}>Reground</button>
                <button onClick={() => setSourcesFresh(true)} className="rounded border px-2 py-1 text-sm" style={{ borderColor: "var(--accent-200)" }}>Resync</button>
              </div>
            </div>
          )}

          {/* Context rail (pinboard) */}
          <div className={`mb-3 rounded-md border ${density.pad}`} style={{ background: "var(--accent-50)", borderColor: "var(--accent-100)" }} onDragOver={(e) => e.preventDefault()} onDrop={onDropPinboard}>
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {visibleChips.map((s) => (
                  <TagChip key={s.id} label={s.label} onRemove={() => removeSource(s.id)} />
                ))}
              </div>
              <div className="inline-flex items-center gap-1">
                {["Pinned", "All", "Fresh"].map((f) => (
                  <button key={f} onClick={() => setFilter(f as typeof filter)} className={`rounded px-2 py-1 text-xs border ${filter === f ? "bg-white" : "bg-transparent"}`} style={{ borderColor: "var(--accent-200)", color: "var(--accent-600)" }}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2 text-xs text-gray-600">Drag PDFs/URLs here to pin. Filtering: <span className="font-medium">{filter}</span></div>
          </div>

          {/* Title row */}
          <div className={`flex items-center justify-between ${density.row} mb-1`}>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Customer Support Brief</h2>
              <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs" style={{ background: "var(--accent-50)", borderColor: "var(--accent-200)", color: "var(--accent-600)" }}>
                <Sparkles className="h-3.5 w-3.5" /> Draft
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-600 relative">
              <label className="inline-flex items-center gap-2 select-none">
                <input type="checkbox" checked={grounding} onChange={() => setGrounding(!grounding)} className="h-3.5 w-3.5" /> Ground in pinned sources
              </label>
              <button onClick={() => setExportOpen((v) => !v)} className="inline-flex items-center gap-1 rounded border px-2 py-1" style={{ borderColor: "#E5E7EB" }}>
                <Download className="h-3.5 w-3.5" /> Export <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {exportOpen && (
                <div className="absolute right-0 top-6 z-50 w-44 rounded-md border bg-white p-1 shadow" style={{ borderColor: "#E5E7EB" }}>
                  {["Word (.docx)", "Confluence", "PDF"].map((opt) => (
                    <button key={opt} onClick={() => { setExportOpen(false); pushToast(`Exported to ${opt}`); }} className="w-full text-left rounded px-2 py-1.5 text-sm hover:bg-gray-50">
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Messages */}
          <div data-testid="messages-container" className={`flex-1 overflow-y-auto pr-1 ${density.msgSpace}`}>
            <Message density={density} role="user" onToast={pushToast}>
              <p>Summarize the H500 installation issues German customers reported last quarter and produce a one-page brief for the support team. Cite sources.</p>
            </Message>

            <Message density={density} role="assistant" onToast={pushToast} selectedByColor="#2563EB" seenByNames={["Lea", "Arun", "Marta"]} sources={[
              { icon: FileText, label: "H500_InstallGuide_v2.pdf §3.2 (p.12)" },
              { icon: Link, label: "Jira JQL: H500 install (42 issues)" },
              { icon: Database, label: "Confluence: H500 KB (Sept)" },
            ]}>
              <p className="group" data-testid="exec-summary" style={{ lineHeight: "calc(1em + 10px)", marginBottom: 20 }}>
                <strong>Executive Summary.</strong> <Sentence source="InstallGuide §3.2, p.12">Most failures trace to cable seating</Sentence> and <Sentence source="Confluence KB: Firmware matrix">firmware mismatch</Sentence>. Mean TTR: 18h. Ship a pre‑flight firmware check and a 3‑step cable seating checklist.
              </p>
              <ul data-testid="issues-list" style={{ lineHeight: "calc(1em + 10px)" }}>
                <li className="my-[20px]"><strong>Patterns:</strong> loose SATA (36%), outdated FW (28%), wrong PSU (11%).</li>
                <li className="my-[20px]"><strong>Localization:</strong> step 3.2 wording causes confusion in DE tickets.</li>
                <li className="my-[20px]"><strong>Timing risk:</strong> escalations cluster after rollout windows.</li>
              </ul>
            </Message>
          </div>

          {/* Composer — equalized 40px controls */}
          <div className="mt-3 rounded-lg border border-gray-200">
            <div className="flex items-center gap-2 p-2">
              {/* Attach: simulates file select by adding a chip */}
              <button data-testid="composer-attach" onClick={() => { addSource("Upload.pdf"); pushToast("Attached file"); }} className="h-10 w-10 grid place-items-center rounded border border-gray-200 bg-white hover:bg-gray-50" aria-label="Attach">
                <Paperclip className="h-4 w-4" />
              </button>
              <textarea
                data-testid="composer-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (paletteOpen) {
                    if (e.key === "ArrowDown") { e.preventDefault(); setPaletteIdx((i) => Math.min(i + 1, Math.max(0, filteredCmds.length - 1))); }
                    if (e.key === "ArrowUp") { e.preventDefault(); setPaletteIdx((i) => Math.max(i - 1, 0)); }
                    if (e.key === "Enter") { e.preventDefault(); insertCommand(filteredCmds[paletteIdx] || COMMANDS[0]); }
                    if (e.key === "Escape") { setPaletteOpen(false); }
                  }
                }}
                placeholder="Ask, or type / for templates"
                rows={1}
                className="h-10 w-full resize-none rounded border border-gray-200 bg-white px-3 text-sm outline-none focus:ring-2"
              />
              <button data-testid="composer-send" onClick={() => { pushToast("Message sent"); setQuery(""); }} className="h-10 rounded bg-gray-900 text-white px-3 inline-flex items-center gap-2 hover:bg-black">
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
          </div>

          {/* Palette overlay */}
          {paletteOpen && (
            <div className="fixed inset-0 z-[60]" onClick={() => setPaletteOpen(false)}>
              <div className="absolute inset-0 bg-black/10" />
              <div className="absolute left-1/2 top-[20%] -translate-x-1/2 w-[520px] rounded-xl border bg-white p-3 shadow-xl" style={{ borderColor: "#E5E7EB" }} onClick={(e) => e.stopPropagation()}>
                <div className="text-xs text-gray-600 mb-2">Slash commands</div>
                <input autoFocus value={paletteQuery} onChange={(e) => { setPaletteQuery(e.target.value); setPaletteIdx(0); }} className="w-full rounded-md border border-gray-200 px-2 py-1.5 text-sm outline-none" placeholder="/brief, /sop, /jira, /confluence" />
                <div className="mt-2 max-h-60 overflow-y-auto">
                  {filteredCmds.length ? (
                    filteredCmds.map((c, i) => (
                      <button key={c.id} onClick={() => insertCommand(c)} className={`w-full text-left rounded px-2 py-2 text-sm ${i === paletteIdx ? "bg-gray-50" : "bg-white"} hover:bg-gray-50`}>
                        <div className="flex items-center justify-between">
                          <div className="font-medium">{c.title}</div>
                          <div className="text-xs text-gray-500">{c.shortcut}</div>
                        </div>
                        <div className="text-xs text-gray-600 mt-1 line-clamp-2">{c.insert}</div>
                      </button>
                    ))
                  ) : (
                    <div className="text-sm text-gray-500 px-2 py-4">No matches</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          {!focus && (
            <div className="mt-2 text-xs text-gray-500 flex items-center justify-between">
              <div className="inline-flex items-center gap-2"><Lock className="h-3.5 w-3.5" /> SOC2 / GDPR</div>
              <div className="inline-flex items-center gap-2"><Info className="h-3.5 w-3.5" />Prototype for interview</div>
            </div>
          )}
        </main>

        {/* Right Inspector */}
        {!focus && (
          <aside className={`${inspectorCollapsed ? "col-span-1" : "col-span-3"} bg-white rounded-xl border border-gray-200 p-2 flex flex-col`}>
            <div className="flex items-center justify-between mb-2">
              {!inspectorCollapsed && <div className="text-xs font-semibold text-gray-600 uppercase">Inspector</div>}
              <button data-testid="inspector-toggle" onClick={() => setInspectorCollapsed((v) => !v)} className="rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50" title={inspectorCollapsed ? "Expand" : "Collapse"}>
                {inspectorCollapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>

            {/* Icon rail when collapsed */}
            {inspectorCollapsed ? (
              <div className="flex flex-col items-center gap-3">
                {[
                  { k: "citations", label: "Citations", icon: FileText },
                  { k: "actions", label: "Actions", icon: Sparkles },
                  { k: "versions", label: "Versions", icon: History },
                  { k: "metrics", label: "Metrics", icon: BarChart3 },
                ].map((t) => (
                  <button key={t.k} onClick={() => { setInspectorCollapsed(false); setInspectorTab(t.k as InspectorTab); }} className={`rounded-lg p-2 ${inspectorTab === t.k ? "bg-gray-100" : "hover:bg-gray-50"}`} title={t.label}>
                    <t.icon className="h-5 w-5" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <div className="mb-2">
                  {[
                    { k: "citations", label: "Citations", icon: FileText },
                    { k: "actions", label: "Actions", icon: Sparkles },
                    { k: "versions", label: "Versions", icon: History },
                    { k: "metrics", label: "Metrics", icon: BarChart3 },
                  ].map((t) => (
                    <button key={t.k} onClick={() => setInspectorTab(t.k as InspectorTab)} className={`mr-2 mb-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm border ${inspectorTab === t.k ? "bg-gray-50" : "bg-white"}`} style={{ borderColor: "#E5E7EB" }}>
                      <t.icon className="h-4 w-4" /> {t.label}
                    </button>
                  ))}
                </div>

                {inspectorTab === "citations" && (
                  <section className="space-y-2 text-sm p-1">
                    <div className="flex items-start gap-2">
                      <FileText className="h-4 w-4 text-gray-500 mt-0.5" />
                      <div>
                        <div className="font-medium">InstallGuide_v2.pdf</div>
                        <div className="text-xs text-gray-600">§3.2 · p.12 · quoted</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Database className="h-4 w-4 text-gray-500 mt-0.5" />
                      <div>
                        <div className="font-medium">Confluence · H500 KB</div>
                        <div className="text-xs text-gray-600">Updated Sept 2</div>
                      </div>
                    </div>
                  </section>
                )}

                {inspectorTab === "actions" && (
                  <section className="space-y-2 text-sm p-1">
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => insertCommand(COMMANDS[0])} className="rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 inline-flex items-center gap-2"><Sparkles className="h-4 w-4" /> Brief</button>
                      <button onClick={() => insertCommand(COMMANDS[1])} className="rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 inline-flex items-center gap-2"><FileText className="h-4 w-4" /> SOP</button>
                      <button onClick={() => insertCommand(COMMANDS[2])} className="rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 inline-flex items-center gap-2"><GitCommit className="h-4 w-4" /> Jira</button>
                      <button onClick={() => insertCommand(COMMANDS[3])} className="rounded-lg border border-gray-200 px-3 py-2 hover:bg-gray-50 inline-flex items-center gap-2"><BookOpen className="h-4 w-4" /> Confluence</button>
                    </div>
                  </section>
                )}

                {inspectorTab === "versions" && (
                  <section className="space-y-3 text-sm p-1">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-2">
                        <div className="text-xs text-gray-500">Revision history</div>
                        <select value={versionIndex} onChange={(e)=> setVersionIndex(parseInt(e.target.value))} className="rounded border border-gray-200 px-2 py-1 text-xs">
                          {versions.map((v, idx)=> (<option key={v.id} value={idx}>{v.title}</option>))}
                        </select>
                      </div>
                      <div className="inline-flex items-center gap-2">
                        <button onClick={prevVersion} disabled={versionIndex===0} className={`rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50 ${versionIndex===0?"opacity-50 cursor-not-allowed":""}`}>Older</button>
                        <button onClick={nextVersion} disabled={versionIndex===versions.length-1} className={`rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50 ${versionIndex===versions.length-1?"opacity-50 cursor-not-allowed":""}`}>Newer</button>
                      </div>
                    </div>
                    <div className="rounded-md border" style={{ borderColor: "#E5E7EB" }}>
                      <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: "#E5E7EB" }}>
                        <div className="inline-flex items-center gap-2"><History className="h-4 w-4" /> {versions[versionIndex].title}</div>
                        <div className="text-xs text-gray-500">{versions[versionIndex].time}</div>
                      </div>
                      <div className="p-3 text-xs">
                        {renderDiff(versions[versionIndex].diff)}
                      </div>
                    </div>
                  </section>
                )}

                {inspectorTab === "metrics" && (
                  <section className="space-y-2 text-sm p-1">
                    <div className="flex items-center justify-between"><span>Avg response time</span><span className="text-gray-600">1.2s</span></div>
                    <div className="flex items-center justify-between"><span>Grounded answers</span><span className="text-gray-600">98%</span></div>
                    <div className="flex items-center justify-between"><span>Citations per msg</span><span className="text-gray-600">2.1</span></div>
                  </section>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Toast host */}
      <ToastHost />
    </div>
  );
}

// ---------- Utilities ----------
function renderDiff(text: string) {
  const hasEscaped = text.indexOf("\\n") > -1;
  const normalized = hasEscaped ? text : text.replace(/\r\n/g, "\n");
  const lines = hasEscaped ? normalized.split("\\n") : normalized.split("\n");
  return (
    <div className="space-y-[10px]">
      {lines.map((line, idx) => {
        const t = line.trim();
        const isAdd = t.startsWith("+");
        const isRemove = t.startsWith("-");
        const cls = isAdd
          ? "text-green-700 bg-green-50 border-green-200"
          : isRemove
          ? "text-red-700 bg-red-50 border-red-200"
          : "text-gray-700 bg-gray-50 border-gray-200";
        return (
          <div key={idx} className={`rounded border px-2 py-1 ${cls}`}>{line}</div>
        );
      })}
    </div>
  );
}

function SidebarItem({ icon: Icon, label, active = false, collapsed = false }: { icon: any; label: string; active?: boolean; collapsed?: boolean }) {
  if (collapsed) {
    return (
      <button className={`w-full grid place-items-center rounded-lg p-2 ${active ? "bg-gray-50" : "hover:bg-gray-50"}`} title={label}>
        <Icon className={`h-5 w-5 ${active ? "text-gray-800" : "text-gray-600"}`} />
      </button>
    );
  }
  return (
    <button className={`w-full inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${active ? "bg-gray-50" : "hover:bg-gray-50"}`}>
      <Icon className={`h-4 w-4 ${active ? "text-gray-800" : "text-gray-600"}`} />
      <span className="truncate">{label}</span>
    </button>
  );
}
