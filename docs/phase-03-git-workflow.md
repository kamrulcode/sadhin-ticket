# Shadhin Bus Ticket — Phase 03 Git Workflow

## Step 3.2: Git Setup and Version Control

| Field | Value |
|---|---|
| Project | Shadhin Bus Ticket |
| Phase | Phase 03 — Implementation foundation |
| Step | 3.2 — Git setup and version control (configuration + documentation only) |
| Date | 19 December 2026 |
| Basis | `docs/phase-01-project-requirements.md`, `docs/phase-02-system-architecture-database-design.md`, `docs/phase-03-project-structure.md` |

> **Scope of Step 3.2:** inspect the existing repository, improve `.gitignore`, and document the branch/commit/workflow conventions. No new repository was initialised (one already exists), no remote was changed or removed, no history was rewritten, no branch was created, nothing was committed or pushed, `api/` was not renamed, no packages were installed, and no application source code was modified. Changes made by this step, left **uncommitted** for the project owner to review: the `.gitignore` update in Section 3 and this document.

---

## 1. Existing Git Repository Inspection Results

Snapshot taken before any change in this step (19 December 2026):

| Check | Result |
|---|---|
| Repository present | Yes — `.git/` exists in the project root. **No new repository was initialised.** |
| Current branch | `main` (the only local branch) |
| Upstream / sync state | `main` tracks `origin/main`; local `HEAD` and `origin/main` both point to commit `325df54` — nothing ahead or behind |
| Working tree before this step | No modified or staged tracked files. Two untracked files present and preserved: `docs/phase-02-system-architecture-database-design.md`, `docs/phase-03-project-structure.md` |
| Remotes | One remote, `origin` (GitHub over HTTPS), configured for both fetch and push. **Not changed or removed in this step.** |
| `.gitignore` before this step | One line only: `node_modules` |

Tracked files at inspection (`git ls-files`):

```text
.gitignore
api/package-lock.json
api/package.json
api/src/api/server.ts
api/tsconfig.json
docs/phase-01-project-requirements.md
```

Commit history at inspection (`git log --oneline`):

| Commit | Message |
|---|---|
| `325df54` | full website planing and design |
| `b66be06` | add more details |
| `76f1f65` | first commit |

---

## 2. Git Configuration Overview

Current configuration relevant to daily work:

| Setting | Current state | Meaning |
|---|---|---|
| Repository format / bare | Standard non-bare repository | Normal working-tree repository; no server-side bare layout locally. |
| Current branch tracking | `main` → `origin/main` (`branch.main.remote` / `branch.main.merge` set) | `git pull` and `git push` on `main` talk to the `origin` remote branch by default. |
| Remote `origin` | Fetch and push URLs configured (GitHub HTTPS) | The remote backup and collaboration target. Left completely unchanged by this step. |
| Committer identity | `user.name` / `user.email` resolve from the **global** Git configuration (no local overrides in this repo) | Commits made on this machine will use the global identity. A new machine must set its own global identity before committing; identity values are intentionally not recorded in this document. |
| `core.ignorecase` | `true` | Normal on Windows: Git treats file paths case-insensitively. Practical consequence: avoid two files or folders whose names differ only by case (for example `dist` vs `Dist`) — they can collide on this filesystem and behave differently on case-sensitive systems. |

Changes made by Step 3.2 to configuration: **none** to Git's own settings (`git config`, remotes, branches, history are all untouched). The only configuration change is the content of the version-controlled `.gitignore` file, explained next. Because `.gitignore` itself is tracked, it is backed up on the remote once committed and applies identically to every clone.

---

## 3. Updated `.gitignore` Explanation

### 3.1 What changed

Before: a single line — `node_modules` (which matches the folder at any level, and still works).

After: `node_modules/` plus grouped rules for secrets, build output, logs, coverage, caches/temp files, operating-system files, and editor files. The full file, with comments so beginners can see why each line exists:

```gitignore
# Dependencies
node_modules/

# Environment variables and secrets (never commit real secrets)
.env
.env.*
!.env.example
*.pem

# Build outputs
dist/
.next/
out/
build/

# Logs
*.log
logs/

# Coverage reports
coverage/
*.lcov

# Caches and temporary files
.cache/
.eslintcache
*.tsbuildinfo
*.tmp
*.temp
.tmp/

# Operating system files
.DS_Store
Thumbs.db
Desktop.ini

# Editor files
.vscode/*
!.vscode/extensions.json
!.vscode/settings.json
.idea/
*.iml
*.swp
*.swo
*~
```

### 3.2 Category by category

| Category | Rules | Why |
|---|---|---|
| Dependencies | `node_modules/` | Installed packages are recreated by the install command; committing them bloats the repo and causes cross-machine conflicts. Lockfiles stay tracked (below). |
| Environment and secrets | `.env`, `.env.*`, then `!.env.example`; plus `*.pem` certificates | Real secrets (database URLs, auth secrets, API keys) must never enter history — once committed they are effectively public even if deleted later. `.env.example` templates (variable names with placeholder values) are explicitly re-included so they remain trackable in each app (`client/`, `server/`). |
| Build outputs | `dist/`, `.next/`, `out/`, `build/` | Generated output of TypeScript/Next.js builds. Regenerated on demand; committing it creates noisy, conflict-prone diffs. |
| Logs | `*.log`, `logs/` | Runtime/debug logs are local diagnostics, never source. |
| Coverage reports | `coverage/`, `*.lcov` | Generated test reports, regenerated by test runs. |
| Caches and temporary files | `.cache/`, `.eslintcache`, `*.tsbuildinfo`, `*.tmp`, `*.temp`, `.tmp/` | Tool caches and scratch files. Deliberately conservative: no broad `tmp/`-style catch-alls. |
| Operating system files | `.DS_Store` (macOS), `Thumbs.db` / `Desktop.ini` (Windows) | Created by the OS file manager, never intended for version control. |
| Editor files | `.vscode/*` with `settings.json` and `extensions.json` re-included, `.idea/`, `*.iml`, `*.swp`, `*.swo`, `*~` | Per-developer editor state and swap/backup files are ignored, while the two small shared VS Code files that help a whole team stay trackable. |

### 3.3 Safety properties (verified after the change)

- `package-lock.json` is **never** ignored at any level (verified for `api/` and a future `client/` path) — reproducible installs depend on it.
- `.env.example` remains trackable at repo root and inside app folders (`server/.env.example`, `client/.env.example` verified not ignored), while `server/.env` and `client/.env.local` are ignored.
- Source code and documentation are not matched by any rule (spot-checked: `api/src/api/server.ts`, `docs/*.md`, `package.json` files all remain tracked/trackable).
- Verification method: `git check-ignore` per representative path (exit-code based, so negation patterns are tested correctly), plus `git status` to confirm no previously tracked file became hidden. No tracked file was removed from version control by this change.

---

## 4. Branch Naming Strategy

Simple strategy — four branch kinds, created only when work actually starts (Step 3.2 created none):

| Branch | Purpose | Example names |
|---|---|---|
| `main` | The stable project branch. Always in a working, presentable state. Protected by convention: no force-push, no history rewriting, no direct unreviewed edits when collaborating. | `main` |
| `feature/*` | New features and development tasks | `feature/client-scaffold`, `feature/trip-search`, `feature/seat-map` |
| `fix/*` | Bug fixes | `fix/seat-overlap-check`, `fix/login-redirect` |
| `docs/*` | Documentation changes | `docs/phase-03-git-workflow`, `docs/api-notes` |

Rules for beginners:

- One branch = one topic (one feature, one fix, one document). Small, short-lived branches merge conflicts rarely.
- Start from an up-to-date `main`: update `main` first, then branch.
- Name in lowercase with hyphens after the prefix; no spaces.
- Push the branch to `origin` as backup as soon as it has commits worth keeping, then merge into `main` (pull request or local merge) and delete the spent branch.
- Never commit secrets on any branch; the `.gitignore` rules in Section 3 apply on every branch.

---

## 5. Conventional Commits

Every commit message follows Conventional Commits: a type prefix, a colon, then a short imperative description.

| Type | Use for | Example |
|---|---|---|
| `feat:` | New functionality | `feat: initialize nextjs client` |
| `fix:` | Bug fixes | `fix: reject overlapping seat segment` |
| `docs:` | Documentation only | `docs: add phase 03 project structure` |
| `refactor:` | Restructuring without behaviour change | `refactor: rename api folder to server` |
| `chore:` | Maintenance and configuration | `chore: improve gitignore configuration` |
| `test:` | Testing changes | `test: add seat overlap unit tests` |

Good messages (note the examples from the project plan):

```text
docs: add phase 03 project structure
chore: improve gitignore configuration
feat: initialize nextjs client
```

Guidance: imperative mood ("add", "fix", "reject" — not "added" or "fixes"), describe the *why*-level result in one line, keep the subject short (roughly one screen line), and put longer explanations in the commit body if ever needed. Avoid vague messages such as `update`, `changes`, or `wip` on work meant to be kept. (Existing history predates this convention and is left exactly as-is; the convention applies from now on.)

---

## 6. Daily Git Workflow

The routine for ordinary work in this project:

1. **Check where you stand:** `git status` — see the current branch and any modified/untracked files. Never guess.
2. **Sync first:** on `main`, `git pull` to get the latest stable state before branching (only with a clean or safely-stashed tree — see Section 7 cautions).
3. **Create a topic branch:** `git switch -c feature/<topic>` (or the `fix/`/`docs/` equivalents from Section 4).
4. **Do one topic's work**, committing in small, logical steps as you go.
5. **Before committing, review:** `git status` to choose files deliberately, then `git diff` (unstaged) and `git diff --cached` (staged) to read exactly what will be committed. Confirm no `.env`, logs, or build output slipped in — `.gitignore` should already prevent this, but the review is the safety net.
6. **Stage specific files:** `git add <path>` for the files belonging to this commit (avoid blanket `git add .` unless status was just reviewed).
7. **Commit with a conventional message** (Section 5).
8. **Back up early:** `git push -u origin <branch>` on first push of a new branch; afterwards plain `git push`.
9. **Finish:** merge the branch into `main` (pull request preferred when collaborating; a local merge is fine solo), pull `main`, delete the spent branch locally and on the remote.
10. **Repeat from step 1.** Frequent small commits beat rare giant ones: history stays readable and any single step is easy to undo safely.

---

## 7. Useful Git Commands for Beginners

Inspect (safe, read-only):

| Command | What it does |
|---|---|
| `git status` | Current branch plus modified, staged, and untracked files. Run this first, always. |
| `git log --oneline` | Compact commit history, newest first. |
| `git branch` / `git branch -a` | Local branches / local plus remote-tracking branches. |
| `git remote -v` | Configured remotes and their fetch/push URLs. |
| `git diff` | Unstaged changes in tracked files. |
| `git diff --cached` | Changes staged for the next commit. |
| `git show <commit>` | One commit in full (message plus diff). |
| `git check-ignore -v <path>` | Shows whether/why a path matches `.gitignore`. |

Stage and commit:

| Command | What it does |
|---|---|
| `git add <path>` | Stage specific file(s) for the next commit. |
| `git commit -m "type: message"` | Record the staged changes with a Conventional Commit message. |
| `git restore <path>` | Discard unstaged edits to one file (destructive to those edits — use deliberately). |
| `git restore --staged <path>` | Unstage a file without losing its edits. |

Branches:

| Command | What it does |
|---|---|
| `git switch <branch>` | Move to an existing branch. |
| `git switch -c <branch>` | Create and move to a new branch (for example `feature/trip-search`). |
| `git merge <branch>` | Merge a branch into the current one. |
| `git branch -d <branch>` | Delete a fully merged local branch. |

Sync with the remote:

| Command | What it does |
|---|---|
| `git fetch` | Download remote changes without touching your working tree. |
| `git pull` | Fetch and merge the tracked remote branch into the current branch. |
| `git push` | Upload commits on the current branch to its tracked remote branch. |
| `git push -u origin <branch>` | First push of a new branch; sets its upstream tracking. |

Use with extreme care — or not at all in normal beginner work:

| Command | Why to avoid |
|---|---|
| `git push --force` / `--force-with-lease` | Rewrites remote history; can destroy collaborators' work. **Never force-push `main`.** |
| `git reset --hard` | Instantly discards commits and edits. Prefer `git restore` on single files when unsure. |
| `git clean -fd` | Deletes untracked files/directories wholesale; the two untracked Phase documents in this repo are exactly the kind of files it would destroy. |
| `git add .` blindly | Can stage secrets or unrelated files. Review `git status` first, then add paths deliberately. |

---

## 8. Safe Collaboration and Backup Practices

- **The remote is the backup.** Local commits alone do not protect against disk loss. Push branches regularly (`origin` is already configured); a branch that exists only on one laptop is one accident away from gone. At inspection, `docs/phase-02-…` and `docs/phase-03-project-structure.md` existed only locally as untracked files — committing and pushing them (in a `docs:` commit, when the owner chooses) is recommended so they gain remote backup.
- **Never commit secrets.** Real `.env` files, certificates (`*.pem`), tokens, and passwords stay out of Git permanently (Section 3). Share templates via `.env.example` with placeholder values only. If a secret is ever committed by mistake, treat it as compromised: rotate it immediately — deleting the file in a later commit does **not** remove it from history.
- **Check before you commit:** `git status` plus a read of the staged diff, every time. Small, single-topic commits with conventional messages (Sections 5–6) make review and backup trivial.
- **Pull before you push**, and keep branches short-lived so merges stay small. Many tiny merges beat one giant conflict.
- **`main` stays stable and protected by convention:** no force-push, no history rewriting, no deleting the branch. Feature work lands via merge/pull request after review.
- **Never run history-destructive commands casually** (`reset --hard`, `clean`, force-push — Section 7). When in doubt, stop at `git status` and ask before acting.
- **One clone, one identity:** set `user.name`/`user.email` per machine (global config here); commit authorship is taken from that configuration automatically.

---

## 9. Recommended Workflow for Future Project Phases

Apply Sections 4–6 per phase step:

| Kind of step | Branch | Commit type examples |
|---|---|---|
| Documentation/design step (like 3.1, 3.2) | `docs/<step-topic>` | `docs: add phase 03 project structure`, `docs: document git workflow` |
| Configuration/scaffolding step | `chore/<topic>` or `feature/<topic>` | `chore: improve gitignore configuration`, `feat: initialize server application` |
| Structure migration step (for example the future `api/` → `server/` rename designed in Phase 03 §3) | `refactor/<topic>` | `refactor: rename api folder to server` |
| Feature implementation | `feature/<module-or-flow>` | `feat: add trip search API`, `feat: add seat map component` |
| Bug fix | `fix/<problem>` | `fix: correct overlapping segment detection` |
| Tests | `test/<area>` (or alongside the feature branch) | `test: add seat overlap unit tests` |

Per-phase checklist:

1. Branch from an up-to-date `main`; name it per Section 4.
2. Keep the step's scope inside the branch (3.2, for example, touched only `.gitignore` and its document).
3. Commit small conventional commits; push the branch as backup early.
4. Open a pull request (or merge locally, solo) with a short summary: what changed, how it was verified, and any risks or open questions — mirroring the step's final report.
5. Merge to `main`, pull `main`, delete the spent branch.
6. Immediate housekeeping recommended in the near term: commit the currently untracked `docs/phase-02-system-architecture-database-design.md` and `docs/phase-03-project-structure.md` in a `docs:` commit so they gain remote backup (explicitly **not** done in Step 3.2, which must not commit).

---

## 10. Risks and Unresolved Issues

| # | Item | Detail |
|---|---|---|
| R-01 | Phase documents not yet backed up remotely | `docs/phase-02-…` and `docs/phase-03-project-structure.md` are untracked at inspection (plus this step's `.gitignore` change and this document are uncommitted). Until the owner commits/pushes them, they exist only on this machine. Recommended fix: a `docs:` commit on a `docs/*` branch (Section 9) — outside Step 3.2's no-commit rule. |
| R-02 | Committer identity is global-only | No repo-local `user.name`/`user.email`; a fresh machine without global Git identity cannot commit until configured. No change made (identity is machine-level, not project configuration). |
| R-03 | Windows case-insensitivity | `core.ignorecase=true` locally: names differing only by case are unsafe (Section 2). Convention: keep file/folder names consistently lowercase/kebab-case as designed in Phase 03 §11. |
| R-04 | Local dependencies currently absent | `api/node_modules/` does not exist in the working tree (it is git-ignored either way). Running the skeleton later requires an install step, which is prohibited in Step 3.2 and belongs to a future approved step. |
| R-05 | Remote branch protection not verified | Whether GitHub protects `main` (for example against force-push/deletion) is a server-side repository setting that cannot be confirmed from local Git configuration and was not changed. Worth checking in the GitHub UI; the no-force-push rule in Sections 4/8 is convention until then. |

**Step 3.2 completion statement:** the existing repository, remote, branches, and history were inspected and left intact; `.gitignore` was improved as documented and verified; this workflow document was created. No files were deleted, no history was reset or rewritten, no `git clean` or force-push was run, nothing was committed or pushed, no branch was created, `api/` was not renamed, no packages were installed, and no application source code was modified. Step 3.3 has not been started.

---

## Appendix — Setup execution note (added during Phase 03 setup, 19 December 2026)

- The Section 3 `.gitignore` rules were exercised live during setup: real `server/.env` and `client/.env.local` files, `node_modules/`, `dist/`, and `.next/` all stay out of `git status`, while `server/.env.example`, `client/.env.example`, the root pointer `.env.example`, and every `package-lock.json` remain trackable.
- R-04 is resolved for the new apps: dependencies were installed per application (`client/`, `server/`) under the setup authorization; the old `api/` folder was migrated to `server/` and removed (see `docs/phase-03-project-structure.md` §14), so its missing local `node_modules/` no longer matters.
- R-01 still stands for **all** Phase 03 setup changes: they are uncommitted pending owner review (no automatic commit/push was performed). Suggested first commits when ready: `chore: improve gitignore configuration`, `docs: add phase 03 setup documentation`, `feat: initialize nextjs client`, `feat: initialize express server` — on `docs/*` / `feature/*` branches per Section 4.
