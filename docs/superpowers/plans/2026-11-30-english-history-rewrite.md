# English-First History Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `htsecurity/HTransferPS5` and `htsecurity/GTA-VI-Save-Lab` read as English-first projects from their first commit, keeping every version tag and release.

**Architecture:** Replay each repo's commits onto a fresh root with a per-commit transform that makes English documents the default (`X.md`) and moves Spanish ones to `X.es.md`, fixes the language links, keeps author, date and message, re-points each tag to its rewritten commit, then force-pushes after a backup bundle. GitHub descriptions, topics and release notes are switched to English with `gh`.

**Tech Stack:** git, a Python 3 transform script kept outside the repos, GitHub CLI (`gh`).

**Spec:** `docs/superpowers/specs/2026-11-30-plug-and-play-transfer-and-editor-design.md` (Owner decisions, item 1; English-first repos and launch)

## Global Constraints

- Owner decision: "rewrite both repos so they start in English. One clean English history per repo, force-pushed; stars stay; tags and releases v0.x are recreated. This happens first, before any v1 work lands."
- READMEs default to English (`README.md`), Spanish in `README.es.md` (spec). The same rule applies to every paired doc.
- Never lose data: a `git bundle` of each repo's full current history is written before anything is rewritten.
- Force-push only after the owner has seen the verification output in Task 3 and said go (the owner already chose the rewrite; the push itself is confirmed once more at that moment).
- Commit authorship, dates and messages are preserved; no new content enters history except the renames and link fixes.

## Review Focus

- A doc linked as `README.en.md` / `MCP.en.md` / `TROUBLESHOOTING.en.md` anywhere in any commit keeps working after the rename; expected: no dangling links in any rewritten commit.
- Tags: each of HTransferPS5 `v0.1.0 v0.2.0 v0.3.0` and Save Lab `v0.1.0 v0.2.0` points to the rewritten commit with the same original commit message and date; expected: no tag left on the old history.
- GitHub releases v0.1.0 and v0.2.0 still exist after the force-push and show English notes; their uploaded assets are untouched.
- Code is unchanged except moved/renamed Markdown: `git diff old-tag new-tag -- ':!*.md'` is empty for every tag.
- The local unpushed design/plan commits on HTransferPS5 are carried over on top of the rewritten history.

---

### Task 1: Transform script with tests

**Files:**
- Create: `~/history-rewrite/english_first.py` (outside both repos)
- Test: `~/history-rewrite/test_english_first.py`

**Interfaces:**
- Produces: `transform_tree(root: Path) -> list[str]` — in a checked-out tree, for every tracked `*.md` path `P` that has a sibling `P.en.md` (e.g. `README.md` + `README.en.md`): rename `P` → `P.es.md`, `P.en.md` → `P`; then rewrite links in all `*.md` files: `(X.en.md...)` → `(X.md...)`, and links to the old Spanish `(X.md...)` that pointed at a now-Spanish file → `(X.es.md...)`. Returns the list of changed paths. Language switcher lines become `[Español](README.es.md) · **English**` in English files and `**Español** · [English](README.md)` in Spanish files.
- Produces: CLI `python3 english_first.py <tree>` printing changed paths.

- [ ] **Step 1: Write the failing tests**

```python
def test_swaps_pair_and_fixes_switcher(tmp_path):
    (tmp_path / 'README.md').write_text('# X\n\n**Español** · [English](README.en.md)\n')
    (tmp_path / 'README.en.md').write_text('# X\n\n[Español](README.md) · **English**\n')
    changed = transform_tree(tmp_path)
    assert (tmp_path / 'README.md').read_text().endswith('[Español](README.es.md) · **English**\n')
    assert (tmp_path / 'README.es.md').read_text().endswith('**Español** · [English](README.md)\n')
    assert not (tmp_path / 'README.en.md').exists()
    assert set(changed) >= {'README.md', 'README.es.md'}

def test_rewrites_links_in_nested_docs_and_anchors(tmp_path):
    (tmp_path / 'docs').mkdir()
    (tmp_path / 'docs/MCP.md').write_text('es')
    (tmp_path / 'docs/MCP.en.md').write_text('see [t](TROUBLESHOOTING.en.md#missing-local-network-usage-description)')
    (tmp_path / 'docs/TROUBLESHOOTING.md').write_text('es')
    (tmp_path / 'docs/TROUBLESHOOTING.en.md').write_text('en')
    (tmp_path / 'README.md').write_text('[MCP](docs/MCP.md)')        # Spanish README pointing at Spanish doc
    (tmp_path / 'README.en.md').write_text('[MCP](docs/MCP.en.md)')
    transform_tree(tmp_path)
    assert (tmp_path / 'docs/MCP.md').read_text() == 'see [t](TROUBLESHOOTING.md#missing-local-network-usage-description)'
    assert (tmp_path / 'README.md').read_text() == '[MCP](docs/MCP.md)'
    assert (tmp_path / 'README.es.md').read_text() == '[MCP](docs/MCP.es.md)'

def test_unpaired_docs_and_non_markdown_untouched(tmp_path):
    (tmp_path / 'SECURITY.md').write_text('s')
    (tmp_path / 'app.mjs').write_text("import './README.en.md'")
    assert transform_tree(tmp_path) == []
    assert (tmp_path / 'app.mjs').read_text() == "import './README.en.md'"
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ~/history-rewrite && python3 -m pytest -q test_english_first.py`
Expected: FAIL (`english_first` has no `transform_tree`).

- [ ] **Step 3: Implement `transform_tree` in `english_first.py`**

Pairs are found first, all renames applied, then links rewritten using the final mapping (`old path -> new path`) resolved relative to each file's directory; anchors and query strings are kept.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd ~/history-rewrite && python3 -m pytest -q test_english_first.py`
Expected: 3 passed.

### Task 2: Replay both repos onto English-first history (local only)

**Files:**
- Create: `~/history-rewrite/replay.sh` (outside the repos)
- Create: `~/history-rewrite/backups/HTransferPS5-<date>.bundle`, `GTA-VI-Save-Lab-<date>.bundle`

**Interfaces:**
- Consumes: `english_first.py` CLI (Task 1).
- Produces: in each repo a branch `english-main` and tags `<tag>-en` (temporary) pointing at rewritten commits; a mapping file `~/history-rewrite/<repo>.map` (`old_sha new_sha subject`).

- [ ] **Step 1: Back up each repo**

Run: `git -C ~/HTransferPS5 bundle create ~/history-rewrite/backups/HTransferPS5-$(date +%F).bundle --all` (same for GTA-VI-Save-Lab), then `git bundle verify` on each.
Expected: "The bundle records a complete history" and "is okay" for both.

- [ ] **Step 2: Write `replay.sh <repo>`**

For each commit of `main` oldest first (`git rev-list --reverse main`): materialise its tree in a temporary worktree, run `english_first.py`, commit on an orphan-rooted `english-main` with `GIT_AUTHOR_*`/`GIT_COMMITTER_*` name, email and date copied from the original and the original message verbatim; append the `old new subject` line to `<repo>.map`. Then for every tag create `<tag>-en` on the mapped commit (annotated tags keep their original tagger and message).

- [ ] **Step 3: Run it on both repos**

Run: `~/history-rewrite/replay.sh ~/HTransferPS5 && ~/history-rewrite/replay.sh ~/GTA-VI-Save-Lab`
Expected: HTransferPS5 map has 4 lines (3 pushed commits + the local design-doc commit, plus any plan commits present), Save Lab map has 2; each tag has a `-en` twin.

### Task 3: Verify, then force-push with the owner's go

**Interfaces:**
- Consumes: branches, tags and maps from Task 2.

- [ ] **Step 1: Verify code is identical apart from Markdown**

Run per tag: `git diff <tag> <tag>-en -- ':!*.md'` and for the branch tip `git diff main english-main -- ':!*.md'`
Expected: no output for every tag and the tip.

- [ ] **Step 2: Verify no dangling Markdown links in any rewritten commit**

Run a link check over each rewritten commit (`git worktree` + a small script resolving every relative `](...)` target, anchors stripped).
Expected: zero missing targets; `README.md` of every rewritten commit starts with the English title and has `[Español](README.es.md) · **English**`.

- [ ] **Step 3: Show the owner the verification output and get the go for the force-push**

Show: both maps, the diff checks, and the commands of Step 4. Do not push without an explicit yes.

- [ ] **Step 4: Swap and force-push**

Run per repo: `git branch -M main main-pre-english && git branch -M english-main main`; for each tag `git tag -f <tag> <tag>-en && git tag -d <tag>-en`; then `git push --force origin main` and `git push --force origin --tags`.
Expected: push succeeds; `git ls-remote --tags origin` shows every tag on its rewritten commit.

### Task 4: English GitHub metadata and release notes

**Interfaces:**
- Consumes: pushed repos (Task 3).

- [ ] **Step 1: English descriptions and topics**

Run: `gh repo edit htsecurity/HTransferPS5 --description "Local PS5 save library, transfer guide and read-only MCP server." --add-topic ps5 --add-topic save-backup --add-topic electron --add-topic gpl-3`
and `gh repo edit htsecurity/GTA-VI-Save-Lab --description "Open, cross-platform editor for GTA VI story-mode saves." --add-topic gta6 --add-topic save-editor --add-topic python --add-topic gpl-3`
Expected: `gh repo view <repo> --json description` returns the English text.

- [ ] **Step 2: English release notes**

For each existing release (`gh release list`), rewrite its body in English with `gh release edit <tag> --notes-file <file>` keeping the facts of the Spanish notes; do not touch assets.
Expected: `gh release view <tag>` shows English notes and the same asset list as before.

- [ ] **Step 3: Final check on GitHub**

Open both repo pages in the browser pane and confirm the English README renders, the language switcher works, and releases list v0.1.0/v0.2.0 (and the v0.3.0 tag for HTransferPS5).
Expected: as described; then report the backup bundle paths to the owner.
