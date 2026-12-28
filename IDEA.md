# Scarlit: a Streamlit-style app builder for Blood

> Name: **Scarlit** (scarlet + Streamlit). Check that it is still free on GitHub before publishing. The README must say "inspired by Streamlit, not affiliated with it".

## Instructions for Claude Code

1. Read this whole file first. Then create a short `CLAUDE.md` that says:
   - read `IDEA.md`, and `PLAN.md` once it exists, at the start of every session
   - never start a phase without my approval
   - check Blood's docs instead of guessing syntax
2. **Do not write project code until I approve the plan.** Start with Phase 0, report what you found, and wait.
3. Stop at the end of every phase, show me what works, and wait for my approval.
4. Blood is new and changes every few days. Do not guess syntax or APIs from memory. Use, in this order:
   - `blood guide`, `blood guide std` and `blood guide <topic>` (language, ownership, effects, packages, testing)
   - https://github.com/anomalyco/blood (docs, examples and its Blood skill file)
   - https://blood-lang.org/llms.txt
5. Run `blood check` and `blood test` after each change.
6. If something here turns out to be impossible or a bad idea in Blood, say so and suggest an alternative.

## The idea

A Blood library and command that turn a short Blood file into an interactive web page. The app author writes no HTML, CSS or JavaScript.

Python has this already: Streamlit. We searched on 2026-12-28 and found no Blood version.

**Users:** Blood developers who want a dashboard, internal tool or demo without building a full website.

### What using it should feel like

This is pseudocode, not real Blood syntax. Phase 0 decides the real API.

```
title("My Sales")
month = dropdown("Pick a month", ["Jan", "Feb", "Mar"])
rows  = sales filtered by month
table(rows)
line_chart(rows)
```

The command should feel like `scarlit run app.blood`. Running it opens a local page. When the user picks another month, the table and chart update without a page reload.

## Version 1 scope

**Inputs:** text, number, slider, dropdown, button

**Outputs:** title/text, table, line chart

**Behaviour**
- One command starts the app on localhost.
- Changing an input updates the page.
- Each browser tab has its own state.
- An error in the app shows a readable message on the page and does not crash the server.

**Demo app:** load a CSV, filter it with a dropdown, show a table and a line chart.

**Not in version 1:** login, file uploads, multiple pages, themes, cloud hosting, custom components, database connections, other chart types.

## Suggested design (confirm in Phase 0)

1. The app is a function that runs from top to bottom.
2. Each input call returns its current value, or its default on the first run.
3. Each call also adds an element to a page description (a list or tree).
4. The server sends that description to the browser, where a small built-in script draws it.
5. When an input changes, the browser sends its ID and new value. The server reruns the function and sends the updated page.

Start by resending the whole page description on each change. Only send differences later if it is measurably slow.

**Input IDs:** build them from the input type and label. If two match, show a clear error asking for an explicit key.

**Buttons:** true only for the single rerun caused by the click.

## Phases

### Phase 0: Research and plan (no project code)

Throwaway experiments are fine. Answer these:

- [ ] Is Blood installed, which version, and does it work on my operating system? If it is not installed, show me the official install steps and ask before running them.
- [ ] Has anyone published something like this since 2026-12-28? Search GitHub and the awesome-blood lists.
- [ ] **How long does edit, rebuild and refresh take for a small app?** This is the biggest risk, because Blood is compiled and Streamlit's appeal is fast feedback. Aim for under 2 seconds.
- [ ] Should we use Anomaly's `blood-web` framework, or the `http` package with WebSockets? Compare them briefly and recommend one. Lean towards `http`: on 2026-12-28 the `blood-web` README called it experimental and said it may change entirely or be removed.
- [ ] Which existing packages can we reuse for CSV and charts?
- [ ] What does the real API look like? Show the sales example in Blood that compiles, even with stub functions.

**Deliver:** a short `PLAN.md` with the answers, a recommendation and the proposed file layout. **Then stop for my approval.**

### Phase 1: Smallest working loop

One text output and one slider. Moving the slider updates the text in the browser.

**Done when:** it works in two tabs at once without them affecting each other.

### Phase 2: All version 1 inputs and outputs

**Done when:** every input and output has a test and appears on one example page.

### Phase 3: Developer experience

- One command to run an app
- Automatic rebuild and refresh on save
- Readable errors on the page

**Done when:** editing the title in the demo and saving updates the browser with no manual step.

### Phase 4: Demo and release

- CSV demo app
- README with a short example, a screenshot or GIF, install steps and the supported Blood version
- MIT licence, unless I choose another
- CI running `blood check` and `blood test`

**Done when:** a new user can follow the README and run the demo in under 5 minutes.

## Quality and safety rules

- Listen on localhost only by default.
- Escape all user text before it reaches the page.
- Do not depend on Blood's TLS or cryptography for security. They are unaudited.
- Pin the Blood version and dependency versions.
- Keep dependencies few, and explain each new one.
- Keep functions small and names clear. I want to understand and explain this code.

## Known risks

| Risk | What to do |
|---|---|
| Rebuilds are too slow | Measure in Phase 0, before anything else is built |
| Blood updates break the project | Pin the version and upgrade deliberately |
| The top-to-bottom style fits badly with Blood's ownership or effects | Prove the API compiles in Phase 0 |
| Someone releases the same tool first | Check again in Phase 0 and before release |
| Demand is a guess based on Streamlit's popularity | Share the Phase 1 demo early and ask Blood users for feedback |

## First message to use

> Read IDEA.md. Create CLAUDE.md as it describes, then do Phase 0 only: answer the questions, write PLAN.md, and stop for my approval.
