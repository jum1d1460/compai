# Model configuration

CompAI talks to any **OpenAI-compatible** `POST /v1/chat/completions` endpoint. It does not bundle a vendor SDK, so you can point it at a hosted API, a gateway, or a local server.

## Fields

| Field | Meaning |
|---|---|
| **Base URL** | The endpoint root, ending in `/v1` for most providers. HTTPS is required except for `localhost`. |
| **API key** | Sent as `Authorization: Bearer <key>`. It stays in memory for the current page and is never written to `localStorage` or backups. |
| **Model** | The identifier the endpoint expects. |
| **Timeout (ms)** | Maximum wait per response. The default is 30000. |

## Examples

### DeepSeek

- Base URL: `https://api.deepseek.com/v1`
- Model: `deepseek-chat`
- API key: your DeepSeek key

### OpenAI

- Base URL: `https://api.openai.com/v1`
- Model: the model you have access to
- API key: your OpenAI key

### Local server

- Base URL: `http://localhost:11434/v1` (for an Ollama-style server)
- Model: the served model name
- API key: leave empty if the server does not require one

## Verify the connection

1. Open **Settings**.
2. Fill in the base URL, model, and optional key.
3. Click **Test connection**. The app sends a five-token ping and reports whether the endpoint accepted it.
4. Save the settings. The writing studio and the voice debrief use the same configuration.

## Environment defaults

For a self-hosted deployment you can provide defaults at build time:

```bash
VITE_LLM_BASE_URL=https://api.example.com/v1
VITE_LLM_MODEL=model-name
VITE_LLM_API_KEY=
VITE_GOOGLE_CLIENT_ID=123-abc.apps.googleusercontent.com
```

The API key environment variable is optional and is still kept out of `localStorage`. A key entered in Settings overrides the environment default for the current page.

## Troubleshooting

- **`auth`**: the endpoint rejected the key. Check the key and the selected model.
- **`rateLimit`**: wait and retry. The studio keeps the message and offers a retry action.
- **`network` / `timeout`**: check the base URL, the connection, and the timeout.
- **`invalidJson`**: the endpoint returned a body that does not match the studio schema. Check that the model supports JSON output.
- **The request is rejected with 4xx**: verify the base URL includes the same `/v1` prefix the provider documents.
