<p align="center">
  <img src="docs/images/banner.png" alt="Vyrlo: long streams in, ready-to-post Shorts out" width="100%">
</p>

<p align="center">
  <img alt="Windows 10 and 11" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?logo=windows&logoColor=white">
  <img alt="Runs locally" src="https://img.shields.io/badge/runs-locally-F2C230">
  <img alt="NVIDIA GPU optional" src="https://img.shields.io/badge/NVIDIA%20GPU-optional-76B900?logo=nvidia&logoColor=white">
  <img alt="License: all rights reserved" src="https://img.shields.io/badge/license-all%20rights%20reserved-454A50">
</p>

<p align="center">
  <a href="https://github.com/KoolDudeGameDev/vyrlo-releases/releases/latest"><b>Download for Windows</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#run-from-source">Run from source</a>
</p>

Vyrlo turns long videos and streams into ready-to-post Shorts on your own Windows PC. Paste a YouTube, Twitch or
Kick link (or drop a file), and it transcribes, finds the moments worth clipping, frames faces, adds captions and
renders. It needs no account and charges no per-minute fees.

## Features

- **Any source.** YouTube, Twitch and Kick links, or a video file up to 4 GB. Automation can also wait for a channel
  to go live and clip the stream as it records.
- **Finds the moments.** Speech is transcribed on your PC (on an NVIDIA GPU when you have one). Vyrlo then picks the
  clips with the best setup and payoff. AI titles, hooks and moment picking are optional and use your own free
  Gemini or Groq key.
- **Edits them for you.** 18 edit templates, face framing and a camera-plus-gameplay split, animated captions,
  on-screen hooks, and caption translation.
- **Fine-tune anything.** The clip editor trims on words and adds effects. The Video cutter builds a clip by hand
  from any parts of the stream, in 9:16 or 16:9.
- **Post from one place.** A posting calendar with YouTube upload and scheduling, export for TikTok, plus stream
  summaries and countdown compilations.
- **Private by default.** Everything runs and stays on your computer. Nothing leaves it unless you post it (see
  [PRIVACY.md](PRIVACY.md)).

## Screenshots

<p align="center">
  <img src="docs/images/project.png" alt="A project: its clips, the player and the hook and title inspector" width="100%">
</p>

| New project | Clip editor |
| --- | --- |
| <img src="docs/images/new-project.png" alt="New project: paste a link, pick the shape, kind and template"> | <img src="docs/images/clip-editor.png" alt="Clip editor: trim, captions, hook and effects"> |
| **Posting** | **Automation** |
| <img src="docs/images/posting.png" alt="Posting: drafts and schedules for YouTube"> | <img src="docs/images/workflow-builder.png" alt="Workflow builder: source, editing and posting for an automation"> |

## Install

1. Download `Vyrlo-Setup-<version>.exe` from the
   [latest release](https://github.com/KoolDudeGameDev/vyrlo-releases/releases/latest).
2. Run it. The installer sets everything up by itself: the speech models, face tracking, and GPU speech when your
   PC has a capable NVIDIA card.
3. Open Vyrlo from the desktop shortcut. It runs in your browser, and it offers each new version with **Update now**.

**Needs:** Windows 10 (version 1809 or later) or Windows 11, 64-bit. An NVIDIA GPU with 4 GB or more makes
transcription faster, but it isn't required.

## How it works

```text
link or file → download (yt-dlp) → transcribe (faster-whisper) → pick moments
             → frame faces (MediaPipe) → captions and render (FFmpeg + libass) → post
```

A Node.js (Express) server runs the job pipeline. Python workers do the speech, face and download work, and a React
app is the interface at `localhost`.

## Run from source

You need these on your PATH: Node.js 20.19+ (24 LTS recommended), [uv](https://docs.astral.sh/uv/) (or Python
3.11–3.13), a **full** FFmpeg build with the `libass` filter, and Git.

```powershell
npm ci --cache .cache/npm
npm run setup          # Python workers in .venv (faster-whisper, yt-dlp), a check of everything, then face tools
                       # (MediaPipe: face tracking, Cam Split, thumbnails; npm run setup:faces reruns just those)
npm run build          # the web app
npm start              # http://localhost:5173
```

`npm run dev` runs the server and Vite with hot reload. `npm test` and `npm run lint` must pass before a commit.

Everything Vyrlo writes stays inside its folder: `work/` (projects), `.cache/` (models, downloads, temp files),
`.venv/` (Python) and `.env` (optional AI keys; see `.env.example`). None of them is committed.

### Build the installer

```powershell
winget install JRSoftware.InnoSetup   # once
npm run build:installer               # dist\Vyrlo-Setup-<version>.exe
```

The installer bundles portable Node, FFmpeg and uv under `runtime\`, then installs the Python workers, face
tracking, NVIDIA GPU speech (when the PC has a capable card) and the speech models.

### Release

Bump `version` in `package.json`, commit, then push a tag `v<version>`. The release workflow builds the installer and
publishes it on the [releases repo](https://github.com/KoolDudeGameDev/vyrlo-releases), where the in-app updater
finds it.

## Docs

- [Connect YouTube for posting](docs/YOUTUBE-SETUP.md)
- [Automation recipes](docs/AUTOMATION.md)
- [How clip edits are stored](docs/EDIT-CONTRACT.md)

## License

Copyright (c) 2026 KoolDudeDev. All rights reserved; use is covered by the terms in [LICENSE](LICENSE). Some code and
components are used under their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Privacy:
[PRIVACY.md](PRIVACY.md).

If Vyrlo saves you time, you can [buy me a coffee](https://ko-fi.com/kooldudedev).
