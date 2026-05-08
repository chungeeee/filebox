# Filebox

A self-hosted, Google-Drive-style personal file manager. Browse, upload, download, preview, edit, and share your files from any browser. Built with Next.js 15 and PostgreSQL on top of a regular filesystem directory you control.

## Features

- **File CRUD** — copy, move, rename, delete (with trash), create folders
- **Upload** — up to 2GB per file, drag-and-drop, folder uploads, progress + retry
- **Download** — single file or many files as a streamed ZIP
- **ZIP** — compress selected items into an archive, extract a `.zip` in place
- **Preview** — images, video, audio, PDF, text, markdown (rendered)
- **Text editor** — Ctrl+S save, line numbers, tab indentation, legacy encoding (EUC-KR) auto-detection for non-UTF-8 files
- **Trash** — soft delete, restore, empty, 30-day auto-cleanup
- **Share links** — public, single-file, default 24-hour expiry
- **Starred (favorites)** and **Recent** files (stored in `localStorage`)
- **Keyboard shortcuts**, drag-and-drop, mobile-responsive layout, PWA manifest

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- PostgreSQL 14+ for accounts (everything else lives on the filesystem)
- NextAuth.js (Credentials provider, JWT sessions, bcrypt)
- Sharp for image thumbnails, Archiver for ZIP, FFmpeg + libheif-tools for video/HEIC previews
- Tailwind CSS 4

## Requirements

- Node.js **20+**
- PostgreSQL **14+**
- Optional, recommended for full preview support: `ffmpeg` and `libheif-tools` (`heif-convert`)

For HEIC previews and video thumbnails:

```bash
# Debian/Ubuntu
sudo apt install ffmpeg libheif-examples
# Alpine
apk add ffmpeg libheif-tools
# macOS (Homebrew)
brew install ffmpeg libheif
```

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create the database and load the schema
createdb drive
psql -d drive -f db/schema.sql

# 3. Configure environment
cp .env.example .env
$EDITOR .env   # set DATABASE_URL, NEXTAUTH_SECRET, DRIVE_ROOT

# 4. Run
npm run dev                       # development on :8080 (hot reload)
# or
npm run build && npm start        # production on :8080
```

Open <http://localhost:8080>, click **Sign up** to create the first account, then approve it in the database:

```sql
UPDATE users SET is_approved = 'Y' WHERE nickname = 'your_username';
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | yes | — | PostgreSQL connection string. |
| `NEXTAUTH_SECRET` | yes | — | Random string used to sign session JWTs. Generate with `openssl rand -base64 32`. |
| `NEXTAUTH_URL` | yes | `http://localhost:8080` | Public URL of the app. |
| `DRIVE_ROOT` | yes | `./drive-data` | Absolute path to the directory the app manages. |
| `COOKIE_SECURE` | no | `true` (production) | Set to `false` for plain HTTP (local dev). |

## Creating an admin user

By default, new accounts have `is_approved = 'N'` and cannot sign in. After someone registers, approve them in the database:

```sql
UPDATE users SET is_approved = 'Y' WHERE nickname = 'your-name';
```

If you would like to seed an initial user directly, generate a bcrypt hash and insert it:

```bash
node -e "console.log(require('bcryptjs').hashSync('mypassword', 12))"
```

```sql
INSERT INTO users (nickname, password_hash, is_approved)
VALUES ('admin', '<paste-hash-here>', 'Y');
```

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `/` or `Ctrl+F` | Focus search |
| `Ctrl+A` | Select all |
| `Shift+Click` | Range select |
| `Delete` | Move selection to trash |
| `Ctrl+X / C / V` | Cut / Copy / Paste |
| `↑ / ↓` | Move selection |
| `Enter` | Open selected |
| `Backspace` or `Alt+←` | Parent folder / back |
| `Alt+→` | Forward |
| `i` | Toggle info panel |
| `?` | Show shortcuts help |
| `Ctrl+S` | Save in editor |
| `← / →` | Previous / next file in preview |

## Project structure

```
.
├── db/
│   └── schema.sql
├── public/
│   └── manifest.json
└── src/
    ├── app/
    │   ├── page.tsx                # Home (server-rendered, session-checked)
    │   ├── login/page.tsx          # Sign in / sign up
    │   ├── layout.tsx
    │   ├── globals.css
    │   └── api/
    │       ├── auth/               # NextAuth + register + login-check
    │       └── files/              # Files API: list, upload, download, edit, ...
    ├── components/                 # DriveApp + UI
    ├── lib/
    │   ├── auth.ts                 # NextAuth configuration
    │   ├── db.ts                   # pg pool helpers
    │   ├── path-check.ts           # Path traversal protection
    │   └── types.ts
    └── middleware.ts               # Security headers
```

## Notes

- **Trash directory.** Soft-deleted items are moved to `{DRIVE_ROOT}/.drive-trash/`. Each item has a sibling `.meta.json` recording its original path and deletion time. Items older than 30 days are cleaned up the next time the trash view is opened.
- **Share links.** Metadata for active links is stored in `{DRIVE_ROOT}/.drive-shares/shares.json`. Expired entries are pruned whenever a new share is created.
- **Path safety.** All user-supplied paths flow through `resolveDrivePath()` which rejects anything that would escape `DRIVE_ROOT`. Shell-invoking endpoints (search, by-type, large-files, ZIP extraction) use `execFile` with arg arrays instead of a shell to avoid command injection.
- **No multi-tenant isolation.** Every approved user sees the same files — this is a personal/family-style file manager, not a per-user file storage service.

## License

MIT — see [LICENSE](./LICENSE).
