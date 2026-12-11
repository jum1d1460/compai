# Contract: Voice Bridge Prompt and Debrief Extraction

**Feature**: `004-bilingual-ui`
**Applies to**: `src/services/promptBuilder.ts`, `src/types/llm.ts`, `VoiceBridgeView`, `useVoiceDebrief`

## 1. Portable prompt preview

`buildVoiceBridgePrompt(memory)` remains unchanged. The view renders the returned string in a `<pre>`-like read-only block. The preview is recomputed when `memory` changes and is not persisted.

Copy:
```ts
interface ClipboardPort {
  writeText(text: string): Promise<void>
}
```
- Success: `voice.copy.success` for 2,000 ms.
- Failure or unavailable: `voice.copy.error`; the prompt remains visible and selectable.
- At most one reset timer exists. It is cleared on unmount and before a new copy.

## 2. Debrief prompt

```ts
export function buildVoiceDebriefPrompt(memory: CompAIMemory, transcript: string): string
```

Requirements:
- Pure and deterministic: no clock, randomness, I/O, or vendor name.
- Uses the same language pair, pedagogy, and active-error context as `buildWrittenStudioPrompt`.
- Includes the transcript inside a delimited block.
- Instructions: extract only recurring errors and useful collocations from the transcript; do not invent; use the six error categories; return JSON only.
- Exact JSON shape:

```json
{
  "new_errors": [
    {
      "category": "grammar | lexis | pronunciation | register | orthography | pragmatics",
      "pattern": "string",
      "correction": "string"
    }
  ],
  "suggested_collocations": [
    {
      "expression": "string",
      "meaning": "string"
    }
  ]
}
```

- Throws `TypeError('invalid_voice_transcript')` when the trimmed transcript is empty. The UI disables Analyze before this can happen; the guard protects programmatic callers.
- No JSON output requirement belongs in `buildVoiceBridgePrompt`; the debrief prompt is separate.

## 3. Memory updates guard

```ts
// src/types/llm.ts
export function isMemoryUpdates(value: unknown): value is MemoryUpdates
```

Rules:
- `new_errors` and `suggested_collocations` are arrays.
- Every error has a valid `ErrorCategory`, a non-empty `pattern`, and a non-empty `correction`.
- Every collocation has a non-empty `expression` and a non-empty `meaning`.
- Unknown extra keys are ignored for forward compatibility.
- `isWrittenStudioResponse` is refactored to delegate to `isMemoryUpdates` for its `memory_updates` field. There is one schema, not two.

## 4. Debrief state

```ts
type DebriefState =
  | { status: 'idle' }
  | { status: 'analyzing'; requestId: number }
  | { status: 'preview'; updates: MemoryUpdates }
  | { status: 'failed'; error: LLMError }
```

Rules:
- Analyze is disabled when the trimmed transcript is empty, no memory is loaded, or the model configuration is incomplete.
- Analyze creates a client from the current `llmConfig` and calls `completeJSON` with `isMemoryUpdates`.
- Success sets `preview`; memory is still unchanged.
- Apply calls `applyTurnUpdates(updates)` exactly once, clears the transcript and preview, and shows `voice.debrief.applied`.
- `new_errors: []` and `suggested_collocations: []` → `voice.debrief.noSuggestions`; no Apply action.
- Typed errors use the same banner/action rules as the Written Studio (`AUTH_ERROR` → Settings, `RATE_LIMIT`/`TIMEOUT`/`NETWORK` → Retry, `INVALID_LLM_JSON` → Retry without raw output).
- A target-language switch resets the state and discards an in-flight result by `requestId` and language.

## 5. Character guidance

- Show `voice.debrief.characterCount` with `{{count}}`.
- Above 12,000 characters, show `voice.debrief.longWarning`. Do not truncate silently. The full transcript is sent; the warning explains that a very long note may be rejected by the endpoint.
- The Written Studio request keeps the last 20 messages; the debrief has no history to trim.

## 6. Tests

- `promptBuilder.test.ts`: debrief prompt is byte-identical across calls; contains language pair, pedagogy, active errors, transcript; no vendor; rejects empty transcript.
- `llmTypes.test.ts`: `isMemoryUpdates` accepts valid payloads and rejects unknown category, empty pattern, empty correction, empty expression, empty meaning, non-array fields.
- `VoiceBridgeView.test.tsx`: preview equals `buildVoiceBridgePrompt`; copy success/failure and 2 s reset; empty transcript disables analyze; analyze calls the prompt builder once; preview appears; apply calls `applyTurnUpdates` once; no-update state; language switch discards a stale result.
