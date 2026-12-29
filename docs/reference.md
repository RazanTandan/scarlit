# Scarlit reference

Everything an app can call, with examples. For installing and a first app, see the [README](../README.md).

- [Inputs](#inputs) · [Outputs](#outputs) · [Charts](#charts) · [Data](#data)
- [Layout](#layout) · [State](#state) · [Loading data once](#loading-data-once) · [Pages](#pages) · [Uploads](#uploads) · [Chat](#chat)
- [The scarlit command](#the-scarlit-command) · [Compared with Streamlit](#compared-with-streamlit) · [How it works](#how-it-works)

`draw` runs from top to bottom every time an input changes. Each input returns its current value,
so the code reads like a script. [examples/gallery](../examples/gallery/gallery.blood) shows every
input and output on one page.

## Inputs

| Call | Returns |
|---|---|
| `ui.text_input("Name", default: "Ada")` | `str` |
| `ui.number_input("Price", default: 2.5)` | `f64` |
| `ui.slider("Years", 5, 40, default: 25)` | `i64`, starting at `default:` or the minimum |
| `ui.dropdown("Region", ["North", "South"])` | `str`, starting at the first choice |
| `ui.button("Save")` | `bool`: `true` only on the rerun its click caused |
| `ui.checkbox("Show dots")`, `ui.toggle("Dark")` | `bool`, starting at `default:` (false) |
| `ui.radio("Size", ["S", "M", "L"])` | `str`, starting at the first choice |
| `ui.multiselect("Cities", cities, default: ["Oslo"])` | `Vec<str>` in the order of the choices, starting at `default:` (none) |
| `ui.text_area("Notes")` | `str`, for several lines |
| `ui.decimal_slider("Rate", 0.0, 12.0, step: 0.05, default: 5.5)` | `f64`, starting at `default:` or the minimum |
| `ui.range_slider("Years", 2022, 2026)` | `(i64, i64)`: the low and high ends, starting at the whole range |
| `ui.date_input("Day", min: "2025-01-01")` | `str` as `YYYY-MM-DD`, starting at `default:` or today |
| `ui.download_button("Download", data, "report.csv")` | Nothing: saves `data` as a file, without a rerun |
| `ui.file_uploader("A CSV file", types: ["csv"])` | `Option<scarlit.UploadedFile>`: the file's `name`, `size`, and the `path` to read it from |
| `ui.chat_input("Ask something")` | `Option<str>`: the message, on the rerun its sending caused |

Every input takes `key:` too, to tell apart two inputs with the same label.

## Outputs

| Call | Shows |
|---|---|
| `ui.title(text)`, `ui.text(text)` | A heading, a paragraph |
| `ui.header(text)`, `ui.subheader(text)` | Smaller headings, for sections |
| `ui.caption(text)` | Small, quiet text, for notes and sources |
| `ui.markdown(text)` | Headings, lists, **bold**, *italic*, `code`, code blocks, quotes and links. HTML stays text |
| `ui.code(text)` | Code in a box with a Copy button |
| `ui.divider()` | A line across the page |
| `ui.metric("Orders", "1,204", delta: "+12")` | A number in large type, with an arrow for the change. Add `lower_is_better: true` when a fall is good news |
| `ui.success(message)`, `ui.info(message)`, `ui.warning(message)` | A message in a green, blue or yellow box |
| `ui.error(message)` | A message in a red box |
| `ui.table(table)` | A `scarlit.Table` of columns and rows |
| `ui.data_table(table, height: 400)` | A table the reader sorts by clicking a column's name, scrolling past `height` pixels. Number columns sort as numbers |
| `ui.image("photo.png", caption: "...", width: 300)` | A PNG, JPEG, GIF, WebP or SVG file from the app's folder (up to 10 MB), or an `https://` link |
| `ui.json(value)`, `ui.json_text(text)` | Any `@derive(std.Json)` value, or JSON text, as a tree that folds. `expanded: false` starts it folded |
| `ui.progress(0.4, text: "4 of 10 done")` | A bar filled to a fraction from 0 to 1, with words under it |
| `ui.chat_message("user", text)` | One chat message as Markdown, marked "You" for `"user"` and "AI" for `"assistant"` |

## Charts

| Call | Shows |
|---|---|
| `ui.line_chart(labels, values)` | One point per value, labelled along the bottom |
| `ui.area_chart(labels, values)` | The same, with the area under the line filled |
| `ui.bar_chart(labels, values)` | One horizontal bar per value, named on the left, in the order given |
| `ui.pie_chart(labels, values)` | One slice per value (at most 8, none negative), with a legend of values and shares |
| `ui.line_chart_series(labels, series)` | One line per `scarlit.Series { name, values }`, named in a legend and at the lines' ends |
| `ui.area_chart_series(labels, series)` | The series stacked, so the top edge is their total |
| `ui.bar_chart_series(labels, series, stacked: true)` | One bar per series for each label, side by side or stacked |
| `ui.scatter_chart(x, y, x_title: "Rain", y_title: "AQI", groups: cities)` | One dot per point, coloured by group when `groups:` names one per point |

A chart shows at most 8 series, and a scatter chart at most 3 groups, each in its own colour from a
palette that stays easy to tell apart for colour-blind readers. Past 3 groups, the dots of a scatter
chart get hard to tell apart, so join the rest into "Other" or draw a chart per group. Hovering a chart shows its values. A chart given numbers that do
not fit, such as a series one value short, shows an error that says what to fix.

## Data

| Call | Does |
|---|---|
| `scarlit.read_csv("sales.csv")` | Reads a CSV file into a `Table`; its first line names the columns |
| `table.column(name)`, `table.numbers(name)` | One column, as text or as numbers |
| `table.rows_where(name, value)` | The rows whose cell in that column is `value` |
| `table.distinct(name)` | Each different value in a column, for a dropdown |
| `file.read_csv()` | Reads a CSV file from `ui.file_uploader` into a `Table` |

The data helpers fail with one error type, `scarlit.LoadError`, whose message is written to be shown
with `ui.error`. Two inputs with the same label show an error on the page that asks you to give one of
them a key: `ui.slider("Size", 0, 10, key: "size-2")`.

## Layout

Blocks place what you draw inside them. Inputs work in them as anywhere else, and a block gives
back what its last line gives:

```blood
let city = ui.sidebar { ui => ui.dropdown("City", cities) }

ui.columns { ui =>
    ui.column { ui => ui.metric("Average", "94.2", delta: "-3.1", lower_is_better: true) }
    ui.column { ui => ui.metric("Worst day", "362.6") }
}

ui.tabs { ui =>
    ui.tab("Trend") { ui => ui.line_chart(months, averages) }
    ui.tab("Ranking") { ui => ui.bar_chart(cities, averages) }
}

ui.expander("Show the table") { ui => ui.table(rows) }
```

| Block | Does |
|---|---|
| `ui.sidebar { ui => ... }` | A panel beside the page, for filters. On a narrow screen it moves above the page |
| `ui.columns { ui => ui.column { ... } ui.column { ... } }` | Columns side by side, sharing the width equally |
| `ui.tabs { ui => ui.tab("Name") { ... } }` | One tab shown at a time. The reader's choice stays when the page reruns |
| `ui.expander("Label") { ui => ... }` | A box the reader opens and closes. It starts closed |
| `ui.form { ui => ... ui.form_submit_button("Send") }` | Inputs inside wait: nothing reruns until the reader clicks the submit button, which returns `true` on that rerun |

A block cannot pass a failure out with `?`. Load your data before the blocks, as
[examples/air](../examples/air/air.blood) does, or catch the failure inside the block.

## State

`draw` starts from the top on every rerun, so a plain `let` starts over each time. To keep a value
between reruns, such as a counter or a list the reader builds, keep it in the tab's state:

```blood
let clicks: i64 = ui.state("clicks", 0)        // 0 the first time
if ui.button("Count a click") {
    clicks = clicks + 1
    ui.set_state("clicks", clicks)
}
ui.text("Clicked $clicks times.")
```

| Call | Does |
|---|---|
| `ui.state(key, default)` | The value kept under `key`, or `default` if there is none yet |
| `ui.set_state(key, value)` | Keeps `value` for the next reruns. Later `ui.state` calls in this rerun see it too |
| `ui.forget_state(key)` | Forgets it, so `ui.state` gives the default again |

Any type with `@derive(std.Json)` can be kept: numbers, text, lists, your own structs. Each tab has its
own state. It lasts while the tab is open, also when you edit and rebuild the app, and starts over
when the tab is reloaded or closed.

## Loading data once

Your app keeps running between reruns, so a `let` in its layer runs once, when the app starts, and
`draw` reuses it on every rerun. Use it for anything slow to load:

```blood
layer App: scarlit.App needs { std.sys.Fs } {
    let sales: SalesFile = read_sales("sales.csv")      // once, not on every rerun

    fn draw(mut ui: scarlit.Ui) {
        match sales {
            .Ready { table } => ui.table(table)
            .Failed { message } => ui.error(message)
        }
    }
}
```

Scarlit starts the app again when any file in its folder changes, so a new `sales.csv` is read
without restarting anything. A layer's `let` needs a type, and a loader that can fail returns the
failure as a value, as `read_air` in [examples/air](../examples/air/air.blood) does. That dashboard
went from 229 ms to 22 ms per rerun.

## Pages

`ui.navigation` lists the pages in the sidebar and returns the one the reader is on. Draw that page,
for example with one function per page:

```blood
let page = ui.navigation(["Data", "Explore", "About"])
match page {
    "Data" => data_page(mut ui)
    "Explore" => explore_page(mut ui)
    _ => about_page(mut ui)
}
```

The page starts on the first one. The page's name is in the address bar, so Back works and a
bookmark opens the same page. Call `ui.navigation` once, at the top of `draw`, and keep what pages
share, such as an uploaded file, in the tab's state. [examples/explorer](../examples/explorer/explorer.blood)
has three pages, an upload and a progress bar.

## Uploads

`ui.file_uploader` gives back the file this tab uploaded, saved in the app's folder. Read a CSV with
`file.read_csv()`, whose errors name the file as the reader knows it, or any file from its `path`:

```blood
if ui.file_uploader("A CSV file", types: ["csv"]) is .Some(file) {
    let table = file.read_csv() catch {
        scarlit.LoadError { message } => {
            ui.error(message)
            return
        }
    }
    ui.text("${file.name}: ${table.rows.len()} rows")
}
```

A file can be up to 20 MB. Uploads are saved in the app's `.scarlit/uploads` folder, which Scarlit
empties each time `scarlit run` starts, so keep a copy of anything you need.

## Chat

Keep the messages in the tab's state, show them with `ui.chat_message`, and add to them when
`ui.chat_input` returns a message. The box stays at the bottom of the page: Enter sends, Shift+Enter
starts a new line.

```blood
let messages: Vec<Message> = ui.state("messages", [])
if ui.chat_input("Ask something") is .Some(question) {
    messages.push(Message { role: "user", content: question.clone() })
    messages.push(Message { role: "assistant", content: answer(messages) })
    ui.set_state("messages", messages)
}
for m in messages {
    ui.chat_message(m.role, m.content)
}
```

[examples/chat](../examples/chat/chat.blood) talks to a language model on your own computer through
[Ollama](https://ollama.com), at `127.0.0.1:11434`. With Ollama installed, run `ollama pull llama3.2`,
then `scarlit run examples/chat --timeout 120`: a model can take longer than the usual 10 seconds to
answer, above all the first time, while it loads. Without Ollama, the app says so and echoes what you write.

## The scarlit command

```sh
scarlit run .                    # the app in this folder
scarlit run path/to/hello.blood  # or one file
```

| Option | Does |
|---|---|
| `--port 8502` | Serves on another port than 8501, so two apps can run at once |
| `--no-browser` | Serves the page without opening a browser |
| `--timeout 60` | Lets a rerun take up to 60 seconds before it is stopped (the default is 10), for apps that wait on a language model or a slow file |

An app that reads files, with `read_csv` or `ui.image`, says so on its layer:
`layer App: scarlit.App needs { std.sys.Fs }`.

Apps are tested like any Blood code: `scarlit.draw_page(input)` runs `draw` in a Blood `test` and
gives back the page, as the tests at the end of each example show.

## Compared with Streamlit

Streamlit's API reference lists about 115 commands. Scarlit has 46 of them, the ones most apps use,
under the same names where it can (`ui.dropdown` is `st.selectbox`, `ui.data_table` is `st.dataframe`,
`ui.state` is `st.session_state`).

| Area | In Scarlit | Not yet |
|---|---|---|
| Text | `title`, `header`, `subheader`, `markdown`, `caption`, `code`, `text`, `divider` | `write`, `badge`, `latex`, `echo`, `help`; `html` and `iframe` on purpose: app text is never markup |
| Data | `data_table`, `table`, `metric`, `json` | `data_editor`, `column_config` |
| Charts | `line_chart`, `area_chart`, `bar_chart`, `scatter_chart`, each with several series, and `pie_chart` | `map`, and the Python charting libraries (Altair, Plotly, Matplotlib and others) |
| Inputs | `button`, `download_button`, `checkbox`, `toggle`, `radio`, `dropdown`, `multiselect`, `slider`, `decimal_slider`, `range_slider`, `number_input`, `text_input`, `text_area`, `date_input`, `file_uploader` | `time_input`, `datetime_input`, `select_slider`, `color_picker`, `pills`, `segmented_control`, `feedback`, `link_button`, `camera_input`, `audio_input` |
| Media | `image` | `audio`, `video`, `pdf`, `logo` |
| Layout | `sidebar`, `columns`, `tabs`, `expander`, `form` with `form_submit_button` | `container`, `empty`, `popover`, `dialog`, `grid` |
| Chat | `chat_message`, `chat_input` | `write_stream`: answers that appear word by word |
| Status | `success`, `info`, `warning`, `error`, `progress`; a "Running..." sign appears by itself | `spinner` you call, `status`, `toast`, `balloons` |
| Pages and state | `navigation`, `state` (`session_state`); a layer's `let` loads data once, like `cache_data` | `page_link`, `switch_page`, `query_params`, `rerun`, `fragment` |
| Testing | `scarlit.draw_page(input)` runs `draw` in a Blood `test`, like `AppTest` | |
| Other | Light and dark themes, a crash shown on the page with its line | `secrets`, `connection`, login, custom components, theme settings |

Counted from [docs.streamlit.io](https://docs.streamlit.io/develop/api-reference) on 2026-12-29. Two
differences go deeper than a missing command. A Scarlit app is compiled, so a code change takes a
rebuild of about two seconds instead of none. And the page cannot hear from the app in the middle of a
rerun yet, so there are no progress bars that move while one rerun works, and no streamed answers.

## How it works

```
browser tab  ──POST /rerun, GET /version──▶  scarlit run  ──one line per rerun──▶  your app (stays running)
             ◀──────── the page as JSON ────                ◀──── the page, one line ────
```

1. `scarlit run` builds your app with `blood build` and serves one page on `127.0.0.1:8501`.
2. The page's small built-in script sends this tab's input values and state with every change.
3. Scarlit passes them to your app, which keeps running between reruns. `draw` runs from top to
   bottom and the app answers with the page as JSON. The script draws it without reloading.
4. Your app runs in its own process, so a crash ends that rerun and the server keeps running: the
   page shows the app's error, and the next rerun starts the app again. A rerun that takes longer
   than 10 seconds (or `--timeout`) is stopped the same way.
5. The page asks for the app's version four times a second. That is when Scarlit looks at your files,
   rebuilds if a `.blood` file changed, and tells the tab to rerun. Any change in the app's folder
   starts the app again, so what it loaded once is loaded fresh.
6. What your app prints with `eprintln` shows in the terminal.

The server keeps no state for tabs: each tab holds its own input values and state and sends them
with every rerun, so tabs are independent by design.
