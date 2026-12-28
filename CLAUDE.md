# Scarlit — notes for Claude Code

- At the start of every session, read `IDEA.md`, and `PLAN.md` once it exists.
- Never start a phase without the user's approval. Stop at the end of each phase, show what works, and wait.
- Blood is new and changes often. Check Blood's docs instead of guessing syntax or APIs, in this order:
  1. `blood guide`, `blood guide std`, `blood guide <topic>`
  2. https://github.com/anomalyco/blood (docs, examples, Blood skill file)
  3. https://blood-lang.org/llms.txt
- Run `blood check` and `blood test` after each change.
- On this machine, run `. D:\WinSDK\blood-env.ps1` in each PowerShell session before using Blood. It points Blood at
  LLVM and at the Windows SDK unpacked on D: (see PLAN.md, section 1). Native builds and tests fail without it.
