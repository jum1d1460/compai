# Contract — Prompt Compiler

**Feature:** `002-prompt-compiler-llm-client` | **Type:** internal pure TypeScript API (no I/O, no React)

Module: `src/services/promptBuilder.ts`. Signatures and emitted structure are normative; exact prose may be refined only if every assertion below still holds.

---

## 1. Exported surface

```ts
import type { CollocationEntry, CompAIMemory, ErrorLedgerEntry } from '../types/memory'

export const MAX_ACTIVE_ERRORS = 5
export const MAX_RELEVANT_COLLOCATIONS = 5

export function selectActiveErrors(memory: CompAIMemory): readonly ErrorLedgerEntry[]
export function selectLearningCollocations(memory: CompAIMemory): readonly CollocationEntry[]

export function buildWrittenStudioPrompt(memory: CompAIMemory): string
export function buildVoiceBridgePrompt(memory: CompAIMemory): string
```

No other export is public API. Internal renderers and static text blocks stay module-private.

---

## 2. Preconditions

- `memory` is a schema-valid `CompAIMemory` (Feature 001 guarantees this; the compiler does not re-validate).
- Records are deep-frozen; the compiler must not mutate them.
- `error_ledger`, `collocations`, and `focus_areas` may be empty.
- `domain_context` may be `''`.

## 3. Postconditions

- Returns a `string`, UTF-8, LF separators, no trailing newline.
- Contains every declared section exactly once, in the declared order.
- Contains no unresolved template placeholder (`{{…}}`, `[TODO]`, `TBD`, `FIXME`).
- Contains no vendor name and no hardcoded human-language name.
- Calling twice with the same record returns identical bytes.
- Never throws for a schema-valid record.

---

## 4. Selection rules

### `selectActiveErrors`

```text
filter(e => e.status === 'active')
sort: occurrences desc → last_seen desc → id asc
slice(0, 5)
```

- Numeric comparison for `occurrences`.
- String comparison with `<` / `>` for `last_seen` and `id`; **never `localeCompare`**.
- Operates on a copy (`[...memory.error_ledger]`).
- Returns `readonly ErrorLedgerEntry[]`.

### `selectLearningCollocations`

```text
filter(c => c.status === 'learning')   // stored order preserved
slice(0, 5)
```

---

## 5. Rendered structure

Sections are separated by exactly one blank line (`'\n\n'`). Each section begins with a unique level-2 header line (`## <Title>`), and its body follows on the next line(s).

### 5.1 Written Studio — section bodies

| # | Header | Required content |
| --- | --- | --- |
| 1 | `## Role` | Supportive, direct, non-condescending peer; formality follows the stored `register`; technical accuracy enforced when `domain_context` is non-empty. |
| 2 | `## Language pair` | Native `code`, `label`, `direction`; target `code`, `label`, `direction`; reply in target language; every correction `explanation` in native language. |
| 3 | `## Learner profile` | `current_level`, `target_level`, focus areas joined with `, `. Empty focus areas → `No focus areas are configured; use the language pair and levels only.` |
| 4 | `## Pedagogy` | `register`, `strictness`, and `domain_context` verbatim. Empty domain → `No specialised domain is configured: forbid domain_precision corrections.` Non-empty → `domain_precision` allowed only within that domain. |
| 5 | `## Active error priorities` | Selected entries with `category`, `pattern`, `correction`, `occurrences`, `recorded <last_seen>`. Framed as priorities to watch, not text to quote. Empty → `No active errors are recorded.` |
| 6 | `## Relevant collocations` | Selected entries as `<expression> — <meaning>`. Framed as expressions to reuse naturally. Empty → `No collocations are in learning.` |
| 7 | `## Correction policy` | Three tiers defined: `grammar` (structural correctness), `naturalness` (idiomatic/native-like), `domain_precision` (accuracy inside the configured domain). Strictness mapping from §6. `domain_precision` forbidden when the domain is empty. |
| 8 | `## Response contract` | Exactly one bare JSON object; no surrounding prose, no markdown fence. Schema skeleton in §7. `memory_updates` limited to genuinely new errors and newly useful collocations; must not rewrite the ledger. |

### 5.2 Voice Bridge — section bodies

| # | Header | Required content |
| --- | --- | --- |
| 1 | `## Role` | Same persona block as Written Studio. |
| 2 | `## Language pair` | Same pair block as Written Studio, including direction. |
| 3 | `## Learner profile` | Same profile block as Written Studio. |
| 4 | `## Pedagogy` | Same pedagogy block as Written Studio. |
| 5 | `## Active error priorities` | Same selection and framing as Written Studio. |
| 6 | `## Conversational pacing` | Short turns, natural pauses, no monologues, at most one question at a time, learner may interrupt. |
| 7 | `## Oral correction policy` | Do not interrupt; recast the correct form naturally; at most one item per learner turn; prioritise active ledger patterns; continue the conversation after the recast. |
| 8 | `## Pronunciation and prosody focus` | Derived from target `code`, `label`, `direction`, and focus areas (§8). |
| 9 | `## Portability` | Standalone plain text; no JSON or structured output; no reference to CompAI screens, storage, Drive, or vendor syntax. |

No Voice Bridge section may request JSON, structured output, or written corrections.

---

## 6. Strictness mapping (Written Studio)

| Stored value | Rendered policy |
| --- | --- |
| `lenient` | Correct only grammar problems that block meaning; at most one item; include brief encouragement. |
| `balanced` | Correct grammar and naturalness when meaning is clear; skip cosmetic issues. |
| `strict` | Correct grammar, naturalness, and domain precision, including minor naturalness issues. |

The mapping is derived from the stored value. No per-learner branch exists.

---

## 7. Response contract skeleton

Emitted inside `## Response contract` with non-linguistic placeholders:

```json
{
  "reply": "<string in target language>",
  "corrections": [
    {
      "original": "<string>",
      "corrected": "<string>",
      "tier": "grammar | naturalness | domain_precision",
      "explanation": "<string in native language>"
    }
  ],
  "memory_updates": {
    "new_errors": [
      { "category": "<error category>", "pattern": "<string>", "correction": "<string>" }
    ],
    "suggested_collocations": [
      { "expression": "<string>", "meaning": "<string>" }
    ]
  }
}
```

The prompt states that `corrections`, `new_errors`, and `suggested_collocations` may be empty arrays.

---

## 8. Pronunciation and prosody rules (Voice Bridge)

| Condition | Required emphasis |
| --- | --- |
| `pronunciation ∈ focus_areas` | Segmental accuracy and corrective recasts come first. |
| `fluency ∈ focus_areas` | Rhythm and flow take priority over isolated accuracy. |
| neither present | Natural stress, rhythm, and intonation for the language identified by code. |
| always | Attention to intonation and connected speech for the target `code`/`label`. |
| `target_language.direction === 'rtl'` | Respect right-to-left reading and script direction. |

No per-language phonetic inventory is emitted.

---

## 9. Determinism and purity

| Rule | Enforcement |
| --- | --- |
| No clock | No `Date`, `performance`, `Temporal`, `toISOString`, `toLocaleDateString` |
| No randomness | No `Math.random`, `crypto` |
| No environment | No `Intl`, `localeCompare`, `navigator`, `localStorage`, `import.meta.env` |
| No I/O | No `fetch`, no `fs`, no dynamic import |
| No mutation | Sort copies; never write to `memory` or its children |
| Stable whitespace | `'\n\n'` between sections, `'\n'` between list items |
| Verbatim dates | `last_seen` printed as stored |

---

## 10. Failure modes

The compiler has no recoverable error path for a schema-valid record. For a malformed record (not expected from Feature 001), behaviour is undefined by this contract; callers must load/validate first.

---

## 11. Test obligations

1. Exact header array for each builder.
2. Shared five sections identical across both outputs for the same memory.
3. Tie-break ordering via `selectActiveErrors` and via the rendered prompt.
4. Six active errors → exactly five; zero resolved errors anywhere.
5. Empty ledger, all-resolved ledger, empty collocations, all-mastered collocations.
6. Empty domain → `domain_precision` forbidden; non-empty → verbatim domain and permission.
7. Empty focus areas → explicit sentence; `pronunciation`/`fluency` priority sentences; RTL sentence.
8. Two calls byte-identical; identical under two `TZ` values.
9. No vendor names, no `{{`, no JSON in the Voice Bridge prompt.
10. Frozen input does not throw and is unchanged.
