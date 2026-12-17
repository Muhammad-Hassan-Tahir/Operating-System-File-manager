export type Entry = {
  id: string;
  name: string;
  parent: string;
  kind: "folder" | "text" | "image" | "binary";
  content: string;
  modified: string;
  created: string;
  readonly: boolean;
  originalParent?: string;
};
export type Operation = "create-file" | "create-folder" | "save" | "rename" | "copy" | "move" | "delete" | "restore" | "permanent-delete" | "permissions";
export type Action = { type: Operation; id?: string; name?: string; parent?: string; content?: string };
export const ROOT = "workspace";
export const BIN = "recycle-bin";
export const concepts: Record<Operation, string> = {
  "create-file": "open(O_CREAT | O_WRONLY)", "create-folder": "mkdir()",
  save: "write() + close()", rename: "rename()", copy: "read() + write() / copytree()",
  move: "rename() / shutil.move()", delete: "rename() → Recycle Bin",
  restore: "rename() → original directory", "permanent-delete": "unlink() / rmdir()",
  permissions: "chmod() / access control bits",
};
export function validateName(name: string): string {
  const clean = name.trim();
  if (!clean || /[<>:"/\\|?*\u0000-\u001f]/.test(clean) || /[. ]$/.test(clean) || clean === "." || clean === ".." || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(clean)) {
    throw new Error("Choose a valid name without slashes, reserved names, or special characters.");
  }
  return clean;
}
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < 2) { value /= 1024; unit++; }
  return `${value.toFixed(1)} ${units[unit] ?? "GB"}`;
}
export function entrySize(entry: Entry): number {
  return entry.kind === "folder" ? 0 : new TextEncoder().encode(entry.content).length;
}
export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
export function getPath(entries: Entry[], id: string): string {
  if (id === ROOT) return "Workspace";
  const chain: string[] = [];
  const visited = new Set<string>();
  let current = id;
  while (current !== ROOT) {
    if (visited.has(current)) throw new Error("Invalid folder path.");
    visited.add(current);
    const item = entries.find(e => e.id === current);
    if (!item) throw new Error("This folder no longer exists.");
    chain.unshift(item.name);
    current = item.parent;
  }
  return ["Workspace", ...chain].join(" / ");
}
export function isWithin(entries: Entry[], id: string, ancestor: string): boolean {
  let current = id;
  const visited = new Set<string>();
  while (current !== ROOT) {
    if (current === ancestor) return true;
    if (visited.has(current)) return false;
    visited.add(current);
    const item = entries.find(e => e.id === current);
    if (!item) return false;
    current = item.parent;
  }
  return ancestor === ROOT;
}
export function searchEntries(entries: Entry[], folder: string, query: string): Entry[] {
  return entries.filter(e => e.name.toLowerCase().includes(query.toLowerCase()) && isWithin(entries, e.parent, folder) && (folder === BIN || !isWithin(entries, e.id, BIN)));
}
export function applyAction(entries: Entry[], action: Action): Entry[] {
  const result = entries.map(e => ({ ...e }));
  const now = new Date().toISOString();
  const item = result.find(e => e.id === action.id);
  const destination = action.parent ?? ROOT;
  const validateDestination = () => {
    if (destination !== ROOT && !result.some(e => e.id === destination && e.kind === "folder")) throw new Error("The destination folder does not exist.");
    if (destination === BIN || isWithin(result, destination, BIN)) throw new Error("Use Delete to move items to the Recycle Bin.");
    if (result.find(e => e.id === destination)?.readonly) throw new Error("The destination is read-only.");
  };
  const unique = (name: string, parent: string, exclude?: string) => {
    if (result.some(e => e.parent === parent && e.name.toLowerCase() === name.toLowerCase() && e.id !== exclude)) throw new Error("An item with this name already exists. Choose another name.");
  };
  if (action.type === "create-file" || action.type === "create-folder") {
    validateDestination();
    const name = validateName(action.name ?? "");
    unique(name, destination);
    result.push({ id: crypto.randomUUID(), name, parent: destination, kind: action.type === "create-folder" ? "folder" : "text", content: action.content ?? "", modified: now, created: now, readonly: false });
    return result;
  }
  if (!item) throw new Error("Select an existing file or folder first.");
  if (item.id === BIN) throw new Error("The Recycle Bin is a protected system folder.");
  if (item.readonly && action.type !== "permissions" && action.type !== "copy") throw new Error("This item is read-only. Change its permissions in Properties first.");
  if (isWithin(result, item.id, BIN) && !["restore", "permanent-delete", "permissions"].includes(action.type)) throw new Error("Restore this item before editing it.");
  if (action.type === "save") {
    if (item.kind !== "text") throw new Error("Only text files can be edited.");
    item.content = action.content ?? "";
  } else if (action.type === "rename") {
    const name = validateName(action.name ?? ""); unique(name, item.parent, item.id); item.name = name;
  } else if (action.type === "permissions") {
    item.readonly = !item.readonly;
  } else if (action.type === "delete") {
    item.originalParent = item.parent; item.parent = BIN;
  } else if (action.type === "restore") {
    if (item.parent !== BIN) throw new Error("Select a top-level Recycle Bin item to restore.");
    const parent = item.originalParent ?? ROOT;
    const target = parent === ROOT || result.some(e => e.id === parent && e.kind === "folder" && !isWithin(result, e.id, BIN)) ? parent : ROOT;
    unique(item.name, target, item.id); item.parent = target; delete item.originalParent;
  } else if (action.type === "permanent-delete") {
    if (item.parent !== BIN) throw new Error("Permanent deletion is available only in the Recycle Bin.");
    return result.filter(e => !isWithin(result, e.id, item.id));
  } else if (action.type === "copy" || action.type === "move") {
    validateDestination();
    if (isWithin(result, destination, item.id)) throw new Error("A folder cannot be placed inside itself.");
    const name = validateName(action.name ?? item.name); unique(name, destination, action.type === "move" ? item.id : undefined);
    if (action.type === "move") { item.parent = destination; item.name = name; }
    else {
      const subtree = entries.filter(e => isWithin(entries, e.id, item.id));
      const ids = new Map(subtree.map(e => [e.id, crypto.randomUUID()]));
      for (const child of subtree) {
        const id = ids.get(child.id); if (!id) continue;
        const copy: Entry = { ...child, id, parent: child.id === item.id ? destination : ids.get(child.parent) ?? destination, name: child.id === item.id ? name : child.name, created: now, modified: now };
        delete copy.originalParent; result.push(copy);
      }
    }
  }
  item.modified = now;
  return result;
}
export function createWorkspace(): Entry[] {
  const stamp = "2026-12-07T01:30:00Z";
  const rows: Array<[string, string, string, Entry["kind"], string]> = [
    ["documents", "Documents", ROOT, "folder", ""], ["pictures", "Pictures", ROOT, "folder", ""],
    ["downloads", "Downloads", ROOT, "folder", ""], ["projects", "Projects", ROOT, "folder", ""],
    [BIN, "Recycle Bin", ROOT, "folder", ""],
    ["welcome", "Welcome.txt", ROOT, "text", "Welcome to OS File Manager!\n\nThis educational workspace demonstrates file and directory operations.\n\nExplore Documents, create a file, and inspect the OS Activity Log.\n\nThis browser version uses a session-only simulated filesystem. No files on your computer are modified."],
    ["readme", "README.md", ROOT, "text", "# OS File Manager\n\nOperating Systems course project\nDepartment of Software Engineering\nThe University of Lahore\n\n## Workspace\nDocuments · Pictures · Downloads · Projects\n\nFile operations demonstrate underlying OS concepts. This web adaptation simulates those operations; it does not execute native system calls."],
    ["notes", "Lecture notes.txt", "documents", "text", "OPERATING SYSTEMS — FILE MANAGEMENT\n\n1. Directory structures organize files hierarchically.\n2. Sequential access reads a file from beginning to end.\n3. Direct access reads at a specified offset.\n4. Metadata includes size, permissions, and timestamps.\n5. Access restrictions prevent unauthorized changes.\n"],
    ["proposal", "Project proposal.md", "documents", "text", "# Graphical File Management System\n\n## Objectives\nCreate, read, write, rename, copy, move and delete files.\nManage folders, metadata, permissions and storage.\nProvide a safe workspace with a Recycle Bin."],
    ["checklist", "Demo checklist.txt", "documents", "text", "Create a file\nWrite and save content\nRename and copy it\nMove it to Documents\nInspect permissions\nDelete and restore it\nReview the activity log"],
    ["landscape", "Mountain landscape.svg", "pictures", "image", "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 400'><rect fill='#dfede9' width='640' height='400'/><circle fill='#efc26a' cx='470' cy='95' r='39'/><path fill='#8babac' d='M0 310L160 110 320 310 470 165 640 330V400H0Z'/><path fill='#416e6b' d='M0 350L235 175 440 355 540 260 640 350V400H0Z'/><path fill='#f4f6f3' d='M160 110L110 173 163 152 210 173Z'/><path fill='#294f4c' d='M0 375Q200 310 380 363T640 340V400H0Z'/></svg>"],
    ["os-project", "OS Course", "projects", "folder", ""],
    ["assignment", "Assignment.txt", "os-project", "text", "Final project: File Management System\nInstructor: Ma’am Hina Idrees\n\nDemonstrate safe file operations and their corresponding OS concepts."],
    ["sample", "Sample data.csv", "downloads", "text", "name,type,permission\nnotes.txt,text,644\nProjects,folder,755\n"],
  ];
  return rows.map(([id, name, parent, kind, content]) => ({ id, name, parent, kind, content, modified: stamp, created: stamp, readonly: false }));
}