<div align="center">

<img src="docs/logo.svg" width="112" height="112" alt="The Scarlit logo: a pixel flame whose core is three rising bars">

# Scarlit

**Turn a short [Blood](https://github.com/anomalyco/blood) file into an interactive web app.**
Inputs, charts, tables, pages, file uploads and chat, with no HTML, CSS or JavaScript to write.

Scarlit is inspired by [Streamlit](https://streamlit.io), not affiliated with it.

[![CI](https://github.com/RazanTandan/scarlit/actions/workflows/ci.yml/badge.svg)](https://github.com/RazanTandan/scarlit/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/RazanTandan/scarlit)](https://github.com/RazanTandan/scarlit/releases/latest)
![Blood 0.0.25](https://img.shields.io/badge/Blood-0.0.25-c92a2a)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![BloodPkg](https://bloodpkg.org/badge/razantandan/scarlit.svg)](https://bloodpkg.org/pkg/razantandan/scarlit/)

[Quick start](#quick-start) · [Examples](#examples) · [Reference](docs/reference.md) · [Your own app](#use-it-in-your-own-project) · [How it works](#how-it-works)

![Editing a Scarlit dashboard: the page rebuilds and reruns by itself after a save](docs/demo.gif)

<sub>Filters rerun the page, and saving the file rebuilds it in under two seconds. [Watch the 45-second video](docs/scarlit-demo.mp4).</sub>

</div>

```blood
namespace sales

layer App: scarlit.App needs { std.sys.Fs } {
    fn draw(mut ui: scarlit.Ui) {
        ui.title("My Sales")
        try {
            let sales = scarlit.read_csv("sales.csv")?
            let area = ui.dropdown("Region", sales.distinct("Region")?)
            let measure = ui.dropdown("Chart", ["Revenue", "Orders"])
            let rows = sales.rows_where("Region", area)?

            ui.line_chart(rows.column("Month")?, rows.numbers(measure)?)
            ui.table(rows)
        } catch {
            scarlit.LoadError { message } => ui.error(message)
        }
    }
}
```

`draw` runs from top to bottom every time an input changes, and each input returns its current
value, so an app reads like a script. This is the core of [examples/sales/sales.blood](examples/sales/sales.blood);
a complete file also ends with the short `main` function shown in [Use it in your own project](#use-it-in-your-own-project).

## Quick start

Install [Blood 0.0.25](https://github.com/anomalyco/blood/tree/v0.0.25). Blood needs Clang 16 or newer on Linux
(on Ubuntu 24.04: `sudo apt install clang`) and the Xcode Command Line Tools on macOS. Then:

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/v0.0.25/tools/install/install.sh
sh install.sh --version 0.0.25
export PATH="$HOME/.blood/bin:$PATH"    # to keep it, add this line to ~/.bashrc (or ~/.zshrc on macOS)
```

On Windows, Blood is experimental: see [Blood's Windows guide](https://github.com/anomalyco/blood/blob/v0.0.25/docs/windows-bootstrap.md).

Then run the demo:

```sh
git clone https://github.com/RazanTandan/scarlit.git
cd scarlit
blood pkg fetch
blood run scarlit.cli.main -- run examples/sales
```

The first run compiles Scarlit, which can take a few minutes. Then your browser opens
http://127.0.0.1:8501/ (on WSL, open that address in your Windows browser). Change the title in
`ui.title("My Sales")` in [examples/sales/sales.blood](examples/sales/sales.blood) and save: the page
rebuilds in about two seconds and keeps your choices.

## Features

- **One command.** `scarlit run <app>` builds the app, opens the browser and serves the page.
- **Live reload.** Saving a `.blood` file rebuilds and reruns; saving a data file reruns.
- **Errors on the page.** Build errors and crashes show with their file and line, and the server keeps running.
- **State per tab.** Each browser tab keeps its own inputs and state, and survives a rebuild.
- **Testable.** `scarlit.draw_page` runs `draw` in an ordinary Blood `test`.
- **Safe by default.** Local only, and app text is always shown as text, never as HTML.
- **Light and dark** themes that follow the system, with a toggle.

## Examples

| [Dashboard](examples/dashboard/dashboard.blood) | [Loan calculator](examples/loan/loan.blood) | [Data explorer](examples/explorer/explorer.blood) |
|:---:|:---:|:---:|
| ![The dashboard example](docs/dashboard.png) | ![The loan calculator in dark mode](docs/loan.png) | ![The explorer example](docs/explorer.png) |
| Sidebar filters, metric tiles, tabs, a sortable table and a CSV download | Sliders that update payments and charts as you drag | Three pages: upload a CSV, browse it, check each column |

Also [chat](examples/chat/chat.blood) (a local language model through Ollama),
[gallery](examples/gallery/gallery.blood) (every component on one page) and
[hello](examples/hello/hello.blood) (one slider). Run any of them with
`blood run scarlit.cli.main -- run examples/<name>`.

## What's included

| Area | Calls |
|---|---|
| Inputs | `slider`, `decimal_slider`, `range_slider`, `dropdown`, `multiselect`, `radio`, `checkbox`, `toggle`, `text_input`, `text_area`, `number_input`, `date_input`, `button`, `download_button`, `file_uploader`, `chat_input` |
| Text | `title`, `header`, `subheader`, `text`, `markdown`, `caption`, `code`, `divider` |
| Data | `metric`, `table`, `data_table`, `json`, and `read_csv` with helpers to filter rows |
| Media and status | `image`, `progress`, `chat_message`, `success`, `info`, `warning`, `error` |
| Charts | `line_chart`, `area_chart`, `bar_chart`, `pie_chart`, `scatter_chart`, and multi-series line, area and bar charts |
| Layout | `sidebar`, `columns`, `tabs`, `expander`, `form` |
| App | `state`, `set_state`, `forget_state`, `navigation` for pages, and data loaded once when the app starts |

Every call, with examples, is in the **[reference](docs/reference.md)**. Scarlit covers 46 of about 115
Streamlit commands, the ones most apps use; the reference has the [full comparison](docs/reference.md#compared-with-streamlit).

## Use it in your own project

**1. Get the `scarlit` command** from the [latest release](https://github.com/RazanTandan/scarlit/releases/latest)
(Linux x86_64, macOS arm64, Windows x86_64). Check the download against its `.sha256` file, then unpack it
and put `scarlit` on your `PATH`:

```sh
sha256sum -c scarlit-linux-x86_64.tar.gz.sha256       # Linux
shasum -a 256 -c scarlit-macos-arm64.tar.gz.sha256     # macOS
Get-FileHash scarlit-windows-x86_64.zip                # Windows: compare with the .sha256 file
```

The programs are not signed: on macOS run `xattr -d com.apple.quarantine scarlit` once; on Windows,
SmartScreen may ask you to confirm. Or build it from this repository with
`blood build scarlit.cli.main --release -o scarlit`. Blood must be installed either way.

**2. Create an app** with a `package.blood`, and add the library pinned to a release:

```blood
Package {
    name: "hello"
    version: "0.1.0"
    entry: "hello.main"
}
```

```sh
blood pkg add github:RazanTandan/scarlit@v0.3.2 --path scarlit --caps Env,Fs,Stdio
```

Scarlit reads its command line (`Env`), writes the page to stdout (`Stdio`), and reads files when your
app asks it to (`Fs`).

**3. Write `hello.blood`:**

```blood
namespace hello

layer App: scarlit.App {
    fn draw(mut ui: scarlit.Ui) {
        let n = ui.slider("Pick a number", 0, 10)
        ui.text("You picked $n. Twice that is ${n * 2}.")
    }
}

pub fn main() -> u8 {
    provide { std.sys.Host, App } {
        scarlit.render()
    }
}
```

**4. Run it** with `scarlit run .`. Add `--port 8502` to run a second app beside the first,
`--no-browser` to skip opening a browser, or `--timeout 60` for reruns that need longer than the
default 10 seconds.

## How it works

```
browser tab  ──POST /rerun, GET /version──▶  scarlit run  ──one line per rerun──▶  your app (stays running)
             ◀──────── the page as JSON ────                ◀──── the page, one line ────
```

`scarlit run` builds your app with `blood build` and serves one page on `127.0.0.1:8501`. Each change
in the browser sends that tab's inputs and state; your app, which stays running between reruns,
runs `draw` and answers with the page as JSON, which a small built-in script draws. The app runs in
its own process, so a crash or a timeout ends one rerun and nothing else. The server keeps no
per-tab state. [More detail](docs/reference.md#how-it-works).

## Security

Scarlit is a local development tool, not a production server.

- It listens on `127.0.0.1` only, and answers only requests addressed to `127.0.0.1` or `localhost`, which blocks DNS rebinding.
- Reruns must be JSON and uploads `application/octet-stream`, which other websites cannot send without a CORS preflight.
- App text is set with `textContent`, never `innerHTML`, and only local pages may frame Scarlit.
- Uploads are capped at 20 MB and saved under content-derived names inside the app's `.scarlit/uploads` folder.
- It uses no TLS or cryptography: Blood's are not audited yet.

## Status

Scarlit is early, and Blood is pre-release, so expect changes. It supports Blood 0.0.25, pinned in
[workspace.blood](workspace.blood). CI runs `blood check` and `blood test` on Linux; it is tested by
hand on Windows 11, and macOS is untested. A save takes about 1.5 to 2.5 seconds to reach the page,
almost all of it Blood's build. Not yet possible: progress that moves during one rerun, and chat
answers streamed word by word.

## Development

```sh
blood check     # type-check everything
blood test      # run all tests
```

[scarlit/](scarlit/) is the library apps use, [cli/](cli/) is the `scarlit` command and its page
script, [examples/](examples/) holds the apps above, and [tools/](tools/) the scripts behind the demo
video and sample data. [PLAN.md](PLAN.md) records the design and the decisions behind it.

## License

[MIT](LICENSE)
