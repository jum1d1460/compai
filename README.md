# CompAI

CompAI is a zero-backend language practice SPA. It opens on today's writing session, keeps a per-language Second Brain in your own Google Drive, and renders corrections in three tiers: grammar, naturalness, and domain precision.

## Quick start

```bash
pnpm install
pnpm dev
```

Open the printed local URL, choose the language you are practising in the header, and write the first message. The composer is focused on load.

`pnpm` is the only supported package manager.

## Configuration

- **Model endpoint**: any OpenAI-compatible `/v1/chat/completions` server. See [docs/llm-setup.md](docs/llm-setup.md).
- **Google Drive**: optional. Without it the app works in local mode; with it, each target language is stored as `compai_memory_<lang>.json`. See [docs/google-drive-setup.md](docs/google-drive-setup.md).
- **Environment defaults**: copy `.env.example` to `.env` and fill in `VITE_LLM_BASE_URL`, `VITE_LLM_MODEL`, `VITE_LLM_API_KEY`, and `VITE_GOOGLE_CLIENT_ID`. A key entered in Settings overrides the environment value for the current page.

## Navigation

The header always shows the CompAI mark, the target-language picker, the Drive status pill, and the menu button. Navigation lives behind the menu:

- **Today's Session** — write, get corrections, and review any past day from the calendar.
- **Voice Bridge** — copy a portable prompt for a real-time voice tool and debrief the session.
- **Second Brain & Anki** — review errors, collocations, progress, and Anki exports.
- **Settings** — model endpoint, Google Client ID, and connection test.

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
