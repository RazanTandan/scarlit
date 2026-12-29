# Scarlit plan

Phase 0 findings and the proposed design. Measured on 2026-12-28 on Windows 11 with Blood 0.0.25.
Phase 0 experiments lived in a scratch folder and are not part of the project.

## Phase 0 answers

### 1. Is Blood installed and does it work here?

Yes. **Blood 0.0.25** is installed in `%LOCALAPPDATA%\Programs\Blood`, from the official installer with its checksum verified.
Windows support is officially *experimental*.

Building native programs on Windows also needs:

| Tool | Where it is |
|---|---|
| LLVM 23.1.7 (clang, lld-link) | `C:\Program Files\LLVM` (winget) |
| MSVC libraries 14.44 | already in Visual Studio Build Tools 2022 |
| Windows SDK 10.0.26100 | **unpacked** to `D:\WinSDK` (not a registered install, because C: was nearly full) |

Blood finds the SDK on D: through environment variables. Run `. D:\WinSDK\blood-env.ps1` in each new
terminal before using Blood. This setup is not in Blood's docs, so a future Blood version could break it.

`blood check`, `blood test` and `blood build` all work.

### 2. Has anyone built this already?

Not yet, as far as I can find. I searched GitHub and three awesome-blood lists
(hashgraph-online, neiii, ExtraBinoss). The nearest projects:

| Project | What it is | How Scarlit differs |
|---|---|---|
| [dreyri](https://github.com/aoprisan/dreyri) (started 2026-12-23) | Live server-side web apps in the Elm style (model, update, view) over SSE | Scarlit is a script that reruns from top to bottom, needs no model or messages, and runs on Windows. In dreyri, a crash in app code stops the app for everyone. |
| [blood-datastar](https://github.com/logres-io/blood-datastar) | Datastar helpers for Blood's `http` | A building block, not an app builder |
| [blood-web](https://github.com/anomalyco/blood-web) | Anomaly's web framework | Has no HTTP server, dev server or hot reload yet (its README) |
| Vorma | Full-stack framework | Not released |

The name: there are unrelated GitHub repos called `scarlit` (Karthik7259/scarlit-*), and `RazanTandan/scarlit`, created today,
which appears to be yours. Check again before release.

### 3. How long do edit, rebuild and refresh take? (the biggest risk)

| Step | Time |
|---|---|
| One-line edit, `blood build --dev` (app plus `http` and `csv`) | **1.6–1.9 s** |
| Start the new server until it answers | 0.05 s |
| **Save to updated page, measured end to end** | **about 1.9 s** |
| `blood check` on the same project | 2.1 s |
| Cold build, first time | 5.1 s |
| Start one small Blood program (spawn, run, exit) | 7 ms |

That's just under the 2-second target, with no headroom. Blood's resident compiler daemon would be faster,
but it **runs only on Linux and macOS** (`blood daemon` refuses on Windows). On Windows the build can't
write over a running `.exe`, so each rebuild needs a new file name.

### 4. `blood-web` or `http`?

**`http`** (Blood's own package). It has HTTP/1.1, routing, SSE and WebSockets, and it listens on `127.0.0.1`
by default (I checked). `blood-web` says it may change entirely or be removed, and has no server.

No WebSockets: the page sends input changes with an ordinary POST, and asks `GET /version` four times a second to learn that the app changed (see Phase 3 below).
That's simpler, and it avoids WebSocket handshakes, which use Blood's unaudited `std.crypto`.

### 5. Packages to reuse

| Need | Package | Note |
|---|---|---|
| Web server | `http` (Blood's own) | Needs network, file and clock capabilities, granted in the manifest |
| CSV | `csv` (Blood's own) | Fast and low-level; Scarlit wraps it in `read_csv(path) -> Table` |
| Escaping for server-made HTML | `html` (Blood's own) | For the error page only |
| Watching files (Phase 3) | **none**: Scarlit compares file sizes and modification times | `watch` (Blood's own) needs FFI permission; not needed for a small app folder |
| JSON | `std.json` | Built in |
| Line chart | **none**: the built-in page script draws it as SVG | [hemocharts](https://github.com/fcaravaca/hemocharts) works on 0.0.25, but it is a young third-party package. Keep it as an option for more chart types later. |

All four packages come from the Blood repository at the `v0.0.25` tag and are pinned in `package.lock`.

### 6. What the API looks like

This version passes `blood check` and `blood test` (with stub bodies):

```blood
namespace sales

layer Page: scarlit.App needs { std.sys.Fs } {
    fn draw(mut ui: scarlit.Ui) {
        ui.title("My Sales")
        let month = ui.dropdown("Pick a month", ["Jan", "Feb", "Mar"])

        let all = scarlit.read_csv("sales.csv") catch {
            scarlit.LoadError { message } => {
                ui.error(message)
                return
            }
        }
        let rows = only_month(all, month)
        ui.table(rows.clone())
        ui.line_chart(column(rows, 1), numbers(rows, 2))
    }
}
```

The app is a **`layer` for the `scarlit.App` service**, not a function passed to Scarlit. Blood can't store a
function that has `needs` or `fails`, and a real app needs both, for example to read a file. `http` itself uses this pattern.
Each input returns its current value (`month` is a plain `str`), so the app reads from top to bottom like the IDEA.md pseudocode.

What Phase 0 taught about the API:

- **Helpers fail with one Scarlit error type** (`scarlit.LoadError`). Blood won't let a catch-all print an error
  that could be one of several types, so a single type keeps app code short.
- **Inputs don't fail.** Two inputs with the same ID add a clear error to the page instead, so app code needs no `?` on every input.
- I also proved the full path in a throwaway server: a request reaches Scarlit, which runs the user's `draw`
  with file access and answers. It listened on 127.0.0.1 only.

## Recommended design

### The problem it solves

A runtime trap (a crash such as an index out of range) in a request handler **ends the whole `http` server process**.
That breaks "an error shows on the page and does not crash the server" if app code runs inside the server.

### The design: a server that runs the app once per rerun

```
browser  <-- HTTP -->  scarlit run (server, file watcher)  -- runs per rerun -->  app.exe (the user's app)
```

1. `scarlit run examples/sales` builds the app with `blood build` and starts a server on `127.0.0.1:8501`.
2. The browser loads one page with a small built-in script, about 300 lines, hand-written, with no dependencies.
3. **Each tab keeps its own input values.** On every change it POSTs all its values, plus the button clicked if any.
   The server holds no per-tab state, so tabs can't affect each other.
4. The server runs `app.exe` with those values (7 ms to start). The app's `main` calls `scarlit.render()`,
   which runs the layer's `draw` once and prints the page description as JSON.
5. The server sends that JSON back. The script redraws the page without reloading, using `textContent`,
   never `innerHTML`, so all user text is escaped by design.
6. If `app.exe` crashes, times out or fails to build, the server shows its error on the page, readably, and keeps running.
7. Phase 3: when a tab asks for the version, the server looks at the app's folder, rebuilds to a new `.exe` name if a `.blood` file changed, and answers with a new version, so open tabs rerun.

Start by sending the whole page each time, as IDEA.md says. Each input's ID is built from its type and label.
A button's value is true only for the rerun its click caused.

**Trade-off:** each interaction starts a process (~10 ms) and redoes the app's work, such as reading the CSV. Streamlit also reruns
everything. Caching can come later if the demo shows it's needed.

**Alternative:** run the app inside the server (as prototyped). It's simpler, but a crash kills the server, and a supervisor
would be needed to restart it.

### Proposed file layout

```
scarlit/
  workspace.blood         members, grants, toolchain pinned to "0.0.25"
  package.lock
  scarlit/                the library app authors depend on
    package.blood
    ui.blood              Ui: what an app draws on
    inputs.blood          text_input, number_input, slider, dropdown, button; input IDs and duplicates
    outputs.blood         title, text, error, table, line_chart
    page.blood            Element and the JSON page description
    table.blood           Table, read_csv and the table helpers (over Blood's csv package)
    render.blood          scarlit.render(): runs draw once, prints JSON
    *_tests.blood
  cli/                    the `scarlit` command
    package.blood
    main.blood            `scarlit run <folder or .blood file> [--no-browser]`
    server.blood          page shell, POST /rerun, GET /version
    rerun.blood           runs one rerun as a child process
    watch.blood           noticing changed files
    builds.blood          building and rebuilding the app
    assets.blood          the built-in HTML, CSS and JS
    *_tests.blood
  examples/
    sales/                the demo: CSV, dropdown, table, line chart
    gallery/              Phase 2: every input and output on one page
  README.md  LICENSE  CLAUDE.md  IDEA.md  PLAN.md
```

### Dependencies

Only Blood's own `http`, `csv` and `html`, plus `std`. No third-party Blood packages, no JavaScript packages.

## Known risks found in Phase 0

| Risk | What to do |
|---|---|
| Rebuild is ~1.9 s, at the limit, and will grow with bigger apps | Measure again in Phase 3. Linux/macOS could use the compiler daemon. |
| Windows SDK on D: is an unusual setup | Document it. Keep CI on Linux, Blood's best-supported platform. |
| Windows locks a running `.exe` | Build each version to a new file name, delete old ones |
| `scarlit run app.blood` for a single file needs a `package.blood` around it | Phase 3: check whether Scarlit can generate one; otherwise `scarlit run DIR` |
| dreyri may grow into the same space | Check again before release |
| Blood changes daily | Pin `toolchain: "0.0.25"`, upgrade deliberately |

## Decisions (approved 2026-12-28)

1. **Design:** the app runs as a child process once per rerun.
2. **Chart:** drawn by the built-in page script as SVG, with no dependency.
3. **Phase 1 scope:** includes the `scarlit` server and the runner, not just the library.

## Phase 3 notes (2026-12-28)

- **No SSE and no `watch` package.** Each open tab asks `GET /version` four times a second. That request is when
  the server compares the app folder's file sizes and modification times with its last look. A changed `.blood`
  file means a rebuild, any changed file means a new version, and a new version makes the tab rerun with its
  own input values. SSE in `http` goes through its streaming internals, and `watch` needs FFI permission;
  polling is a few lines on each side and is tested on Blood's in-memory file system.
- **The server works on one thread.** A rebuild happens inside the `/version` request that noticed the change,
  so reruns wait for it. Nothing is shared between threads.
- **A new tab waits for its first `/version` answer before its first rerun**, so it never draws an out-of-date build.
- **Measured on this machine** (gallery example, headless Edge): save to updated page 2.2–2.3 s, of which
  Blood's rebuild is 1.8–2.2 s. A build error shows 1.4–1.6 s after the save. That is over the 2-second aim
  of Phase 0 because of the rebuild itself. Blood's compiler daemon would help, but it runs only on Linux and macOS.
- Errors on the page: a failed build shows Blood's own message with file, line and column. A crash shows
  Blood's trap message without the backtrace of memory addresses.

## Phase 5: v0.2.0 (approved 2026-12-29)

Bar and pie charts, the air dashboard example (its data file stays local), and ready-made `scarlit` downloads
built by `.github/workflows/release.yml` for Linux x86_64, macOS arm64 and Windows x86_64.

## Roadmap toward Streamlit (approved 2026-12-29)

Streamlit has about 150 functions; Scarlit v0.2.0 has 13. The aim is the part most Streamlit apps use, not
every function. Each phase ends with a working demo and waits for approval.

| Phase | Adds |
|---|---|
| 6. Layout and text | sidebar, columns, tabs, expander; header, subheader, markdown, caption, code, divider; metric tiles; success, info and warning boxes |
| 7. More inputs | checkbox, toggle, radio, multiselect, text area, decimal and range sliders, date input, download button, forms |
| 8. State and speed | `session_state` and `cache_data`. Measure whether to keep the app process running between reruns. |
| 9. Data and charts | sortable, scrollable data table; line, bar and area charts with several series; scatter; images; JSON |
| 10. Bigger features | multiple pages, file upload, dark mode, progress and spinner, chat elements (demo against a local model, not Blood's TLS) |
| 11. Launch | three polished demo apps, a GIF and video, a coverage table against Streamlit in the README |

## Phase 6 notes (2026-12-29)

- **Blocks are closures:** `ui.sidebar { ui => ... }`. Tested in a scratch package first. A block can set
  variables outside it and gives back its last line's value (`Ui.sidebar<R>(body: (mut Ui) -> R) -> R`).
- **A block cannot pass a failure out.** Blood refuses `?` inside a closure whose caller forwards its failures
  ("cannot be caught exhaustively"). Apps load data before the blocks; the air example shows how.
- **The page is a tree:** a block is an `Element` with `children`. A block collects what its body draws by
  setting the page aside, running the body, and putting the page back with the block added.
- **Misplaced blocks** (a column outside columns, a tab outside tabs, a sidebar inside a block) still run,
  so their inputs give values, but show an error in their place.
- **Markdown** is drawn by the page script with `textContent` only: HTML stays text, and only http, https and
  mailto links become links.
- **Tabs and expanders keep their state in the page:** the chosen tab (by name) and an open expander stay
  as they are when the page reruns.

## Phase 7 notes (2026-12-29)

- **Values travel as text**, as before: a checkbox sends `true`/`false`, a multiselect a JSON list, a range
  slider `low,high`, a date `YYYY-MM-DD`. Anything that does not parse gives the input's starting value.
- **Today comes from the browser.** The page sends the reader's date with every rerun (`Input.today`), so
  `ui.date_input` can start at today without the library needing Blood's clock: it keeps its three capabilities.
- **Forms hold values in the page.** An input inside a `.sc-form` keeps its new value on the form instead of
  sending it, and the page leaves that input as the reader set it. The submit button copies the held values
  into the tab's values and reruns once, with itself as `clicked`.
- **Download buttons make the file in the page** from the element's text, so they need no request and no rerun.
- **Shared helpers are plain `priv fn`s.** In Blood a `priv fn Ui.f` is only for its file, while a `priv fn f`
  is for its whole package, so `claim_id`, `tab_value`, `collect` and `misplaced` take `ui` as an argument.
- **Checked in a real browser:** a script drives headless Edge over its DevTools protocol through every new
  input on the gallery (18 checks), including that typing in a form does not rerun and that a download does not.

## Phase 8 notes (2026-12-29)

- **Measured first.** Each rerun started a new process: the hello app took about 50 ms per rerun, nearly
  all of it starting the program; the air dashboard took 229 ms (dev build), mostly reading air.csv again.
- **The app now stays running.** `scarlit run` starts it with `--worker`: it reads one rerun input per line
  on stdin and writes one page per line on stdout. A spike first checked that Blood can keep a child process
  in a layer (`Shared<Mutex<..>>` holding `Option<IoChild>`, taken out with `std.mem.take` and released with
  `release_mutex_with` when the server stops). Reruns of the hello app now take 1-2 ms.
- **Still isolated.** A crash or a rerun over 10 seconds stops only the app: the page shows why, and the next
  rerun starts it again. The app is started again after a rebuild and after any file change in its folder,
  and it exits by itself when the server stops, because its stdin closes. Its stderr, and any stdout line
  that is not the page, go to the terminal.
- **Apps built with Scarlit 0.2** do not know `--worker`; Scarlit sees that and runs them once per rerun.
- **Caching is a layer `let`.** It runs once when the app starts, and the app restarts when its files change,
  which is what Streamlit's `cache_data` is mostly used for. The air dashboard reads air.csv this way and
  went from 229 ms to 22 ms per rerun. Blood has no type-erased values, so a keyed cache of any type inside
  the library is not possible without JSON round trips; an app that needs one can keep a `Shared<Mutex<Map>>`
  in its layer. A layer `let` needs a type and cannot use `??` directly: call a function that returns a value.
- **State is per tab and lives in the browser.** `ui.state`, `ui.set_state` and `ui.forget_state` keep JSON
  values in `Page.state`; the page sends them back with the next rerun (`Input.state`). So state survives
  rebuilds and app restarts, tabs never see each other's, and the server stays stateless. A page that failed
  leaves the state as it was. A reload starts over, as in Streamlit.
- **Checked in a real browser:** the gallery's click counter and to-do list (11 checks), including state
  surviving a rebuild in the middle of the run and a reload starting fresh. By hand on a test app: a crash,
  recovery, a timeout, a data file change and debug output.

## Phase 9 notes (2026-12-29)

- **Several series are one more field.** `Element.series` holds `Series { name, values }`; a chart of one
  series still sends `values`, so the single-series charts and their JSON did not change. The page draws
  every line, area and bar chart from the same code. One series takes the accent colour; several take the
  8 palette colours in order (the pie chart's, now CSS variables), get a legend, and lines of 2 to 4 series
  are also named at their ends, nudged apart so names never overlap.
- **Charts got real axes:** round ticks (1, 2 or 5 times a power of ten) with light grid lines. Hovering a
  line or area chart shows a guide line and every series' value at that label.
- **Stacked charts refuse negative values** with an error, because a stack with negative parts misleads.
- **The data table sorts and scrolls in the page**, without a rerun: up, down, then back as given. A column
  is numbers when every cell that is not blank reads as one; text sorts with "a2" before "a10". The order
  stays when the page reruns.
- **Images travel inside the page** as `data:` URLs, read by the library (it already has `Fs`), so the
  server serves no files. The page shows only `https:`/`http:` links and `data:image/...` URLs. SVG is safe
  in an `<img>`: it cannot run scripts there.
- **JSON is a folding tree**, built with `textContent` only. It is redrawn only when the JSON changes, so
  what the reader folded stays folded.
- **Blood:** `omit_empty` works only on text, lists, maps and `Option`, so the new flags and sizes are
  `Option<bool>` and `Option<i64>`, set only when used.
- **Checked in a real browser:** 21 checks on the gallery's new section, including sorting, a sort that
  survives a rerun, the image loading, and no script errors.

## Phase 10 notes (2026-12-29)

- **Pages are one value in the tab, kept in the address bar.** `ui.navigation(pages)` returns the page's
  name; the page script keeps it in `location.hash`, so Back and bookmarks work, and a change of hash is
  what reruns. An unknown page falls back to the first. It belongs at the top of `draw`, not in a block,
  because the page script draws it at the top of the sidebar.
- **Uploads go to their own route.** The page sends the file to `POST /upload` as `application/octet-stream`
  (like reruns as JSON, other websites cannot send that without asking first), at most 20 MB. The server
  saves it as `.scarlit/uploads/<FNV-1a hash of the bytes>.<extension>`: the reader's file name gives only
  the extension, lower-case letters and digits, so it cannot point anywhere else. The tab sends the app
  the saved path, and `file_uploader` accepts only paths shaped like that. The folder is emptied at each
  `scarlit run`, and it is hidden, so an upload does not restart the app. FNV is for names, not security.
- **Dark mode is chosen, not inverted.** Every colour in the page is a CSS variable. The dark set uses the
  palette's own dark steps, checked with the dataviz validator against `#191919`; the accent is `#e5534b`.
  The corner button cycles Auto, Dark and Light, kept in `localStorage`. The page also carries
  `<meta name="darkreader-lock">`: the Dark Reader extension (installed in this machine's Edge) was
  repainting our dark theme on top, so the progress fill and the page buttons lost their colours.
- **"Progress and spinner" became what the design allows.** The server's reactor answers one request at
  a time, and a rerun is one request, so the page cannot hear from the app in the middle of a rerun.
  So `ui.progress` is a bar drawn at its value, and the page itself shows "Running..." with a spinner when
  a rerun takes longer than 0.4 seconds. A bar that moves during one rerun, and chat answers that appear
  word by word, need the `http` package's Exchange model and the app sending more than one line per
  rerun. That is a bigger change, left for later.
- **Chat is two elements and the tab's state.** `chat_message(role, text)` shows Markdown; `chat_input`
  stays at the bottom of the page and returns the message only on the rerun its sending caused. The
  example talks to Ollama on `127.0.0.1:11434` over plain HTTP, with `http.ClientFetch` allowing HTTP and
  private addresses (`Client.Live` refuses both, rightly, for the open internet). No TLS is involved.
  A depending app must grant `http` the caps `Clock, Fs, Net, Process, Random, Scheduler`.
- **`--timeout <seconds>`** (1 to 3600) replaces the fixed 10 seconds, for apps that wait on a model.
- **The scatter chart shows at most 3 groups,** not 8: the validator's all-pairs check fails past 3 for
  colour-blind readers, since every dot can sit next to any other.
- **Checked in a real browser:** 17 checks on the chat example against a fake Ollama (the running sign,
  the whole conversation sent, a missing model explained, the theme kept after a reload) and 23 on the
  explorer (pages, Back, a bookmark, a real file upload, progress, the server refusing a form upload).

## Phase 11 notes (2026-12-29)

- **Two new demo apps.** `examples/dashboard` is a sales dashboard for a made-up bike shop. Its
  `sales.csv` comes from `tools/make-sales.mjs` with a fixed seed, and the app says the numbers are made up.
  `examples/loan` is a loan calculator with no data file, where the payment formula has a test against
  a known value (300,000 at 6% over 30 years is 1,798.65 a month). With `examples/chat`, these are the
  three demos. The chat app is not in the video: this machine has no local model, and showing a fake
  model's answers as AI would mislead.
- **What the demos showed was missing, and was fixed:**
  - `slider` and `decimal_slider` take `default:`. Without it they still start at `min`; the default's
    own default is the smallest number, which clamps to `min`, so there is no special case.
  - Chart numbers get thousands commas from 10,000 up. Below that they don't, so years stay "2025".
  - The sidebar stays in view while the page scrolls, and scrolls by itself when it is taller.
- **The video is recorded from the real apps.** `tools/demo-video/record.mjs` serves each app, opens a
  studio page in headless Edge (the app's code on the left, the app in a frame on the right), and drives it
  with real mouse events: a drawn cursor moves, then the real element under it is clicked or dragged.
  It writes the real edit to `dashboard.blood`, waits for the page to change, shows the measured time
  (1.4 to 1.7 s across runs), and puts the file back. Frames come from the screencast with their
  timestamps, so ffmpeg plays each for as long as it was on screen. Headless Edge throttles timers in a
  page it thinks is in the background, so the browser runs with background throttling off.
- **Framing is limited to this computer.** The page now sends
  `Content-Security-Policy: frame-ancestors 'self' http://127.0.0.1:* http://localhost:*`. Another website
  can no longer frame Scarlit and trick a click (clickjacking); the local studio still can.
- **Coverage against Streamlit:** 46 of about 115 commands in Streamlit's API reference (read on
  2026-12-29), with the table in the README. The two deeper differences are the rebuild after a code
  change, and no messages from the app in the middle of a rerun.

## Review after v0.3.0 (2026-12-29)

Every browser check from Phases 7 to 10 ran again against the new build and passed. The review found
and fixed:

- **Upload types:** `types: [".csv"]` or `["CSV"]` silently refused every file. Types are now made
  lowercase without dots (`scarlit.file_types`), and the page refuses a wrong type itself with a reason,
  instead of uploading it and showing nothing.
- **Upload errors named the stored file:** "Row 3 of .scarlit/uploads/e31a...csv". The new
  `file.read_csv()` names the reader's file. A tab open across a restart, whose upload was cleared,
  now gets "Could not read sales.csv. Upload it again."
- **The explorer's Remove** hid the file but kept showing its data; now it goes back to the sample.
- **Chart numbers clipped:** the thousands commas made "2,397,612" wider than the bar chart's fixed
  right margin, and "1,000,000" wider than the axis margin. Both margins now grow with their longest number.
- **The README's chat command** lacked `--timeout 120`, so a real model's first answer, which comes
  while the model loads, could pass the 10 second limit.
- **The v0.3.0 macOS build** was cancelled by GitHub because no macOS runner was free. A re-run of
  that job built it and attached it.

## v0.3.2: fixes from a new-user test (2026-12-29)

A run through the README on a fresh Ubuntu 24.04 (WSL) found three problems in Scarlit itself:

- **`--port <number>`** (1 to 65535, default 8501). Every app used 8501, so a second app failed. A busy
  port now says which `--port` to try next.
- **Charts in columns kept their text size.** A chart was drawn 640 wide and stretched to its box, so
  in a half-width column its labels shrank to half size. Charts are now drawn at their box's width, up
  to 640, so a chart across the page is unchanged. A `ResizeObserver` draws a chart again when its box
  changes width: a tab or an expander opening, the window resizing. Below 520 a pie's legend moves
  under it, and a bar chart's names take at most 40% of its width. The scatter chart's right margin
  now fits its last number, which could be cut off before.
- **A path that does not exist says so,** with the folder it looked in where the shell gives one
  (`PWD`, on Linux and macOS), instead of "there is no package.blood next to it".
