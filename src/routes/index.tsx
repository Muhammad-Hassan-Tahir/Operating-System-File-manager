import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, Check, ChevronDown, ChevronRight, ChevronUp, CircleHelp, Code2, Copy, Download, File, FilePlus2, FileText, Folder, FolderOpen, FolderPlus, HardDrive, Home, Image, Info, List, LockKeyhole, Menu, MoreHorizontal, Move, Pencil, RefreshCw, RotateCcw, Save, Search, ShieldCheck, Terminal, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyAction, BIN, concepts, createWorkspace, entrySize, formatDate, formatSize, getPath, isWithin, ROOT, searchEntries, type Action, type Entry, type Operation } from "@/lib/workspace";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "My Files · OS File Manager" },
    { name: "description", content: "Explore an interactive educational file manager: organize a simulated workspace, edit files, inspect permissions, and discover OS concepts." },
    { property: "og:title", content: "My Files · OS File Manager" },
    { property: "og:description", content: "Your files, organized in one place. Explore files, folders, permissions, and operating-system activity." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: FileManager,
});

type Modal = Operation | "open" | "properties" | "help" | "storage" | null;
type LogEntry = { time: string; message: string; concept: string };
type SortColumn = "name" | "kind" | "size" | "modified" | "permissions";
const navItems = [
  { id: "home", label: "Home", folder: ROOT, icon: Home },
  { id: ROOT, label: "My Files", folder: ROOT, icon: FolderOpen },
  { id: "documents", label: "Documents", folder: "documents", icon: FileText },
  { id: "pictures", label: "Pictures", folder: "pictures", icon: Image },
  { id: "downloads", label: "Downloads", folder: "downloads", icon: Download },
  { id: BIN, label: "Recycle Bin", folder: BIN, icon: Trash2 },
];
const folderCards = [
  { id: "documents", name: "Documents", icon: FileText, tone: "document" },
  { id: "projects", name: "Projects", icon: Folder, tone: "folder" },
  { id: "pictures", name: "Pictures", icon: Image, tone: "picture" },
  { id: "downloads", name: "Downloads", icon: Download, tone: "download" },
];
const quickActions: Array<{ type: Operation; label: string; icon: typeof File }> = [
  { type: "create-file", label: "New File", icon: FilePlus2 },
  { type: "create-folder", label: "New Folder", icon: FolderPlus },
  { type: "copy", label: "Copy", icon: Copy },
  { type: "move", label: "Move", icon: Move },
  { type: "rename", label: "Rename", icon: Pencil },
  { type: "delete", label: "Delete", icon: Trash2 },
];
const dateLabel = formatDate;
function typeLabel(item: Entry): string {
  if (item.kind === "folder") return "Folder";
  if (item.kind === "image") return "Image";
  if (item.kind === "binary") return "Binary file";
  if (item.name.endsWith(".md")) return "Markdown";
  if (item.name.endsWith(".csv")) return "CSV file";
  return "Text file";
}
function ItemIcon({ item, className = "" }: { item: Entry; className?: string }) {
  const Icon = item.kind === "folder" ? Folder : item.kind === "image" ? Image : item.kind === "binary" ? File : FileText;
  return <Icon className={`${item.kind === "folder" ? "text-folder" : item.kind === "image" ? "text-picture" : "text-document"} ${className}`} strokeWidth={1.7} />;
}
function suggestedCopy(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)} copy${name.slice(dot)}` : `${name} copy`;
}

function FileManager() {
  const [entries, setEntries] = useState<Entry[]>(createWorkspace);
  const [current, setCurrent] = useState(ROOT);
  const [activeNav, setActiveNav] = useState(ROOT);
  const [selected, setSelected] = useState<string | null>("welcome");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [destination, setDestination] = useState(ROOT);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [sort, setSort] = useState<{ column: SortColumn; ascending: boolean }>({ column: "kind", ascending: true });
  const [showLog, setShowLog] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([
    { time: "09:00:01", message: "Workspace ready", concept: "sandbox initialized" },
    { time: "09:00:01", message: "Listed Workspace · 6 items", concept: "os.scandir() / readdir()" },
  ]);
  const searchRef = useRef<HTMLInputElement>(null);
  const item = entries.find(e => e.id === selected);
  const recycled = current === BIN || isWithin(entries, current, BIN);
  const path = getPath(entries, current);
  const folderName = current === ROOT ? "My Files" : entries.find(e => e.id === current)?.name ?? "My Files";
  const totalSize = entries.reduce((sum, e) => sum + entrySize(e), 0);
  const capacity = 1024 ** 3;
  const listing = query.trim() ? searchEntries(entries, current, query.trim()) : entries.filter(e => e.parent === current && e.id !== BIN);
  const visible = [...listing].sort((a, b) => {
    if (a.kind === "folder" && b.kind !== "folder") return -1;
    if (a.kind !== "folder" && b.kind === "folder") return 1;
    const av = sort.column === "size" ? entrySize(a) : sort.column === "permissions" ? String(a.readonly) : a[sort.column];
    const bv = sort.column === "size" ? entrySize(b) : sort.column === "permissions" ? String(b.readonly) : b[sort.column];
    return (typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv))) * (sort.ascending ? 1 : -1);
  });
  const folderOptions = entries.filter(e => e.kind === "folder" && !isWithin(entries, e.id, BIN) && (modal !== "copy" && modal !== "move" || !item || !isWithin(entries, e.id, item.id)));
  const addLog = (message: string, concept: string) => setLogs(old => [...old, { time: new Date().toLocaleTimeString("en-GB", { hour12: false }), message, concept }].slice(-100));
  const navigate = (folder: string, nav?: string, back = false) => {
    if (folder !== ROOT && !entries.some(e => e.id === folder && e.kind === "folder")) { setNotice("This folder no longer exists."); return; }
    if (!back && folder !== current) setHistory(old => [...old, current]);
    setCurrent(folder); setActiveNav(nav ?? folder); setQuery(""); setSelected(null); setMobileNav(false); setNotice(""); setContextMenu(null);
    addLog(`Listed ${folder === ROOT ? "Workspace" : entries.find(e => e.id === folder)?.name}`, "os.scandir() / readdir()");
  };
  const goBack = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory(old => old.slice(0, -1));
    navigate(previous === ROOT || entries.some(e => e.id === previous && e.kind === "folder") ? previous : ROOT, undefined, true);
  };
  const showModal = (type: Modal, target = item) => {
    setContextMenu(null); setError("");
    if (!["create-file", "create-folder", "help", "storage"].includes(type ?? "") && !target) { setNotice("Select a file or folder first."); return; }
    if (target) setSelected(target.id);
    setName(type === "copy" && target ? suggestedCopy(target.name) : type === "create-file" || type === "create-folder" ? "" : target?.name ?? "");
    setContent(type === "create-file" ? "" : target?.content ?? "");
    setDestination(current === BIN ? ROOT : current);
    setModal(type); setNotice("");
    if (type === "properties") addLog(`Inspected ${target?.name}`, "stat() · inode metadata");
  };
  const openItem = (target: Entry) => {
    if (target.kind === "folder") navigate(target.id);
    else { showModal("open", target); addLog(`Read ${target.name}`, "open() + read() · sequential access"); }
  };
  const runAction = (action: Action, close = true) => {
    try {
      const next = applyAction(entries, action);
      setEntries(next);
      const actionName = action.name ?? item?.name ?? "item";
      const labels: Record<Operation, string> = { "create-file": "Created file", "create-folder": "Created folder", save: "Saved", rename: "Renamed to", copy: "Copied", move: "Moved", delete: "Recycled", restore: "Restored", "permanent-delete": "Permanently deleted", permissions: "Changed permissions for" };
      addLog(`${labels[action.type]} ${actionName}`, concepts[action.type]);
      setNotice(`${labels[action.type]} ${actionName}`);
      if (action.type === "delete" || action.type === "restore" || action.type === "permanent-delete") setSelected(null);
      if (action.type === "create-file" || action.type === "create-folder") setSelected(next.find(e => e.parent === current && e.name === action.name?.trim())?.id ?? null);
      if (close) setModal(null);
      setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "The operation could not be completed."); }
  };
  const submit = () => {
    if (!modal) return;
    if (modal === "open") { if (item) runAction({ type: "save", id: item.id, content }, false); return; }
    if (["help", "properties", "storage"].includes(modal)) return;
    const type = modal as Operation;
    const action: Action = { type, name, parent: type === "create-file" || type === "create-folder" ? current : destination, content };
    if (item) action.id = item.id;
    runAction(action);
  };
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") { event.preventDefault(); if (!modal) searchRef.current?.focus(); }
      if (modal || editing) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") { event.preventDefault(); if (!recycled) showModal(event.shiftKey ? "create-folder" : "create-file"); }
      if (event.key === "F2" && item && !recycled) { event.preventDefault(); showModal("rename"); }
      if (event.key === "Delete" && item) { event.preventDefault(); showModal(recycled ? "permanent-delete" : "delete"); }
      if (event.key === "F5") { event.preventDefault(); addLog(`Refreshed ${folderName}`, "os.scandir()"); setNotice("Folder refreshed"); }
      if (event.key === "Escape") { setSelected(null); setContextMenu(null); }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const crumbs: Array<{ id: string; name: string }> = [];
  let crumbId = current;
  while (crumbId !== ROOT) {
    const folder = entries.find(e => e.id === crumbId);
    if (!folder) break;
    crumbs.unshift({ id: folder.id, name: folder.name }); crumbId = folder.parent;
  }
  const modalTitle = modal === "open" ? item?.name ?? "File viewer" : modal === "properties" ? "File properties" : modal === "help" ? "OS Concepts" : modal === "storage" ? "Workspace storage" : modal === "permanent-delete" ? "Permanently delete item?" : modal === "restore" ? "Restore item?" : modal === "delete" ? "Move to Recycle Bin?" : quickActions.find(a => a.type === modal)?.label ?? "File operation";
  const isConfirmation = ["delete", "permanent-delete", "restore"].includes(modal ?? "");
  const downloadFile = () => {
    if (!item) return;
    const blob = new Blob([item.kind === "text" ? content : item.content], { type: item.kind === "image" ? "image/svg+xml" : "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = item.name; link.click(); URL.revokeObjectURL(url);
    addLog(`Downloaded ${item.name}`, "browser file export");
  };

  return <div className="app-shell" onClick={() => contextMenu && setContextMenu(null)}>
    <header className="app-header">
      <div className="flex items-center gap-3.5">
        <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Toggle navigation" onClick={() => setMobileNav(!mobileNav)}><Menu /></Button>
        <div className="brand-icon"><FolderOpen strokeWidth={1.6} /></div>
        <div><h1>OS File Manager</h1><p>Your files, organized in one place</p></div>
      </div>
      <div className="header-actions"><Button variant="ghost" size="icon" className="header-help" title="OS Concepts" aria-label="OS Concepts" onClick={() => showModal("help")}><CircleHelp /></Button><div className="workspace-badge" title="Simulated workspace · changes last for this browser session"><span />Workspace</div></div>
    </header>
    <div className="app-body">
      <aside className="sidebar" data-open={mobileNav}>
        <div className="section-eyebrow px-3">Navigation</div>
        <nav aria-label="Navigation">{navItems.map(nav => <Button key={nav.id} variant="navigation" data-active={activeNav === nav.id} aria-current={activeNav === nav.id ? "page" : undefined} onClick={() => navigate(nav.folder, nav.id)} disabled={nav.folder !== ROOT && (!entries.some(e => e.id === nav.folder) || nav.folder !== BIN && isWithin(entries, nav.folder, BIN))}><nav.icon strokeWidth={1.7} />{nav.label}{nav.id === BIN && entries.some(e => e.parent === BIN) && <span className="nav-count">{entries.filter(e => e.parent === BIN).length}</span>}</Button>)}</nav>
        <div className="sidebar-bottom">
          <div className="storage-block">
            <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-medium"><HardDrive className="size-4 text-muted-foreground" />Demo storage</span><Button variant="ghost" size="icon" className="size-6" aria-label="Storage details" title="Storage details" onClick={() => { showModal("storage"); addLog("Inspected storage", "statvfs() / GetDiskFreeSpaceEx (simulated)"); }}><Info className="size-3.5" /></Button></div>
            <div className="storage-track"><progress value={totalSize} max={capacity} aria-label="Simulated workspace storage utilization" /></div>
            <div className="flex justify-between text-[10px] text-muted-foreground"><span>{formatSize(totalSize)} used</span><span>1 GB</span></div>
          </div>
          <div className="sandbox-status"><ShieldCheck className="size-4" /><span>Protected workspace</span><LockKeyhole className="ml-auto size-3" /></div>
          <Button variant="ghost" className="mt-3 w-full justify-start text-xs text-muted-foreground" onClick={() => showModal("help")}><CircleHelp />OS Concepts</Button>
        </div>
      </aside>
      <main className="main-content">
        <div className="page-heading"><div><h2>{query ? "Search results" : folderName}</h2><p>{recycled ? "Your deleted items, ready to restore." : current === ROOT ? "A little order. A lot of possibilities." : `${path} · ${entries.filter(e => e.parent === current).length} items`}</p></div><Button onClick={() => showModal(recycled ? "help" : "create-file")} size="sm">{recycled ? <CircleHelp /> : <FilePlus2 />}{recycled ? "Help" : "New File"}</Button></div>
        <div className="search-row"><div className="search-input"><Search /><Input ref={searchRef} aria-label="Search files" placeholder="Search files..." value={query} onChange={e => { setQuery(e.target.value); setSelected(null); }} /><span>⌘ F</span></div><Button variant="outline" size="icon" className="size-[43px] bg-card shadow-none" title="Refresh" aria-label="Refresh" onClick={() => { addLog(`Refreshed ${folderName}`, "os.scandir()"); setNotice("Folder refreshed"); }}><RefreshCw className="size-4" /></Button></div>
        {current === ROOT && !query && <div className="folder-grid">{folderCards.map(card => {
          const exists = entries.some(e => e.id === card.id) && !isWithin(entries, card.id, BIN);
          const children = entries.filter(e => e.parent === card.id);
          return <Button key={card.id} variant="ghost" className={`folder-card tone-${card.tone}`} disabled={!exists} onClick={() => navigate(card.id)}><div><card.icon strokeWidth={1.6} /><strong>{card.name}</strong><p>{children.length} {children.length === 1 ? "item" : "items"}</p></div><ArrowUp className="rotate-45" /></Button>;
        })}</div>}
        <div className="operations-heading"><h3 className="heading-small">{recycled ? "Recycle Bin Operations" : "Quick Operations"}</h3><span className="text-[10px] text-muted-foreground">{item ? "1 item selected" : ""}</span></div>
        <div className="operations-grid">
          {recycled ? <><Button variant="operation" className="operation-button" disabled={!item || item.parent !== BIN} onClick={() => showModal("restore")}><RotateCcw />Restore</Button><Button variant="operation" className="operation-button delete-operation" disabled={!item || item.parent !== BIN} onClick={() => showModal("permanent-delete")}><Trash2 />Delete forever</Button><Button variant="operation" className="operation-button" disabled={!item} onClick={() => showModal("properties")}><Info />Properties</Button></> : quickActions.map(action => <Button key={action.type} variant="operation" className={`operation-button ${action.type === "delete" ? "delete-operation" : ""}`} disabled={!item && !action.type.startsWith("create")} onClick={() => showModal(action.type)}><action.icon strokeWidth={1.6} />{action.label}</Button>)}
        </div>
        <section className="file-section" aria-label="Files">
          <div className="file-toolbar"><div className="flex min-w-0 items-center gap-1"><Button variant="ghost" size="icon" className="size-7" disabled={!history.length} title="Back" aria-label="Back" onClick={goBack}><ArrowLeft /></Button><Button variant="ghost" size="icon" className="size-7" disabled={current === ROOT} title="Up one folder" aria-label="Up one folder" onClick={() => navigate(entries.find(e => e.id === current)?.parent ?? ROOT)}><ArrowUp /></Button><div className="breadcrumbs"><Button variant="ghost" onClick={() => navigate(ROOT)}><FolderOpen />Workspace</Button>{crumbs.map(c => <span className="flex items-center" key={c.id}><ChevronRight /><Button variant="ghost" onClick={() => navigate(c.id)}>{c.name}</Button></span>)}</div></div><div className="flex items-center gap-2"><span className="text-[10px] text-muted-foreground">{visible.length} items</span><List className="size-4 text-primary" /><Button variant="ghost" size="icon" className="size-7" aria-label="File actions" title="File actions" disabled={!item} onClick={() => showModal("properties")}><MoreHorizontal /></Button></div></div>
          <div className="file-view">
            <div className="min-w-0"><div className="file-table-wrap"><table className="file-table"><thead><tr>{([ ["name", "Name"], ["kind", "Type"], ["size", "Size"], ["modified", "Modified"], ["permissions", "Permissions"] ] as Array<[SortColumn, string]>).map(([key, label]) => <th key={key} scope="col" aria-sort={sort.column === key ? sort.ascending ? "ascending" : "descending" : "none"}><Button variant="ghost" onClick={() => setSort({ column: key, ascending: sort.column === key ? !sort.ascending : true })}>{label}{sort.column === key && (sort.ascending ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />)}</Button></th>)}</tr></thead><tbody>{visible.map(file => <tr key={file.id} data-selected={file.id === selected} tabIndex={0} aria-selected={file.id === selected} aria-label={file.name} onClick={() => setSelected(file.id)} onDoubleClick={() => openItem(file)} onKeyDown={e => { if (e.key === "Enter") openItem(file); if (e.key === " ") { e.preventDefault(); setSelected(file.id); } }} onContextMenu={e => { e.preventDefault(); setSelected(file.id); setContextMenu({ x: Math.min(e.clientX, window.innerWidth - 180), y: Math.min(e.clientY, window.innerHeight - 270) }); }}><td><div className="file-name"><ItemIcon item={file} /><div>{file.name}{query && <div className="mt-1 flex items-center gap-1 text-[9px] font-normal text-muted-foreground"><span>{getPath(entries, file.parent)}</span><Button variant="ghost" size="icon" className="size-5" title="Open containing folder" aria-label={`Open containing folder for ${file.name}`} onClick={e => { e.stopPropagation(); navigate(file.parent); }}><ArrowRight className="size-3" /></Button></div>}</div></div></td><td className="file-type">{typeLabel(file)}</td><td className="file-size">{file.kind === "folder" ? "—" : formatSize(entrySize(file))}</td><td className="file-date">{dateLabel(file.modified)}</td><td><span className="file-permission">{file.kind === "folder" ? file.readonly ? "dr-xr-xr-x" : "drwxr-xr-x" : file.readonly ? "-r--r--r--" : "-rw-r--r--"}</span></td></tr>)}</tbody></table>{!visible.length && <div className="empty-folder">{query ? <Search className="size-8" /> : recycled ? <Trash2 className="size-8" /> : <FolderOpen className="size-8" />}<span>{query ? `No files matching “${query}”` : recycled ? "Your Recycle Bin is empty" : "This folder is empty"}</span>{!query && !recycled && <Button variant="link" onClick={() => showModal("create-file")}>New File</Button>}</div>}</div><div className="table-bottom"><span>{visible.filter(e => e.kind === "folder").length} folders · {visible.filter(e => e.kind !== "folder").length} files</span><span>{item ? "1 selected" : "No selection"}</span></div></div>
            <aside className="item-details" aria-label="Item details"><div className="flex items-center justify-between"><span className="section-eyebrow">Details</span>{item && <Button variant="ghost" size="icon" className="size-5" title="Clear selection" aria-label="Clear selection" onClick={() => setSelected(null)}><X className="size-3" /></Button>}</div>{item ? <>
              {item.kind === "image" ? <img className="detail-image" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.content)}`} alt={item.name} /> : <div className={`detail-preview tone-${item.kind === "folder" ? "folder" : "document"}`}><ItemIcon item={item} /></div>}
              <div className="detail-name">{item.name}</div><div className="detail-type">{typeLabel(item)}</div>
              <dl className="detail-meta"><div><dt>Size</dt><dd>{item.kind === "folder" ? `${entries.filter(e => e.parent === item.id).length} items` : formatSize(entrySize(item))}</dd></div><div><dt>Modified</dt><dd>{dateLabel(item.modified)}</dd></div><div><dt>Permissions</dt><dd className="font-mono">{item.kind === "folder" ? item.readonly ? "555" : "755" : item.readonly ? "444" : "644"}</dd></div><div><dt>Access</dt><dd className="flex items-center gap-1 text-success">{item.readonly ? <LockKeyhole className="size-3" /> : <Check className="size-3" />}{item.readonly ? "Read only" : "Read & write"}</dd></div></dl>
              <Button variant="outline" size="sm" className="w-full text-[11px] shadow-none" onClick={() => openItem(item)}><FolderOpen />{item.kind === "folder" ? "Open folder" : "Open file"}</Button><Button variant="ghost" size="sm" className="mt-1 w-full text-[10px] text-muted-foreground" onClick={() => showModal("properties")}><Info className="size-3" />View properties</Button>
            </> : <div className="detail-empty"><File className="size-8 opacity-40" /><span>No item selected</span></div>}</aside>
          </div>
        </section>
        <section className="activity-section"><Button variant="ghost" className="activity-toggle" onClick={() => setShowLog(!showLog)} aria-expanded={showLog}><span><Terminal className="size-4 text-primary" />OS Activity Log<span className="rounded bg-secondary px-1.5 py-0.5 text-[9px] text-muted-foreground">{logs.length}</span></span><span><span className="log-dot">●</span>Workspace session{showLog ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}</span></Button>{showLog && <div className="log-lines" role="log" aria-label="OS Activity Log">{[...logs].reverse().map((log, index) => <div className="log-line" key={`${index}-${log.time}`}><span className="log-time">{log.time}</span><span className="log-dot">›</span><span className="log-message">{log.message}</span><span className="log-concept">{log.concept}</span></div>)}</div>}</section>
      </main>
    </div>
    <footer className="app-footer"><span><Code2 className="size-3" />OS File Management System <span>·</span> Educational Web Simulator</span><span><ShieldCheck className="size-3 text-success" />Session-only workspace<span>·</span>{path}<span>·</span>{visible.length} items</span></footer>
    {notice && <div className="fixed bottom-12 left-1/2 z-40 flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-md border border-border bg-card px-4 py-3 text-xs shadow-md" role="status"><Check className="size-4 shrink-0 text-success" />{notice}</div>}
    {contextMenu && <div className="context-menu" style={{ left: contextMenu.x, top: contextMenu.y }} onClick={e => e.stopPropagation()} role="menu" aria-label="File context menu">
      <Button variant="ghost" role="menuitem" onClick={() => item && openItem(item)}><FolderOpen />Open</Button>
      {(recycled ? [{ type: "restore" as Modal, label: "Restore", icon: RotateCcw }, { type: "permanent-delete" as Modal, label: "Delete forever", icon: Trash2 }] : quickActions.filter(a => !a.type.startsWith("create"))).map(a => <Button key={a.type} variant="ghost" role="menuitem" onClick={() => showModal(a.type)}><a.icon />{a.label}</Button>)}
      <Button variant="ghost" role="menuitem" onClick={() => showModal("properties")}><Info />Properties</Button>
    </div>}
    <Dialog open={modal !== null} onOpenChange={open => { if (!open) { setModal(null); setError(""); } }}><DialogContent className={modal === "open" ? "editor-dialog" : "max-w-[calc(100%-32px)] sm:max-w-lg"}>
      <DialogHeader><DialogTitle className="flex items-center gap-2">{modal === "open" && item ? <ItemIcon item={item} /> : modal === "help" ? <CircleHelp className="size-5 text-primary" /> : modal === "delete" || modal === "permanent-delete" ? <Trash2 className="size-5 text-destructive" /> : <FolderOpen className="size-5 text-primary" />}{modalTitle}</DialogTitle><DialogDescription>{modal === "open" ? `${item ? typeLabel(item) : "File"} · ${item?.readonly || recycled ? "Read only" : "Read & write"}` : modal === "delete" ? `“${item?.name}” will be moved to the Recycle Bin. You can restore it later.` : modal === "permanent-delete" ? `“${item?.name}” and any contents will be permanently removed. This cannot be undone.` : modal === "restore" ? `Restore “${item?.name}” to its original folder, or Workspace if that folder is unavailable.` : modal === "help" ? "The operating-system concepts behind your workspace." : modal === "storage" ? "Simulated capacity, not your computer’s disk usage." : modal === "properties" ? "Simulated file metadata and access permissions." : `${path}${modal === "copy" || modal === "move" ? " · Choose a destination" : ""}`}</DialogDescription></DialogHeader>
      {error && <div className="error-message" role="alert">{error}</div>}
      {(modal === "create-file" || modal === "create-folder" || modal === "rename" || modal === "copy" || modal === "move") && <div className="dialog-fields"><label>{modal === "create-folder" ? "Folder name" : modal === "create-file" ? "File name" : "Name"}<Input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={modal === "create-folder" ? "Untitled folder" : "notes.txt"} onKeyDown={e => { if (e.key === "Enter") submit(); }} /></label>{modal === "create-file" && <label>Initial content <span className="font-normal text-muted-foreground">(optional)</span><Textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Start writing..." rows={5} /></label>}{(modal === "copy" || modal === "move") && <label>Destination<select className="destination-select" value={destination} onChange={e => setDestination(e.target.value)}><option value={ROOT}>Workspace</option>{folderOptions.map(folder => <option key={folder.id} value={folder.id}>{getPath(entries, folder.id)}</option>)}</select></label>}</div>}
      {modal === "open" && item && (item.kind === "text" ? <Textarea className="editor-content" aria-label="File content" value={content} onChange={e => setContent(e.target.value)} readOnly={item.readonly || recycled} /> : item.kind === "image" ? <img className="w-full rounded-md" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.content)}`} alt={item.name} /> : <div className="empty-folder"><File className="size-10" />This binary file cannot be displayed as text.</div>)}
      {modal === "properties" && item && <><dl className="properties-grid"><dt>Name</dt><dd>{item.name}</dd><dt>Type</dt><dd>{typeLabel(item)}</dd><dt>Location</dt><dd>{getPath(entries, item.parent)}</dd><dt>Extension</dt><dd>{item.kind === "folder" || !item.name.includes(".") ? "—" : `.${item.name.split(".").at(-1)}`}</dd><dt>Size</dt><dd>{formatSize(item.kind === "folder" ? entries.filter(e => isWithin(entries, e.id, item.id)).reduce((sum, e) => sum + entrySize(e), 0) : entrySize(item))}</dd><dt>Created</dt><dd>{dateLabel(item.created)}</dd><dt>Modified</dt><dd>{dateLabel(item.modified)}</dd><dt>Permissions</dt><dd className="font-mono">{item.kind === "folder" ? item.readonly ? "dr-xr-xr-x (555)" : "drwxr-xr-x (755)" : item.readonly ? "-r--r--r-- (444)" : "-rw-r--r-- (644)"}</dd><dt>Access flags</dt><dd>Read: yes · Write: {item.readonly ? "no" : "yes"} · Execute: {item.kind === "folder" ? "yes" : "no"}</dd></dl><Button variant="outline" className="mt-2" onClick={() => runAction({ type: "permissions", id: item.id }, false)}><LockKeyhole />{item.readonly ? "Allow writing" : "Make read-only"}</Button></>}
      {modal === "storage" && <><dl className="properties-grid"><dt>Demo capacity</dt><dd>1.0 GB</dd><dt>Used</dt><dd>{formatSize(totalSize)}</dd><dt>Free</dt><dd>{formatSize(capacity - totalSize)}</dd><dt>Utilization</dt><dd>{(totalSize / capacity * 100).toFixed(4)}%</dd><dt>Workspace size</dt><dd>{formatSize(totalSize)}</dd><dt>Files</dt><dd>{entries.filter(e => e.kind !== "folder").length}</dd><dt>Folders</dt><dd>{entries.filter(e => e.kind === "folder").length}</dd></dl><div className="storage-track"><progress value={totalSize} max={capacity} aria-label="Demo storage utilization" /></div></>}
      {modal === "help" && <div className="concept-help">
        {[
          ["File-system management", "An OS organizes files and coordinates create, read, write, copy, move, and delete operations. Python delegates these operations to the host OS."],
          ["Directory structure", "Directories form a tree. A path locates an item within that tree; parent and child relationships support navigation."],
          ["Sequential & direct access", "Sequential access reads bytes in order. Direct access uses seek() to read or write at a particular offset. The text editor models sequential access."],
          ["Metadata & permissions", "stat() reports size, timestamps and permission bits. chmod() changes access bits. On Windows, only the read-only flag is generally meaningful through chmod()."],
          ["Storage management", "Native applications can query disk capacity with statvfs() or GetDiskFreeSpaceEx. This browser edition displays a simulated 1 GB capacity."],
          ["Safety & access restrictions", "The workspace rejects invalid names, path traversal and duplicate destinations. Read-only items block editing. Deletion is reversible until an item is permanently removed."],
          ["About this edition", "This is the browser adaptation of the University of Lahore OS course project. Files and timestamps are simulated in memory and reset when the page reloads. The activity log illustrates system calls; it does not execute them on your computer. It does not implement a kernel, bootloader, or custom filesystem."],
        ].map(([title, description]) => <div key={title}><strong>{title}</strong><p>{description}</p></div>)}
      </div>}
      <DialogFooter>{modal === "open" && item ? <><Button variant="ghost" onClick={downloadFile}><Download />Download</Button><Button variant="outline" onClick={() => setModal(null)}>Close</Button>{item.kind === "text" && <Button disabled={item.readonly || recycled} onClick={submit}><Save />Save changes</Button>}</> : modal === "help" || modal === "properties" || modal === "storage" ? <Button onClick={() => setModal(null)}>Done</Button> : <><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button variant={modal === "delete" || modal === "permanent-delete" ? "destructive" : "default"} onClick={submit}>{modal === "create-file" || modal === "create-folder" ? "Create" : isConfirmation ? modal === "restore" ? "Restore" : modal === "delete" ? "Move to Recycle Bin" : "Delete forever" : modal === "copy" ? "Copy" : modal === "move" ? "Move" : "Rename"}</Button></>}</DialogFooter>
    </DialogContent></Dialog>
  </div>;
}
