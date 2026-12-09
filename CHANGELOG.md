# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to no scheduled release cadence — versions are cut when meaningful functionality lands.

## [Unreleased]

## [0.5.0] - 2026-12-09

### Changed

- Update `@reticulum/core` and `@reticulum/node` to 0.11.0, aligning with the RNS 1.6.2 enforcement rollout: `ALWAYS_STAMP_LINK_REQUESTS` is now on (a link request is stamped even when the destination announced no explicit cost — unstamped requests are rejected by enforcing responders, which previously surfaced as a silent link-establishment timeout), and stamp validation/enforcement defaults match upstream.

### Added

- `RNGIT_LINK_STAMP_TIMEOUT_MS` (default 600 s): max time to mine a stamped link-request key when the node requires one (RNS 1.6). The reference rngit server config suggests `link_cost = 18.0` ≈ 2^18 key trials per link request, and mining time is exponentially distributed, so the budget must cover the tail on slow devices (phones, single-board computers), not the mean.

### Fixed

- Connect timeouts against nodes enforcing RNS 1.6.2 stamps: the client now installs `@reticulum/node`'s fast `node:crypto` stamp engine (instead of the WebCrypto default) so stamped path requests and announces mine quickly, the link-stamp mining budget is applied to `Transport.LINK_STAMP_TIMEOUT` instead of the core 15 s default, and when link-stamp mining fails or times out (`Link.STAMP_FAILURE`) the error names the announced cost, the implied work and both remedies (raise `RNGIT_LINK_STAMP_TIMEOUT_MS`, or have the node admin lower the rngit server's `link_cost`) instead of surfacing the raw internal error. A stamp failure no longer triggers the stale-path retry, which would have doubled the wait.
- The stamp worker is released on TUI shutdown and after the smoke check, so short-lived processes do not leave worker threads hanging around.

## [0.4.0] - 2026-11-24

### Changed

- Update `@reticulum/core` and `@reticulum/node` to 0.10.0: brings RNS 1.6.1 announce-stamp compatibility, JS-initiated link MTU discovery (larger transfer windows over interfaces that can carry bigger frames), and rngit hardening — pack-entry decompression and delta allocations are now size-bounded against malicious nodes.

### Added

- Returning to a list places the cursor on the item we came out of: the document list highlights the document whose viewer was just closed, and the repository picker highlights the repository last entered. The cursor stops following once the user moves it themselves.

## [0.3.0] - 2026-10-10

### Added

- Space pages down in the document viewer.
- Update (comment) headers show the author identity hash.
- Process identification: the app runs as `rngit-work-tui` in process lists and tmux tab titles instead of `node` (tmux needs `allow-rename on` to honor application titles).
- Package metadata (`repository`, `homepage`, `bugs`) for npm provenance publishing.

### Fixed

- Document viewport height no longer varies while scrolling: blank markdown lines now occupy a terminal row (Ink collapses empty text elements, which made the content area shrink in blank-heavy sections).
- Markdown tests are deterministic regardless of terminal color support (TTY vs `FORCE_COLOR`): content assertions strip ANSI styling before comparing.

## [0.2.0] - 2026-10-09

### Added

- Fullscreen Ink-based TUI for reading and managing rngit work documents over the Reticulum mesh (`rngit-work-tui`).
- Repository discovery: scans the working directory and its direct children for `.git/config` files with `rns://` git remotes.
- Work-document listing grouped by lifecycle scope (active, proposed, completed) with author, timestamps and update counts.
- Document viewer with ANSI-rendered markdown (headings, lists, code blocks), hard-wrapped to the terminal width, scrollable viewport, and rendered update history.
- Lifecycle actions following the state machine: `proposed → activate`, `active → complete`, `completed → re-activate`; delete available in every scope (deleted IDs may be reused by new documents).
- Primary/secondary identity support: uses the human `~/.rngit/client_identity` by default and can fall back to the `~/.pi-rngit-work` identity when the primary is rejected or when the secondary authored the document.
- Arrow-key navigation (`→` select/open, `←` back, with `q`/Ctrl-C to quit from the project list).
- Editing documents and writing updates through the external editor (`$VISUAL`/`$EDITOR`): the TUI suspends while the editor holds the terminal, and unchanged or empty drafts are discarded with a notice. Only the original author can edit; identity fallback applies to both operations.
- Link robustness: automatic path re-solicitation and one link-establishment retry when the cached routing path is stale.
- Headless smoke script (`scripts/smoke-connect.js`) for connectivity checks.
- Unit tests for repository scanning, identity loading, the work-document wire format, markdown rendering and the lifecycle state machine (`node --test` plus `tsc --noEmit` type checking).
