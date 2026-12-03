# Vyrlo privacy note

Vyrlo runs on your own computer. It has no account, no analytics and no tracking, and KoolDudeDev receives none of
your videos, projects, keys or usage.

## Where your data stays

Everything Vyrlo makes stays in its install folder: projects and videos in `work\`, downloaded models in `.cache\`,
and any API keys or app details you enter in `.env`. Uninstalling asks whether to keep or delete them.

## What Vyrlo connects to

| When | Where | What is sent |
| --- | --- | --- |
| Installing, and the first time a model is needed | Downloads of Python, its packages and the speech and face models (GitHub, PyPI, Hugging Face, Google storage; NVIDIA's libraries only on PCs with an NVIDIA card) | Ordinary download requests |
| Checking for updates | GitHub (`api.github.com`, `github.com`) | An ordinary request for the latest version |
| You paste a video or stream link | That site (YouTube, Twitch, Kick and others) | Ordinary requests to fetch the video |
| You connect YouTube, TikTok or Twitch | That service, through the app details you set up | What you choose to post or read, such as a clip and its title |
| You add an AI key (OpenAI, Anthropic, Google Gemini, Groq) | That AI service | Transcript text and clip details, to write titles and find moments |
| You use Ollama | Your own computer | Nothing leaves your PC |
| You use Buy me a coffee | Ko-fi in your browser, or GCash on your phone | Whatever you choose to give |

Each service handles what you send under its own privacy policy.

## Questions

Ask through the Vyrlo releases page: <https://github.com/KoolDudeGameDev/vyrlo-releases>.
