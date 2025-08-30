# SnapRecord

Minimal console-based screen recorder using Bun + ffmpeg.

## Requirements

- Bun >= 1.0
- ffmpeg available on PATH
  - Windows: install a static build and add `ffmpeg.exe` to PATH (e.g., from gyan.dev).

## Install

```bash
bun install
```

(No dependencies required.)

## Run

```bash
bun start
```

## Features

- Interactive CLI with clear commands and a simple menu
- Adjust recording settings: framerate, preset, CRF
- Change storage path for recordings
- Random recording names with automatic collision avoidance
- Screen capture on Windows via `gdigrab`
- Graceful stop: press `q` while recording

## Notes

- Default storage path: `recordings/` in the current working directory.
- Output format: MP4 (H.264, `yuv420p`).
- If `ffmpeg` is missing, SnapRecord will prompt you to install it.
