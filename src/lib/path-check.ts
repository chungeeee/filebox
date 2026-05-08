import path from "path";

const DRIVE_ROOT = process.env.DRIVE_ROOT || "/data/drive";

/** Resolve a user-supplied path under DRIVE_ROOT. Returns null if it tries to escape. */
export function resolveDrivePath(userPath: string): string | null {
  // Strip leading slashes so path.resolve does not treat the input as absolute
  const stripped = userPath.replace(/^\/+/, "");
  const normalized = path.normalize(stripped || ".").replace(/^(\.\.(\/|\\|$))+/, "");
  const resolved = path.resolve(DRIVE_ROOT, normalized);
  const root = path.resolve(DRIVE_ROOT);

  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  return resolved;
}

export const TRASH_DIR_NAME = ".drive-trash";

export function getDriveRoot(): string {
  return path.resolve(DRIVE_ROOT);
}

export function getTrashDir(): string {
  return path.join(path.resolve(DRIVE_ROOT), TRASH_DIR_NAME);
}

export function isTrashPath(name: string): boolean {
  return name === TRASH_DIR_NAME;
}

/** Convert an absolute path back to a user-facing relative path. */
export function toRelativePath(absolutePath: string): string {
  const root = path.resolve(DRIVE_ROOT);
  const rel = path.relative(root, absolutePath).replace(/\\/g, "/");
  return rel ? "/" + rel : "/";
}
