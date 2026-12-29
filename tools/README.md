# Tools

Scripts for the README's demo material and the logo. Scarlit itself does not run them.

| File | Does |
|---|---|
| `make-sales.mjs` | Writes the dashboard example's made-up `sales.csv`. The same seed always gives the same file. |
| `make-logo.mjs` | Draws the logo into `docs/logo.svg` and prints the `<link rel="icon">` line for the page in `cli/assets.blood`. Run it with `node tools/make-logo.mjs`. |
| `demo-video/record.mjs` | Records the demo video from the real apps: real clicks, a real edit and save, and the real rebuild. |
| `demo-video/studio.html` | The page the video is recorded in: the app's code on the left and the app on the right. |

## Recording the demo video

It needs Node 22 or newer, Microsoft Edge, ffmpeg, and a built `build/scarlit.exe`. It runs on Windows
(it stops the server with `taskkill`). Run it from a shell where `blood` can build apps:

```sh
node tools/demo-video/record.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" . rec
```

It serves `examples/dashboard` and then `examples/loan` on port 8501, drives a headless Edge, and saves
each part's frames in `rec/` with a `list.txt` of how long each frame shows. During the recording it
changes one line of `examples/dashboard/dashboard.blood` and puts it back at the end. The caption after
the edit shows the measured time from saving to the new page.

To make the video and the GIF:

```sh
cd rec
for s in 1-dashboard 2-loan 3-end; do
  t=$(awk '/^duration/{t+=$2} END{printf "%.3f", t}' $s/list.txt)
  (cd $s && ffmpeg -y -f concat -safe 0 -i list.txt -t $t -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" \
     -c:v libx264 -preset slow -crf 18 -movflags +faststart ../$s.mp4)
done
printf "file '1-dashboard.mp4'\nfile '2-loan.mp4'\nfile '3-end.mp4'\n" > join.txt
ffmpeg -y -f concat -safe 0 -i join.txt -c copy -movflags +faststart scarlit-demo.mp4
ffmpeg -y -i 1-dashboard.mp4 -vf "fps=12,scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -loop 0 demo.gif
```

The recording browser runs with a throwaway profile and with background throttling turned off, so
timers keep running while nobody is looking at the window.
