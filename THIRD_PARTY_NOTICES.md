# Third-party notices

Vyrlo itself is covered by the licence terms in `LICENSE`. The components below keep their own licences, which this file does not replace; nothing in Vyrlo's terms limits the rights they give you.

## Portions of Vyrlo's source code

Portions of Vyrlo's source code are used under the MIT License:

```text
MIT License

Copyright (c) 2026 Jaspher Tampos (Jaspher19) and contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Components
The Windows installer (`Vyrlo-Setup-<version>.exe`) bundles the executables listed under "Bundled in the installer", each with its licence file under `runtime\` in the install folder; everything else is installed or downloaded by setup and keeps its own licence.

### Bundled in the installer

| Component | License / source | Use |
| --- | --- | --- |
| FFmpeg / ffprobe 9.0.2, "full" build by Gyan Doshi | [GPL-3.0](https://www.gyan.dev/ffmpeg/builds/) (licence text in `runtime\ffmpeg\LICENSE`) | Video and audio processing. Unmodified binaries from [GyanD/codexffmpeg 9.0.2](https://github.com/GyanD/codexffmpeg/releases/tag/9.0.2). Source: FFmpeg 9.0.2 is attached to every Vyrlo release as `ffmpeg-9.0.2.tar.xz` on <https://github.com/KoolDudeGameDev/vyrlo-releases/releases> (also at <https://ffmpeg.org/releases/>); the build's configuration and library list are documented at <https://www.gyan.dev/ffmpeg/builds/>. |
| libass | [ISC](https://github.com/libass/libass) | Subtitle rendering, built into the bundled FFmpeg. |
| Node.js 24 | [MIT and bundled third-party notices](https://github.com/nodejs/node/blob/main/LICENSE) (`runtime\node\LICENSE`) | Runs the Vyrlo server and setup. |
| uv | [MIT or Apache-2.0](https://github.com/astral-sh/uv) (`runtime\uv\LICENSE-MIT`, `LICENSE-APACHE`) | Installs Python and the Python packages. |
| Microsoft Visual C++ Redistributable | [Microsoft software license terms](https://visualstudio.microsoft.com/license-terms/) | Installed only when Windows' copy is too old for the speech engine. |

### Installed or downloaded by setup

| Component | License / source | Use |
| --- | --- | --- |
| Python 3.12 (python-build-standalone) | [PSF License](https://docs.python.org/3/license.html) | Downloaded by uv into `.cache\python`. |
| NVIDIA cuBLAS and cuDNN | [NVIDIA software license](https://docs.nvidia.com/cuda/eula/) | Downloaded only on PCs with a capable NVIDIA card, for speech on the graphics card. |
| faster-whisper | [MIT](https://github.com/SYSTRAN/faster-whisper/blob/master/LICENSE) | Local speech recognition. |
| CTranslate2 | [MIT](https://github.com/OpenNMT/CTranslate2/blob/master/LICENSE) | Inference runtime. |
| Whisper models | [MIT](https://github.com/openai/whisper/blob/main/LICENSE) | Downloaded on demand via faster-whisper; not bundled. |
| yt-dlp | [Unlicense](https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE) | Public video extraction. Python distribution used here. |
| curl_cffi | [MIT](https://github.com/lexiforest/curl_cffi/blob/main/LICENSE) | yt-dlp's browser-compatible requests, needed for Kick. Bundles curl (curl license) and BoringSSL (ISC/OpenSSL-style); their notices ship with the wheel. |
| yt-dlp-ejs | [Unlicense AND MIT AND ISC](https://github.com/yt-dlp/ejs) | JavaScript challenge support; transitive components retain their notices. |
| PyAV | [BSD-3-Clause](https://github.com/PyAV-Org/PyAV/blob/main/LICENSE.txt) | faster-whisper dependency. Its binary wheels can include FFmpeg libraries with their own notices. |
| MediaPipe | [Apache-2.0](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE) | Optional sampled face detection. |
| BlazeFace short-range weights | Apache-2.0, [Google model card](https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20(Short%20Range).pdf) | Optional download by `setup:faces`; no identity recognition. |
| Face Landmarker and Selfie Segmenter weights | Apache-2.0 ([MediaPipe models](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)) | Optional download by `setup:faces`; automatic thumbnails score expressions and cut the streamer out. No identity recognition. |
| opencv-contrib-python | [Apache-2.0 and bundled third-party notices](https://github.com/opencv/opencv-python/blob/4.x/LICENSE.txt) | Sampled frame decoding. |
| NumPy | [BSD-3-Clause](https://numpy.org/doc/stable/license.html) | Canonical audio samples and image arrays. |
| Express, multer, archiver | MIT | Local API, multipart upload and ZIP generation. See installed package LICENSE files. |
| React / React DOM | [MIT](https://github.com/facebook/react/blob/main/LICENSE) | Browser UI. |
| dotenv | BSD-2-Clause | Optional local environment configuration. |
| Lucide | [ISC](https://lucide.dev/license) | UI icons. |
| Vite / React plugin | MIT | Build tooling. |
| TypeScript / Playwright | Apache-2.0 | Type checking and local browser verification. |

Bundled fonts: **Work Sans** (Wei Huang and contributors) and **Red Hat Mono** (Red Hat and contributors) under SIL Open Font License 1.1. Full font notices accompany the fonts in `assets/fonts/` and `web/public/fonts/`. They were copied from existing installed font assets; no reference-kit application code was copied.

The project does not bundle non-commercial model weights, MusicGen, downloaded YouTube media, user music or API keys; the only bundled executables are those listed above. Optional APIs have separate service terms and charges.

Additional bundled fonts for edit templates: **Anton** (Copyright 2020 The Anton Project Authors) and **Barlow Condensed Bold** (Copyright 2017 The Barlow Project Authors), both SIL Open Font License 1.1. Downloaded from the official [Anton](https://github.com/google/fonts/tree/main/ofl/anton) and [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) Google Fonts directories. Full OFL notices accompany server and browser copies. No vendor template projects, third-party videos or branding were copied; template demos use original graphics and synthetic audio.

Interface font: **Plus Jakarta Sans** variable (Copyright 2020 The Plus Jakarta Sans Project Authors), SIL Open Font License 1.1, from the official [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/plusjakartasans) (SHA-256 89b3fb38aa0d275d7a731d0d817a4f1622b316b4d7fbdedcf02ee9099ff68bc8). The OFL notice is `web/public/fonts/PlusJakartaSans-OFL.txt`.

Interface fonts for the comic theme: **Bangers** (Copyright 2010 The Bangers Project Authors) and **Comic Neue** Regular/Bold (Copyright 2014 The Comic Neue Project Authors), both SIL Open Font License 1.1, downloaded from the official [Bangers](https://github.com/google/fonts/tree/main/ofl/bangers) and [Comic Neue](https://github.com/google/fonts/tree/main/ofl/comicneue) Google Fonts directories. Their OFL notices are in `web/public/fonts/`.

Sound accents in `assets/sfx/` (6 soft pops, 6 impact hits): **"100 CC0 SFX"** and **"50 CC0 retro / synth SFX"** by rubberduck on OpenGameArt ([pack 1](https://opengameart.org/content/100-cc0-sfx), [pack 2](https://opengameart.org/content/50-cc0-retro-synth-sfx)), CC0 1.0 public-domain dedication. Converted to 48 kHz mono and peak-normalised; details in `assets/sfx/LICENSE.txt`.

Burned-in title font: **Montserrat** Black and ExtraBold (Copyright 2011 The Montserrat Project Authors), SIL Open Font License 1.1, downloaded from the official [Montserrat repository](https://github.com/JulietaUla/Montserrat). The OFL notice is `assets/fonts/Montserrat-OFL.txt`.

Glow Card caption font: **Luckiest Guy** (Copyright 2010 Brian J. Bonislawsky DBA Astigmatic), Apache License 2.0, downloaded from the official [Google Fonts repository](https://github.com/google/fonts/tree/main/apache/luckiestguy) (SHA-256 cfbdd68a039f92df51cf3721506af6242e64594c6325fe0bedbeff3fe385d980). The license accompanies the font as `assets/fonts/LuckiestGuy-LICENSE.txt` and `web/public/fonts/LuckiestGuy-LICENSE.txt`. The Glow Card frame art (`assets/overlays/`) is original, drawn by `scripts/make-cam-card.py`.

