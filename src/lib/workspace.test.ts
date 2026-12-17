import { describe, expect, it } from "vitest";
import { applyAction, createWorkspace, entrySize, formatDate, formatSize, ROOT, searchEntries, validateName } from "./workspace";

describe("workspace rules", () => {
  it("creates and saves readable text", () => {
    let entries = applyAction(createWorkspace(), { type: "create-file", name: "test.txt", parent: ROOT, content: "hello" });
    const file = entries.find(e => e.name === "test.txt");
    expect(file?.content).toBe("hello");
    entries = applyAction(entries, { type: "save", id: file?.id ?? "missing", content: "updated" });
    expect(entries.find(e => e.id === file?.id)?.content).toBe("updated");
  });
  it.each(["../../etc/passwd", "..", "CON.txt", "", "a\\b", "nul", "trailing."])("blocks unsafe name %s", name => {
    expect(() => validateName(name)).toThrow();
  });
  it("blocks missing destinations", () => {
    expect(() => applyAction(createWorkspace(), { type: "move", id: "welcome", parent: "../../etc" })).toThrow("destination");
  });
  it("prevents overwriting existing names", () => {
    expect(() => applyAction(createWorkspace(), { type: "create-file", name: "welcome.TXT" })).toThrow("already exists");
  });
  it("copies a folder recursively with independent children", () => {
    const entries = applyAction(createWorkspace(), { type: "copy", id: "documents", parent: "projects" });
    const copy = entries.find(e => e.name === "Documents" && e.parent === "projects");
    expect(entries.filter(e => e.parent === copy?.id)).toHaveLength(3);
    expect(entries.filter(e => e.parent === "documents")).toHaveLength(3);
  });
  it("renames and moves files", () => {
    let entries = applyAction(createWorkspace(), { type: "rename", id: "welcome", name: "Hello.txt" });
    entries = applyAction(entries, { type: "move", id: "welcome", parent: "documents" });
    expect(entries.find(e => e.id === "welcome")).toMatchObject({ name: "Hello.txt", parent: "documents" });
  });
  it("prevents moving folders into their descendants", () => {
    expect(() => applyAction(createWorkspace(), { type: "move", id: "projects", parent: "os-project" })).toThrow("inside itself");
  });
  it("deletes to recycle bin and restores the original directory", () => {
    let entries = applyAction(createWorkspace(), { type: "delete", id: "notes" });
    expect(entries.find(e => e.id === "notes")?.parent).toBe("recycle-bin");
    entries = applyAction(entries, { type: "restore", id: "notes" });
    expect(entries.find(e => e.id === "notes")?.parent).toBe("documents");
  });
  it("permanently deletes a recycled folder and its children", () => {
    let entries = applyAction(createWorkspace(), { type: "delete", id: "documents" });
    entries = applyAction(entries, { type: "permanent-delete", id: "documents" });
    expect(entries.some(e => e.id === "documents" || e.id === "notes")).toBe(false);
  });
  it("blocks writes to read-only files", () => {
    const entries = applyAction(createWorkspace(), { type: "permissions", id: "welcome" });
    expect(() => applyAction(entries, { type: "save", id: "welcome", content: "x" })).toThrow("read-only");
  });
  it("searches recursively with partial case-insensitive matching", () => {
    expect(searchEntries(createWorkspace(), ROOT, "ASSIGN").map(e => e.id)).toEqual(["assignment"]);
    expect(searchEntries(createWorkspace(), "documents", "ASSIGN")).toHaveLength(0);
  });
  it("formats byte counts and measures UTF-8 content", () => {
    expect(formatSize(1024)).toBe("1.0 KB");
    expect(formatSize(1024 ** 3)).toBe("1.0 GB");
    const entry = createWorkspace().find(e => e.id === "welcome");
    if (!entry) throw new Error("Missing fixture");
    expect(entrySize({ ...entry, content: "é" })).toBe(2);
  });
  it("formats modification dates consistently in UTC", () => {
    expect(formatDate("2026-12-07T00:00:00Z")).toBe("07 Dec 2026");
  });
  it("creates and recycles folders while preserving their children", () => {
    let entries = applyAction(createWorkspace(), { type: "create-folder", name: "Course", parent: ROOT });
    const folder = entries.find(e => e.name === "Course");
    if (!folder) throw new Error("Missing new folder");
    entries = applyAction(entries, { type: "create-file", name: "demo.txt", parent: folder.id, content: "demo" });
    entries = applyAction(entries, { type: "delete", id: folder.id });
    expect(searchEntries(entries, ROOT, "demo.txt")).toHaveLength(0);
    entries = applyAction(entries, { type: "restore", id: folder.id });
    expect(searchEntries(entries, ROOT, "demo.txt")).toHaveLength(1);
  });
});