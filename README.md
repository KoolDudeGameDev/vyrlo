# Vyrlo

Vyrlo turns long videos and streams (YouTube, Twitch, Kick or a file) into ready-to-post Shorts on your own
Windows PC: it transcribes, finds the moments, frames faces, adds captions and renders, with no account needed.

This is the private source repository. Clippers don't use it: they install Vyrlo from the
`Vyrlo-Setup-<version>.exe` on the public releases page, which sets up everything by itself.

## Run from source (developers)

Requirements on PATH: Node.js 20.19+ (24 LTS recommended), [uv](https://docs.astral.sh/uv/) (or Python 3.11–3.13),
a **full** FFmpeg build with the `libass` filter, and Git.

```powershell
npm ci --cache .cache/npm
npm run setup          # Python workers in .venv (faster-whisper, yt-dlp), a check of everything, then face tools
                       # (MediaPipe: face tracking, Cam Split, thumbnails; npm run setup:faces reruns just those)
npm run build          # the web app
npm start              # http://localhost:5173
```

`npm run dev` runs the server and Vite with hot reload. `npm test` and `npm run lint` must pass before a commit.

Everything Vyrlo writes stays inside this folder: `work/` (projects), `.cache/` (models, downloads, temp files),
`.venv/` (Python) and `.env` (optional AI keys, see `.env.example`).

## Build the installer

```powershell
winget install JRSoftware.InnoSetup   # once
npm run build:installer               # dist\Vyrlo-Setup-<version>.exe
```

The installer bundles portable Node, FFmpeg and uv under `runtime\`, then installs the Python workers, face
tracking, NVIDIA GPU speech (when the PC has a capable card) and the speech models.

## Release

Bump `version` in `package.json`, commit, then push a tag `v<version>`. The release workflow builds the installer
and publishes it on the public releases repo, where Vyrlo's in-app updater finds it.

## More

- [docs/YOUTUBE-SETUP.md](docs/YOUTUBE-SETUP.md): connect YouTube for posting
- [docs/AUTOMATION.md](docs/AUTOMATION.md): automation recipes
- [docs/EDIT-CONTRACT.md](docs/EDIT-CONTRACT.md): how clip edits are stored

## License

Copyright (c) 2026 KoolDudeDev. All rights reserved; use is covered by the terms in [LICENSE](LICENSE). Vyrlo began as OpenClip (MIT), and that notice and the third-party components are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Privacy: [PRIVACY.md](PRIVACY.md).
