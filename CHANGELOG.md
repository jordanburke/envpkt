# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.20.1] - 2026-12-19

### Changed

- Docs: the README, docs site, skill, schema descriptions and examples use neutral placeholder names, such
  as `acme-github` and the `ACME` namespace prefix. No library or CLI behavior changes.

## [0.20.0] - 2026-11-24

### Changed

- **Breaking (library): envpkt now runs on functype 2.** `functype`, `functype-log` and `functype-os` are
  `^2.2.0`. The functype values envpkt returns, such as `bootSafe()`'s `Either` and the `Option` and
  `List` fields of `AuditResult`, are functype 2 values, so code that calls their 1.x methods breaks:
  `orElse(value)` is now `getOrElse(() => value)`, `or(x)` is now `orElse(() => x)`, and a List's
  `headOption` is a method. See [Upgrading to functype 2.0](https://functype.org/upgrading-to-2).
- **Library types:** `CallToolResult`'s `content` and `ReadResourceResult`'s `contents` are now
  `ReadonlyArray`s of readonly objects, and `CallToolResult.isError` is readonly.
- Dependencies: ts-builds `^5.0.0`, somamcp `^2.11.0`, and pnpm 12.23.0. The docs site moves to Astro
  7.4.13, Starlight 0.43.1 and `@astrojs/react` 7.1.9, and keeps Astro's `"where"` scoped-style
  strategy, which Starlight 0.43 no longer forces.
- Internal: under ts-builds 5's functype lint preset, `bootSafe()` builds its result without mutating
  shared arrays, and the CLI's output builders use array literals instead of `push`. Output, warning
  order and log events are unchanged.

### Added

- `envAuditToJson(result)` turns a `computeEnvAudit()` result into plain JSON data, with `alias_of` as
  the reference string or `null`.

### Fixed

- `envpkt audit --env-only --format json` and the MCP `getEnvMeta` tool printed each entry's
  `alias_of` as functype's `{"@functype":"Option","_tag":"Some","value":"env.X"}` envelope instead of
  `"env.X"`. They now print the string, or `null` for an entry that isn't an alias.
- `envpkt keygen` wrote `identity.name`, `recipient` and `key_file` into `envpkt.toml` without TOML
  escaping, so a value holding `"`, `\` or a newline, such as a Windows `key_file` path, left a config
  that no longer parsed. Each value is now written as a TOML string by smol-toml. Thanks to
  snehaapratap (#72).
- `envpkt keygen` could write a broken or duplicated `[identity]` while reporting success when the
  table used a valid layout its line editor didn't expect: a multi-line value, an indented or quoted
  key, a comment after the `[identity]` header, or CRLF line endings. It now handles those, and it
  checks that the edited file parses to the original with only the identity fields changed. If it
  doesn't, or the original doesn't parse, keygen leaves the file alone and prints the `[identity]`
  block to add by hand, now TOML-escaped.
- `updateSectionFields` (behind `envpkt secret edit`, `secret rotate` and `env edit`) finds a header
  followed by a comment, matches quoted keys and writes them back as written, keeps a key's
  indentation, copies a multi-line value it isn't changing untouched, and adds a new field after the
  section's last field instead of after the blank line before the next header.
- `removeSection`, `replaceSection` and `updateSectionFields` stopped at the next header only when
  it had nothing after it, so a section followed by `[secret.B] # note` ran on into it: removing the
  first also removed `[secret.B]`. A header followed by a comment, or whose quoted key holds `]`, now
  ends the section.

## [0.19.0] - 2026-11-15

### Added

- `ENVPKT_NO_GLOBAL=1` turns off the global package. Config discovery stops after the project
  folder walk and `ENVPKT_SEARCH_PATH`, and never looks in `~/.envpkt/` or cloud-storage folders
  (including the Windows home and OneDrive found on WSL). `-c`, `ENVPKT_CONFIG` and
  `ENVPKT_SEARCH_PATH` still work. Useful for `envpkt headers`, where a project with no
  `envpkt.toml` otherwise falls back to the global package.

### Changed

- The MCP server (`envpkt mcp`) is built on [somamcp](https://github.com/sapientsai/SomaMCP) and
  the MCP SDK 2.x, in place of `@modelcontextprotocol/sdk` 1.x. It serves 2026-07-28 and 2025
  clients, reports envpkt's real version (it said `0.1.0`), marks every tool read-only, and adds
  somamcp's `info` tool. Tool arguments are now validated against their schemas before a tool runs.
- **Breaking (library):** `createServer()` returns a somamcp `SomaServerInstance`, not an SDK
  `Server`. Served through its `fetch()`, it also answers somamcp's `/health` and `/info` routes and
  dashboard, without auth; stdio serves none of them. `toolDefinitions` entries gain a TypeBox
  `parameters` field. The `ToolDef`, `CallToolResult` and `McpServerOptions` types are exported.
- Reading an unknown resource URI is a JSON-RPC error (`-32602`), as the MCP spec has it. It
  returned a text body saying `Resource not found`.
- Runtime dependencies: functype, functype-log and functype-os are now `^1.27.0`, and
  commander `^15.1.0`. The repo builds with pnpm 12.
- functype 1.27.0 freezes its `List`, `Set` and `Map` instances, so the `List` values envpkt
  returns are frozen too: `AuditResult.secrets` and each `SecretHealth.issues` from
  `computeAudit`, `ScanResult.discovered`, `CheckResult.entries`, `FleetHealth.agents`,
  `missing` and `orphaned` from `compareFnoxAndEnvpkt`, and `ValidationError.errors`. They were
  already typed `readonly`. Writing a property to one, or calling `vi.spyOn` on one, now throws a
  `TypeError`; mapping, filtering and `toArray()` work as before.

### Fixed

- `envpkt mcp -c <path>` ignored the path, so the server still resolved a config from its working
  directory or `ENVPKT_CONFIG`. Tools and resources now read the file `-c` names; a tool call that
  passes its own `configPath` still overrides it. `createServer()` and `startServer()` take
  `{ configPath }` for the same.
- `envpkt keygen` kept an existing `identity.name` only when the config passed schema validation.
  It now reads the name from the raw TOML, so a config that fails schema validation keeps its name
  too. An empty `name = ""` now counts as no name, so keygen writes the derived one.
- `envpkt keygen` wrote `envpkt.toml` without a final newline when `[identity]` was the last
  section or keygen appended it. The file now always ends with a newline.
- `envpkt keygen` shortened any path that merely started with `$HOME` to `~`, so with
  `HOME=/Users/me` a key at `/Users/me2/key.txt` became `~2/key.txt`, which boot can't expand. It
  now shortens only paths inside `$HOME`, and also matches a symlinked `$HOME` by its real path.
- Docs: the site's canonical URLs and sitemap, and two README links, pointed at an unregistered
  domain. They now use `envpkt.com`, where the site is served. A test fails on any return of it.
- `test/cli/config-path.spec.ts` "prints nothing when no config is found" no longer fails on WSL
  machines with a global package in the Windows home; it sets `ENVPKT_NO_GLOBAL`.

## [0.18.0] - 2026-10-18

envpkt no longer needs the `age` command. Sealing, unsealing and `envpkt keygen` run in-process
through [age-encryption](https://github.com/FiloSottile/typage) (typage), by age's author. The
file format is unchanged: values sealed by earlier releases unseal as before, and `age -d` still
decrypts what envpkt seals.

### Added

- Library: `describeIdentityError(err)` explains an `IdentityError` without key material, and the
  `IdentityFileError` type covers a key file envpkt can't read.

### Changed

- **Breaking (library):** the crypto and boot API is async. `boot`, `bootSafe`, `ageEncrypt`,
  `ageDecrypt`, `sealSecrets`, `unsealSecrets` and `generateKeypair` return Promises. Write
  `await boot()`: without `await`, `boot()` returns before it injects anything, so the code after
  it reads `process.env` without the secrets. From CommonJS, use `boot().then(…)`.
- **Breaking (library):** `ageDecrypt` and `unsealSecrets` take secret keys (`AGE-SECRET-KEY-…`)
  instead of a key file path. `unwrapAgentKey(path)` reads them from a file and now returns every
  key in it, not just the first.
- envpkt reads plain age key files only, like the ones `envpkt keygen` and `age-keygen` write. A
  passphrase-protected key file, an age plugin key or an SSH key fails with an error that names
  the file (and, for a plugin or SSH key, the line). So does a key file that exists but can't be
  read, such as one without read permission, which used to be only a warning. In each case
  `boot`, `exec` and `env export` stop instead of injecting empty values, and `envpkt doctor`
  reports it on its key line.
- **Breaking (library):** an unreadable key file is now an `IdentityUnreadable` error (with `path`
  and `message`) instead of `DecryptFailed`. `IdentityError` no longer includes `DecryptFailed`.
- `ENVPKT_AGE_KEY` (the inline CI key) stays in memory. It used to be written to a temp file for
  the `age` command.
- `envpkt doctor` reports the built-in age-encryption version instead of checking for `age`. Its
  help text no longer says it checks that `age` is installed.
- envpkt requires Node 22.12 or later (`engines` in `package.json`). Node 20 reached end of life on
  2026-04-30, and 22.12 is the first 22.x that loads an ES module from CommonJS (`require(esm)`)
  without a flag.
- functype is now `^1.18.0`. In 1.18.0, `Either.mapAsync` and `flatMapAsync` reject when the callback
  rejects or throws. Before that, they caught the error as a `Left`.

### Removed

- **Breaking:** the `age` command is no longer used or required. The library's `ageAvailable()` and
  the `AgeNotFound` error are gone.

### Fixed

- `envpkt keygen -c <dir>/envpkt.toml -o <dir>/key.txt` run from another directory now writes a
  `key_file` that `boot` finds. It used to write the path relative to the current directory, while
  `boot` reads it relative to the config's directory. A key inside the config's directory is now
  written relative to that directory, and any other key as an absolute path (`~` under `$HOME`).
- `envpkt keygen` keeps an existing `identity.name`. It used to replace it with the config
  directory's name.

## [0.17.0] - 2026-10-17

### Changed

- `envpkt seal` and the library's `resolveValues` strip one trailing newline from a value read from an
  environment variable, as the stdin path already does. A value set with `KEY=$'tok\n'` seals as
  `tok`. An env var that is empty or whitespace-only once that newline is gone counts as unset.
- A whitespace-only answer at the `envpkt seal` prompt (and the library's `resolveValues` prompt)
  now skips the key, and a whitespace-only value given to `envpkt secret rotate` cancels without
  changing the file, as both already did for an empty value. `envpkt seal --edit` has rejected
  whitespace-only values since 0.16.0. A blank value from fnox is still sealed as an empty string.

### Fixed

- Unsealing returns the value exactly as sealed. It used to trim edge whitespace, so values lost
  leading and trailing spaces and newlines, and `copy` and `seal --reseal` sealed the trimmed value
  back in. This reaches `boot()`, `exec`, `env export`, `headers`, `inspect` and the library's
  `ageDecrypt`/`unsealSecrets`.
  - A value already sealed with edge whitespace now comes back with it. That covers values sealed by
    hand (`echo value | age -r ...`), from an environment variable before this release, or typed at
    the prompt with a trailing space.
  - `envpkt headers` rejects a value that contains a line break, so a value sealed with a trailing
    newline now fails there. Re-seal it with `envpkt seal --edit KEY`.
  - A value trimmed by an earlier `copy` or `seal --reseal` stays trimmed. Re-seal it from its source
    to restore it.

## [0.16.0] - 2026-10-17

### Added

- `envpkt seal --edit <key>` reads the new value from stdin when no terminal is attached, so an
  agent or CI shell can rotate one sealed value: `pbpaste | envpkt seal --edit KEY`. `--stdin`
  asks for this on purpose, even in a terminal. Stdin takes exactly one key, strips one trailing
  newline, fails on empty or whitespace-only input, and replaces a sealed value without the
  confirm prompt.
- `envpkt audit --unsealed` lists secrets with no `encrypted_value`: values envpkt resolves at
  runtime (env, fnox) plus `external = true` entries. Use `--status external` to list only the
  `external = true` entries. `--status` help now lists `missing_metadata` and `external`.
- Library: `replaceSection(raw, header, block)` replaces a TOML section where it sits.

### Changed

- `envpkt seal --edit` skips a whitespace-only value typed at the prompt, as it already did an
  empty one. Unsealing trims, so such a value came back as an empty string.
- **Breaking (library):** `copyableSecretMeta` takes `created` in place of `today`. The caller
  now decides the date: today for a new entry, or the destination's own `created` when
  overwriting.

### Removed

- **Breaking:** `envpkt audit --external` is gone; use `--unsealed` for the same filter. "External"
  now means only the `external = true` field.

### Fixed

- `envpkt copy --force` onto an existing entry replaces it in place. The entry keeps its position
  and the destination's `created`, so the diff shows only what the copy changed. A copy into a
  new key still appends at the end and stamps today. (#65)
- Removing a section from the middle of a file (`secret rm`, `env rm`, `--force` on `secret alias`
  and `env alias`) keeps one blank line between its neighbours. It no longer deletes a comment
  sitting directly above the next section.

## [0.15.0] - 2026-10-04

### Added

- `envpkt headers [server]` prints the HTTP headers for one MCP server as a JSON object, for
  Claude Code's `headersHelper` in `.mcp.json`. The server defaults to
  `$CLAUDE_CODE_MCP_SERVER_NAME`. stdout carries only the JSON; warnings and errors go to stderr.
  Values resolve exactly as in `env export` (sealed → fnox, aliases, namespaces), so HTTP MCP
  servers authenticate even when Claude was launched with a stripped environment and `${VAR}`
  refs in `.mcp.json` expand empty. Exits non-zero, naming the server, when no secret names it or
  a bound value is missing, empty, fails to decrypt, or contains a line break. Only the requested
  server's bindings are checked, so a broken binding elsewhere never blocks it.
- `[secret.*].mcp` binds a secret to MCP servers: a list of `{ server, header?, scheme? }`.
  `header` defaults to `"Authorization"`, `scheme` to `"Bearer"`; `scheme = ""` sends the raw
  value. Secrets naming the same server merge into one header object. Older envpkt (verified on
  0.13.4) accepts a config carrying `mcp` and ignores it, so configs can adopt it before every
  machine upgrades.
- `envpkt validate` (on the catalog-merged config) and the write gate reject a header name that is
  not an HTTP token, a multi-word scheme, and two bindings claiming the same `(server, header)`
  pair (header names compare case-insensitively).
- Library: `buildMcpHeaders`, `validateMcpHeaders`, `formatMcpHeadersError`, `McpHeaderSchema`,
  and the `McpConfigError` / `McpHeadersError` types.

### Changed

- Dependencies: `functype`, `functype-log` and `functype-os` ^1.9.0 → ^1.13.0, `smol-toml`
  ^1.8.0 → ^1.9.0, `@modelcontextprotocol/sdk` ^1.30.0 → ^1.32.0. Dev: `ts-builds` ^3.4.3,
  `tsx` ^4.23.15, `@types/node` ^24.19.1.
- `.nvmrc` pins Node `24.20.0` (npm 11.19.0) instead of a bare `24`, so the OIDC publish job
  cannot drift onto an npm whose trusted-publishing exchange fails.
- CI and publish workflows install `age`, so sealed-value tests run in CI instead of skipping.

## [0.14.1] - 2026-07-29

### Fixed

- A configured-but-missing `identity.key_file` no longer silently falls back to the homedir
  default `~/.envpkt/age-key.txt`. That default is almost always a different recipient's key, so
  the fallback could only ever produce a cryptic `age: no identity matched any of the recipients`
  decrypt failure while masking the real problem (the configured key is absent). An explicit
  `key_file` that can't be found now surfaces a clear `SealKeyUnavailable` error that names the
  missing path and shows the default was deliberately skipped. Explicit env sources
  (`ENVPKT_AGE_KEY_FILE`, `ENVPKT_AGE_KEY`) still take over as before — the CI path is unchanged.

## [0.13.6] - 2026-07-01

### Changed

- Refreshed the GitHub Action's Marketplace tagline: "Resolve sealed envpkt.toml credentials into
  your CI job — masked in logs, one age key instead of N GitHub secrets."

### Documentation

- The envpkt skill now directs AI agents to change `envpkt.toml` through the CLI (`secret`/`env`
  CRUD, `seal`, `init`, `keygen`, `env scan`) rather than hand-editing the file.

### Internal

- Prettier no longer reformats `pnpm-lock.yaml` (added to `.prettierignore`), so `pnpm validate`
  leaves a clean tree. Fixed a broken Markdown table in the skill quick-reference.

## [0.13.5] - 2026-06-30

### Changed

- Upgraded core dependencies: `functype` / `functype-log` / `functype-os` 1.4 → 1.5, and
  `smol-toml` (the TOML parser) 1.6 → 1.7. No envpkt API changes.
- The GitHub Action's moving major tag (`v0`) is now re-pointed to each release automatically by
  the publish workflow, so `uses: jordanburke/envpkt@v0` always resolves to the newest `0.x`.
  Docs and examples reference `@v0` (use `@v0.13.5` for an exact pin); `@v1` arrives at 1.0.

### Documentation

- New guide: **Runtime injection — self-launched vs serverless** — when envpkt injects directly
  into a process you launch (`exec`/`boot`, no cloud secret store) versus platform-managed
  serverless (Workers/Lambda), where the platform store is unavoidable and envpkt feeds and audits
  it instead.
- **Anti-rot CI gate** section in the README (#43) tying `audit --strict`, `diff --exit-code`, and
  `env check --strict` into a single merge-gate recipe.

## [0.13.4] - 2026-06-18

### Added

- **`envpkt copy <key>`** copies a secret or env entry from one config to another. Sealed secrets
  are unsealed with the source's age key and resealed for the destination's `identity.recipient`
  automatically; env entries (and secrets with no sealed value) copy as metadata. The kind is
  auto-detected from the source. `--from`/`--to` default to the resolved config for the current
  directory; `--as` copies under a new name; `--force` overwrites an existing destination entry;
  `--dry-run` previews. On copy, `created` is reset to today and `last_rotated_at` is dropped (it's
  the source's rotation history). New library API: `serializeSecretBlock`, `serializeEnvBlock`,
  `copyableSecretMeta`.

## [0.13.3] - 2026-06-14

### Added

- **`envpkt diff <a> <b>`** compares two configs by their `[secret.*]`/`[env.*]` entries —
  keys only in each side plus field-level metadata changes for shared keys. Ignores
  `encrypted_value` ciphertext (same secret re-encrypts differently) but reports sealed-status
  changes. `--format json` for scripting; `--exit-code` exits non-zero on any difference (CI drift
  gate). New library API: `diffConfigs`. ([#22](https://github.com/jordanburke/envpkt/issues/22))

## [0.13.2] - 2026-06-13

### Added

- **`envpkt doctor`** — one-shot environment check: is the `age` CLI installed, is a config
  resolvable for this directory, and do its sealed secrets decrypt with an available key? Reuses
  the boot resolution path, so a missing key reports the same searched-paths guidance as a failed
  boot. Exits non-zero if a check fails.

### Changed

- **Clearer guidance when the `age` CLI is missing.** `AgeNotFound` errors (from `keygen`, `seal`,
  decryption) now print a platform-aware install command (`brew install age` / `apt install age` /
  `scoop install age`) plus the install link, instead of a bare "not found" message.

## [0.13.1] - 2026-06-13

### Added

- **`envpkt init --global`** scaffolds an ambient package with `scope = "shell"` baked in; a plain
  `--scope <shell|exec>` flag scaffolds either explicitly. (The global package is the one meant to
  load ambiently — so its generator now defaults it correctly instead of the project default.)
- **`envpkt shell-hook --no-audit`** omits the on-`cd` credential-health line from the emitted hook
  (for slower machines where the per-entry `audit` spawn isn't wanted).

### Changed

- **`envpkt env export` emits secrets again on the explicit path; `scope` now gates only the
  ambient hook (`--track`).** 0.13.0 gated _all_ `env export`, which broke `eval "$(envpkt env
  export)"` setups that load a package's secrets at login. Plain `env export` now behaves like
  0.12.0 (emits everything); only `env export --track` — the path the shell hook uses — respects
  `scope`. So explicit invocations never silently withhold, while ambient `cd`-loading stays
  scoped. (Reverts the 0.13.0 breaking change on the explicit path.)

### Fixed

- **The shell hook now surfaces a missing-key error on `cd`** instead of swallowing it. The hook
  no longer `2>/dev/null`s the inject, and `env export --track` is quiet on success (so there's no
  routine-warning noise) but prints a `SealKeyUnavailable` error — now rendered with the searched
  key paths and remediation in `formatError`, not just the bare tag.
- **bash hook handles an array-valued `PROMPT_COMMAND`** (bash ≥5.1): it appends to the array
  rather than string-concatenating (which previously discarded all but the first element).

## [0.13.0] - 2026-06-12

### Added

- **`envpkt shell-hook` now loads and unloads project credentials on `cd`** (previously
  audit-only). The emitted zsh/bash hook resolves the directory's package, injects it via
  `env export --track`, restores the previously-injected package on leave (prior values, not a
  blind unset — no cross-project bleed), and prints a health warning. Secret values load only
  for `scope = "shell"` packages; env defaults always load. Decryption happens only when the
  resolved package changes.
- **`envpkt config-path`** — resolve-only command that prints the `envpkt.toml` path for the
  current directory (empty if none), with no config load or decryption. Powers the shell hook's
  per-`cd` gate and is useful in scripts.
- **Upward-walk config discovery** — `discoverConfig` now walks up from the current directory to
  the nearest `envpkt.toml` (like `git`/`direnv`) before the global/search fallback, so a
  project's config applies throughout its subtree. Affects `exec`, `env export`, `audit`, and the
  shell hook — running any of them from a subdirectory now finds the enclosing project.
- **Top-level `scope` field** (`"shell"` | `"exec"`, default `"exec"`) gates whether
  `envpkt env export` emits a package's **secret** values for ambient shell loading. `shell`
  exports them (for `eval`/the shell hook); `exec` (default) withholds them so they're only
  available via `envpkt exec`. Env defaults (non-secret) are always exported. `scope` never
  affects `envpkt exec`, `env github`, or `env dotenv` — those are deliberate, not ambient.
- **`envpkt env export --track`** wraps each assignment with an in-shell prior-value snapshot
  (`_ENVPKT_HAD_*` / `_ENVPKT_PREV_*`) and emits an `_ENVPKT_INJECTED` name list, so a shell
  hook can restore — not just unset — variables when leaving a directory. Plain `env export`
  output is unchanged.
- **`envpkt env dotenv`** emits resolved credentials in `.env` format (`KEY=value`), for the
  tools that auto-discover `.env` files — Wrangler, Docker `--env-file`, Vite/Next/Astro,
  GitHub Actions, direnv. A sibling of `env export` (shell) and `env github` (`$GITHUB_ENV`).
  Secret values are included by default (consistent with those commands); `--no-secrets`
  emits value-less placeholders. `-o <file>` writes to a file (with a `.gitignore` reminder
  when secrets are present). Values are quoted only when needed and output is deterministic.
  New library API: `formatDotenv` / `quoteDotenvValue`.
  ([#23](https://github.com/jordanburke/envpkt/issues/23))
- **`secret edit --unset <field>`** removes an optional metadata field (repeatable). Field
  names are the canonical TOML keys (e.g. `rate_limit`). You can unset any field you can set
  with a flag; unknown field names are rejected rather than silently ignored. Previously the
  only way to drop a field was hand-editing the TOML, since `--field ""` failed schema
  validation. ([#31](https://github.com/jordanburke/envpkt/issues/31))

### Changed

- **`envpkt seal --edit` now confirms before overwriting an already-sealed value.** Replacing a
  sealed `encrypted_value` discards the only ciphertext, so `--edit` asks `Replace the sealed
  value for <KEY>? [y/N]` first (declining keeps the existing value). Editing an unsealed entry is
  unaffected. Makes the "lost the key, re-provision from source" path a deliberate act.
- **`envpkt env export` no longer emits secret values by default.** With the new `scope` field
  defaulting to `"exec"`, ambient `eval "$(envpkt env export)"` now exports only env defaults; add
  top-level `scope = "shell"` to a package to restore secret export (e.g. for a global package
  loaded at shell start). Withheld secrets print a one-line note to stderr. `envpkt exec`,
  `env github`, and `env dotenv` are unaffected — they still resolve everything.

### Fixed

- **`boot()`/`bootSafe()` now fail fast when a sealed packet's decryption key is absent**, instead
  of warning and injecting empty values. A package with `encrypted_value` entries and no resolvable
  key (`identity.key_file` → `ENVPKT_AGE_KEY_FILE` → `ENVPKT_AGE_KEY` → `~/.envpkt/age-key.txt`)
  returns a `SealKeyUnavailable` error listing the searched paths and how to fix it — so a missing
  key surfaces immediately (in `exec` / `env export`·`github`·`dotenv`) rather than as a confusing
  empty-credential failure downstream. A configured-but-missing `key_file` now also falls through
  the rest of the precedence chain (so a local `key_file` no longer blocks an inline CI key).
  `audit` is unaffected — it reads metadata only and still reports health without the key.
- **`--dry-run` now runs the same schema validation as the real write** across `secret`
  subcommands. Previously a dry-run could preview a change (e.g. `expires = ""`) that the
  actual write would then reject, so the preview no longer misrepresents what will be
  accepted. ([#31](https://github.com/jordanburke/envpkt/issues/31))

## [0.12.0] - 2026-06-07

### Added

- **GitHub Actions CI injection.** New `envpkt env github` command resolves the credentials
  in `envpkt.toml` and injects them into `$GITHUB_ENV` under their namespaced wire names, so
  later steps in the job inherit them. Secret values are masked in the log via
  `::add-mask::`; env defaults are written but not masked. `--strict` gates the build on the
  pre-flight audit.
- **Composite GitHub Action** (`action.yml`) — `uses: jordanburke/envpkt@v0.12.0` with inputs
  `config` / `version` / `strict` / `profile`, wrapping `env github`.
- **Inline age key for CI.** `boot()` now honors an inline `ENVPKT_AGE_KEY` (e.g. a CI
  secret): it is materialized to a `0600` temp file to decrypt sealed packets and removed
  after use, so no key file is needed in CI. Identity precedence:
  `identity.key_file` → `ENVPKT_AGE_KEY_FILE` → `ENVPKT_AGE_KEY` (inline) →
  `~/.envpkt/age-key.txt`.

### Documentation

- New GitHub Action integration page and `env github` CLI page; CI/CD guide updated to use
  the Action; skill updated with the `env github` command and the `ENVPKT_AGE_KEY` contract.

## [0.11.9] - 2026-06-07

### Documentation

- Add changelog entries for 0.11.7 and 0.11.8 (no functional change; published as a release).

## [0.11.8] - 2026-06-07

### Changed

- **CI:** bump workflow actions to their Node 24 runtimes ahead of GitHub's
  forced switch ([#36]) — `actions/checkout` v4→v5, `actions/setup-node` v4→v5,
  `pnpm/action-setup` v4→v6, `softprops/action-gh-release` v1→v3 (v2 is still
  Node 20; only v3 is Node 24).

## [0.11.7] - 2026-06-07

### Documentation

- Add `CHANGELOG.md` (Keep a Changelog format) and backfill entries for every
  prior tagged release (0.2.0 through 0.11.6).

## [0.11.6] - 2026-06-07

### Added

- **Namespace prefix for injected environment variable names** ([#35]). An
  optional `[namespace]` table prefixes the **injected** env var name for every
  `[secret.*]`/`[env.*]` entry (e.g. `ACME__API_KEY`), while the TOML keys you
  author and the names shown in `audit`/`inspect` stay logical. The prefix is
  applied only at the `process.env` boundary — internal resolution (audit,
  `from_key` references, fnox lookup, catalog merge) stays keyed by the logical
  name.
  - `prefix` (required) and `separator` (default `__`) on `[namespace]`.
  - Per-entry `namespace` override on secret/env entries; `""` opts out.
  - `BootResult.envNames` exposes the logical → wire-name map.
  - Default separator is `__` because it is the only namespace separator valid
    in a POSIX shell identifier (`.` and `:` break `$VAR`/`export`); boot emits
    a non-fatal warning for a non-shell-safe separator.

### Fixed

- `envpkt env check` and env-drift audit (`computeEnvAudit`) now read
  `process.env` by the namespaced wire name. Under a namespace, drift detection
  previously reported namespaced vars as missing and flagged them as untracked.
- `envpkt exec` and `envpkt env export` now inject/emit under the namespaced
  wire name instead of the logical key, so shell injection sets the variable the
  consumer actually reads.

### Changed

- Migrate to ts-builds 3.0.0 and pnpm 11 ([#32]).

### Documentation

- `[namespace]` section in the TOML schema reference (with a shell-safe-separator
  caution and an alias-bridge note), wire-name notes on `env export`/`exec`,
  synced `BootResult` in the library API reference and the envpkt skill, and a
  new `examples/namespaced-agent.toml`.
- Make the docs site build under pnpm 11 and fix the Starlight 0.39 sidebar
  ([#33]).

## [0.11.5] - 2026-05-30

### Fixed

- `seal` command failing on alias entries.

## [0.11.4] - 2026-05-25

### Added

- `sort` command and `--sort` display flags.

## [0.11.3] - 2026-05-25

### Added

- `secret rotate` command and `last_rotated_at` metadata.

## [0.11.2] - 2026-05-23

### Added

- `envpkt validate` command and a write-gate for mutating CLI operations.

### Changed

- Enable `noUncheckedIndexedAccess`; make `Record`/array lookups type-honest.
- Internal refactors toward functype: `Set`/`Map` for internal collections,
  parser helpers returning `Option<T>`, alias validation via `Either.flatMap`
  chains, TOML parsers via `foldLeft`. Exhaust remaining functype lint warnings.
- Bump functype to 0.60.2 and ts-builds to 2.7.1.

## [0.11.1] - 2026-04-18

### Fixed

- Import from `functype-log/direct` to avoid eagerly loading loglayer.

## [0.11.0] - 2026-04-18

### Added

- Optional functype-log diagnostic tracing in `bootSafe`.

## [0.10.2] - 2026-04-18

### Fixed

- Audit showing aliases as "missing" when the target is healthy.

### Documentation

- Document secret/env CRUD commands on the site.

## [0.10.1] - 2026-04-18

### Fixed

- Alias CLI tests in CI — run tsx against source instead of built dist.

## [0.10.0] - 2026-04-18

### Added

- `secret alias` / `env alias` CLI commands with overwrite protection.

## [0.9.1] - 2026-04-18

### Documentation

- Document `from_key` across docs, skill, README, and library exports.

## [0.9.0] - 2026-04-18

Release bump; no functional changes.

## [0.8.2] - 2026-04-18

### Added

- `from_key` — governed aliases for secret and env entries.

### Fixed

- Declare the skill path in `marketplace.json` so the envpkt skill loads.

### Documentation

- Keygen project-specific defaults and rm-to-replace.

## [0.8.1] - 2026-04-12

### Changed

- `keygen` defaults to project-specific paths; dropped `--force`.

## [0.8.0] - 2026-04-12

### Added

- Richer CLI colors in `inspect` and `resolve` output.

### Fixed

- `keygen` writes a full identity block and handles plain age key files.

### Changed

- Refactor to functional style — clear all ESLint errors and functype lint
  warnings.

## [0.7.3] - 2026-04-03

### Fixed

- Validate pipeline after dependency upgrades.

## [0.7.2] - 2026-03-15

### Added

- Product landing page (React + Tailwind v4).

### Fixed

- `env export` now includes env entries already present in the shell.

### Documentation

- Skill docs with CRUD commands and workflows.

## [0.7.1] - 2026-03-07

### Added

- `envpkt upgrade` command for self-update.

## [0.7.0] - 2026-03-07

### Changed

- Consistent CRUD CLI for secrets and env.

## [0.6.10] - 2026-03-07

### Added

- `--edit` flag on the `seal` command for changing secret values.

## [0.6.9] - 2026-03-07

### Fixed

- `shell-hook` (bash) fired the audit on every prompt instead of on `cd`.

## [0.6.8] - 2026-03-07

### Fixed

- Silent failure when `env export` could not decrypt sealed secrets.

## [0.6.7] - 2026-03-07

### Added

- Better platform home and cloud-storage discovery.

## [0.6.6] - 2026-03-06

### Fixed

- `inspect --secrets` decrypts sealed values from the TOML instead of reading
  `process.env`.

## [0.6.5] - 2026-03-06

### Fixed

- `writeSealedToml` adding extra blank lines on each reseal.

## [0.6.4] - 2026-03-06

### Fixed

- `seal --reseal` identity fallback now uses the standard key-resolution chain.

## [0.6.3] - 2026-03-06

### Added

- `add` and `add-env` CLI commands for managing `envpkt.toml` entries.

### Fixed

- `seal --reseal` decrypts before re-encrypting (key-rotation support).

## [0.6.2] - 2026-03-06

### Fixed

- `writeSealedToml` missing blank lines between TOML sections.

## [0.6.1] - 2026-03-06

### Fixed

- `seal --reseal` doubling `encrypted_value` blocks in the TOML.

## [0.6.0] - 2026-03-06

### Changed

- Rename `[agent]` to `[identity]` and the `identity` field to `key_file` in the
  schema.

### Fixed

- `env export` was silent on sealed secrets.

## [0.5.0] - 2026-03-06

### Added

- `keygen` command to streamline the scan-to-seal workflow ([#6]).

### Changed

- Move to functype-os.

## [0.4.2] - 2026-03-05

### Fixed

- CLI version resolution now works in both dev and bundled mode.

## [0.4.1] - 2026-03-05

### Added

- Glob support in config search paths.

### Fixed

- CLI version read from `package.json` instead of a hardcoded string.

## [0.4.0] - 2026-03-05

### Added

- Cross-platform config discovery chain.
- `expandPath` — `~`, `$VAR`, and `${VAR}` expansion in path strings.
- Claude plugin infrastructure (`.claude-plugin`).

### Documentation

- envpkt-specific README and docs.

## [0.2.0] - 2026-03-01

Initial public release.

### Added

- Sealed packets — age-encrypted secret values safe to commit.
- v5 schema with the `boot()` API and agent identity.
- Shared secret catalog with the `resolve` command.
- Secret value display, golden fixtures, and demo HTML generation.

[0.12.0]: https://github.com/jordanburke/envpkt/compare/v0.11.9...v0.12.0
[0.11.9]: https://github.com/jordanburke/envpkt/compare/v0.11.8...v0.11.9
[0.11.8]: https://github.com/jordanburke/envpkt/compare/v0.11.7...v0.11.8
[0.11.7]: https://github.com/jordanburke/envpkt/compare/v0.11.6...v0.11.7
[0.11.6]: https://github.com/jordanburke/envpkt/compare/v0.11.5...v0.11.6
[0.11.5]: https://github.com/jordanburke/envpkt/compare/v0.11.4...v0.11.5
[0.11.4]: https://github.com/jordanburke/envpkt/compare/v0.11.3...v0.11.4
[0.11.3]: https://github.com/jordanburke/envpkt/compare/v0.11.2...v0.11.3
[0.11.2]: https://github.com/jordanburke/envpkt/compare/v0.11.1...v0.11.2
[0.11.1]: https://github.com/jordanburke/envpkt/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/jordanburke/envpkt/compare/v0.10.2...v0.11.0
[0.10.2]: https://github.com/jordanburke/envpkt/compare/v0.10.1...v0.10.2
[0.10.1]: https://github.com/jordanburke/envpkt/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/jordanburke/envpkt/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/jordanburke/envpkt/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/jordanburke/envpkt/compare/v0.8.2...v0.9.0
[0.8.2]: https://github.com/jordanburke/envpkt/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/jordanburke/envpkt/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/jordanburke/envpkt/compare/v0.7.3...v0.8.0
[0.7.3]: https://github.com/jordanburke/envpkt/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/jordanburke/envpkt/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/jordanburke/envpkt/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/jordanburke/envpkt/compare/v0.6.10...v0.7.0
[0.6.10]: https://github.com/jordanburke/envpkt/compare/v0.6.9...v0.6.10
[0.6.9]: https://github.com/jordanburke/envpkt/compare/v0.6.8...v0.6.9
[0.6.8]: https://github.com/jordanburke/envpkt/compare/v0.6.7...v0.6.8
[0.6.7]: https://github.com/jordanburke/envpkt/compare/v0.6.6...v0.6.7
[0.6.6]: https://github.com/jordanburke/envpkt/compare/v0.6.5...v0.6.6
[0.6.5]: https://github.com/jordanburke/envpkt/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/jordanburke/envpkt/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/jordanburke/envpkt/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/jordanburke/envpkt/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/jordanburke/envpkt/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/jordanburke/envpkt/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/jordanburke/envpkt/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/jordanburke/envpkt/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/jordanburke/envpkt/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/jordanburke/envpkt/compare/v0.2.0...v0.4.0
[0.2.0]: https://github.com/jordanburke/envpkt/releases/tag/v0.2.0
[#6]: https://github.com/jordanburke/envpkt/pull/6
[#32]: https://github.com/jordanburke/envpkt/pull/32
[#33]: https://github.com/jordanburke/envpkt/pull/33
[#35]: https://github.com/jordanburke/envpkt/pull/35
[#36]: https://github.com/jordanburke/envpkt/pull/36
