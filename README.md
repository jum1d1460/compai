# CompAI

CompAI is a zero-backend language practice SPA. It opens on a voice-first daily home: a recommendation built from your own errors, a copy-ready Gemini Live prompt, a paste-back analysis box, and a compact calendar. It keeps a per-language Second Brain in your own Google Drive and renders corrections in three tiers: grammar, naturalness, and domain precision.

## Quick start

```bash
pnpm install
pnpm dev
```

Open the printed local URL. The home screen shows today's recommendation and the Gemini Live prompt; copy it, practise, then paste the transcript into the result box. Configuration lives behind the menu and in Settings.

`pnpm` is the only supported package manager.

## Configuration

- **Model endpoint**: any OpenAI-compatible `/v1/chat/completions` server. See [docs/llm-setup.md](docs/llm-setup.md).
- **Google Drive**: optional. Without it the app works in local mode; with it, each target language is stored as `compai_memory_<lang>.json`. See [docs/google-drive-setup.md](docs/google-drive-setup.md).
- **Environment defaults**: copy `.env.example` to `.env` and fill in `VITE_LLM_BASE_URL`, `VITE_LLM_MODEL`, `VITE_LLM_API_KEY`, and `VITE_GOOGLE_CLIENT_ID`. A key entered in Settings overrides the environment value for the current page.

## Navigation

The header is passive: the CompAI mark, the active target-language badge, the Drive state badge, and the menu button. Navigation and configuration live behind the menu:

- **Today's Session** — the daily recommendation, the Gemini Live prompt, the transcript result box, the calendar, and the secondary written chat.
- **Voice Bridge** — copy a portable prompt for a real-time voice tool and debrief the session.
- **Second Brain & Anki** — review errors, collocations, progress, and Anki exports.
- **Settings** — target language, interface language, pedagogy, Drive connection, model endpoint, and connection test.

The footer links to this quick start, the Drive guide, the model guide, and the repository.

## Scripts

```bash
pnpm test:run     # unit and component tests
pnpm tsc --noEmit # type check
pnpm oxlint       # lint
pnpm build        # type check + production build
```

## Privacy

The API key and the Drive token stay in memory for the current page. Learner text is sent only to the model endpoint you configure. With Drive connected, the per-language record (including session transcripts) lives in the Google Drive file that CompAI created.
