# Style Review — `specs/002-prompt-compiler-llm-client/spec.md` (lines 1–421)

Editorial audit of tone, precision, brevity, terminology consistency, and testability of the normative prose. This is a style/readability review only; requirement substance is addressed only where wording makes a requirement unreadable or self-contradictory.

---

## Blocker

### 1. Persona requirement conflicts with the `register` instruction
- **Location:** FR-009 (L162) vs FR-012 (L168), FR-014 (L170); related: Assumption L409.
- **Problem:** FR-009 requires both prompts to describe the assistant as an "informal, supportive peer" unconditionally, while FR-012 requires injecting `register` from `pedagogy_config`, whose domain includes `formal` (`src/types/memory.ts:5`). The same sentence also conditions technical accuracy on "when a domain context and strictness are configured", although `strictness` is a required field that is always populated.
- **Why it matters:** Two normative statements assign incompatible instructions to the same generated prompt. An implementer cannot satisfy both for `register = "formal"`, and the QA reader cannot decide which requirement wins. The conditional in the second clause is unsatisfiable/vacuous because strictness is never absent.
- **Recommended change:** In FR-009, replace "informal, supportive peer" with "supportive, direct, non-condescending peer whose formality follows the configured `register`", and replace the trailing condition with the concrete trigger, e.g. "while enforcing domain-specific accuracy when `domain_context` is non-empty".

### 2. "Empty required value" is undefined and contradicts the permitted empty `domain_context`
- **Location:** FR-003 (L156) vs FR-012 (L168), FR-015 (L171), Edge Case L110.
- **Problem:** FR-003 forbids the returned string from containing "an empty required value", but FR-012 lists `domain_context` among the values to inject and FR-015 explicitly defines behaviour for an empty `domain_context`. No definition of "required value" is supplied, so it is unclear whether an empty string supplied from memory violates FR-003.
- **Why it matters:** The determinism and placeholder gates are the document's core contract; an undefined prohibition on empty values makes the requirement untestable and creates a direct conflict with FR-015's legitimate empty-domain path.
- **Recommended change:** Scope FR-003 to template artefacts only ("no unresolved template placeholder, no `[TODO]`, no omitted section"), and state that values legitimately empty in the memory record are rendered through the explicit empty-state sentences defined in FR-005, FR-007, and FR-015.

---

## Major

### 3. Document language is inconsistent
- **Location:** L13, L34, L57, L79 (user-story headings in Spanish) against an otherwise English document; L15, L36, L59, L81 (English bodies). The Spanish text at L9 is a quoted user input and is acceptable as-is.
- **Problem:** Section titles are Spanish while all normative prose, requirement IDs, and success criteria are English.
- **Why it matters:** Bilingual headings break search, cross-referencing, and diff review, and invite term drift between the two languages (e.g. "Estudio Escrito" vs "Written Studio" in L15/FR-008).
- **Recommended change:** Translate the four user-story headings to English and keep the product nouns identical to the body text ("Written Studio", "Voice Bridge"). If the Spanish wording is a product term, define it once and use only one form.

### 4. Acceptance Scenarios 3 and 4 are not verifiable from their Given clauses
- **Location:** L25–L26.
- **Problem:** Scenario 3 supplies only occurrence counts `2`, `7`, `7` but asserts a tie-break by `last_seen` then `id`; no `last_seen` or `id` values are given. Scenario 4 states six active errors exist but supplies no entries, so "exactly the top five" cannot be checked against an expected set.
- **Why it matters:** A Given/When/Then criterion must fully determine its Then. As written, both scenarios restate the selection rule instead of testing it, so a passing test proves nothing about ordering.
- **Recommended change:** Enumerate concrete fixture entries with `id`, `occurrences`, and `last_seen` in the Given, and name the exact expected `id` sequence in the Then.

### 5. FR-043 bundles four obligations into one unreadable block and uses an unmeasurable qualifier
- **Location:** L208–L224.
- **Problem:** A single bullet carries (a) five keys in both dictionaries, (b) coverage by the existing parity check, (c) the compile-time key list, and (d) an exact JSON structure. It also requires translations "of comparable meaning", which has no pass/fail definition. "Exact structure" here conflicts with SC-008's "identical key structure".
- **Why it matters:** Multi-obligation requirements are hard to verify individually and easy to partially implement. "Comparable meaning" is a subjective judgement that cannot be automated, yet the document claims automated evaluation (L421). "Exact structure" vs "identical key structure" gives two names for one property.
- **Recommended change:** Split into FR-043a (keys present in both files, non-empty strings), FR-043b (parity check covers them), FR-043c (compile-time list includes them). Replace "comparable meaning" with a checkable statement such as "each leaf is a non-empty string naming the failure condition". Use one phrase — "identical key structure" — in both FR-043 and SC-008.

### 6. Success criteria are tautological through the word "tested"
- **Location:** SC-001 through SC-006 (L393–L398), SC-007 (L399).
- **Problem:** "100% of tested records", "100% of tested ledgers", "100% of tested base URLs", "every in-schema response" make the criterion true by construction: the population is whatever the tests happen to cover.
- **Why it matters:** The measurable-outcome section reads as circular and gives no acceptance threshold a reviewer can challenge. "Every in-schema response" is an unbounded set and therefore unmeasurable.
- **Recommended change:** Name the population explicitly ("for every memory fixture in the shared test fixtures", "for each of the five `baseUrl` forms listed in Edge Cases") or state a fixed case count.

### 7. SC-010 is a human judgement and contradicts the stated evaluation method
- **Location:** SC-010 (L402) vs Assumption L421.
- **Problem:** "A learner can copy the Voice Bridge prompt into an external voice tool without editing it" is a usability claim no unit test measures. L421 states "Metrics are evaluated by automated unit tests and a repository audit".
- **Why it matters:** A success criterion that cannot be evaluated by the declared mechanism weakens every criterion beside it. The quantifiable half of SC-010 (zero unresolved placeholders, zero vendor names) is already covered elsewhere.
- **Recommended change:** Reduce SC-010 to the automatable assertions ("zero unresolved placeholders and zero vendor names in 100% of compiled Voice Bridge fixtures") and move the manual copy check to an explicit out-of-scope or manual-verification note.

### 8. The same prompt sections are named inconsistently
- **Location:** Error section: "error section" (L27), "error-priority section" (L92), "active error priorities" (FR-008, L161), "error section" (L104). Collocation section: "relevant collocations" (FR-006 L159, FR-008 L161), "collocation section" (FR-007 L160), "collocation section" (L27), "learning collocations" (L177, L367).
- **Problem:** One section is referred to by three names across requirements, edge cases, and key entities; the collocation section by two.
- **Why it matters:** Section identifiers are the contract for ordering and for placeholder checks (FR-003, FR-008). Synonym variants make automated cross-checks and human review error-prone.
- **Recommended change:** Fix the section names once in FR-008 (`Active error priorities`, `Relevant collocations`) and use those exact strings everywhere; reserve "active errors" and "learning collocations" for the data selection, not the section.

### 9. "Byte-identical" and "character-for-character" are treated as synonyms
- **Location:** L19, L30, L95, SC-001 (L393).
- **Problem:** Three phrasings describe the same determinism property. Byte identity is a stronger, encoding-level claim than character identity (UTF-8 normalization, BOM, line endings would differ).
- **Why it matters:** A test author must choose an assertion; the document does not say which. The stricter reading (byte equality) can fail on platforms that differ in normalization, which the document does not address.
- **Recommended change:** Choose one term — recommend "byte-identical" — and use it in all four locations, adding an encoding assumption (UTF-8, LF) once.

### 10. Empty/whitespace assistant content has an ambiguous scope
- **Location:** L127, against FR-033 (L195) and Scenario L49.
- **Problem:** "Assistant content is empty or whitespace-only: `INVALID_LLM_JSON` for `completeJSON()`." The trailing qualifier implies `complete()` still resolves, but never states it.
- **Why it matters:** Two methods share the same response path; a reader can reasonably implement rejection inside `complete()` and break Scenario 6's contract that `complete()` returns content as a string.
- **Recommended change:** State both behaviours explicitly: "`complete()` resolves with the empty string; `completeJSON()` rejects with `INVALID_LLM_JSON`."

### 11. Empty-state rendering for `focus_areas` is not specified
- **Location:** L112 ("the learner profile still renders with an explicit empty list").
- **Problem:** "Explicit empty list" is not a defined output. Every sibling empty case (FR-005 L158, FR-007 L160) specifies an explicit statement; this one does not, and the phrase "renders" leaks UI vocabulary into a pure string builder.
- **Why it matters:** The document's central claim is deterministic output (FR-001, FR-003); one edge case leaves the emitted text undefined.
- **Recommended change:** Mirror the other empty states: "the learner-profile section states that no focus areas are configured and compilation does not throw."

### 12. Rationale prose uses absolutes and unverifiable claims
- **Location:** L61 ("makes the product impossible to localize and unsafe to display"), L17 ("It is the contract between the learner's stored Second Brain and any model endpoint"), L38 ("must be deterministic, testable, and vendor-neutral").
- **Problem:** "Impossible" and "unsafe" are absolute, unprovable assertions in a normative document; "testable" is a quality judgement rather than a requirement; "contract between … Second Brain" is metaphor.
- **Why it matters:** The "Why this priority" paragraphs justify scope; hyperbole there is the easiest text to dismiss and it dilutes the genuinely factual rationale around it.
- **Recommended change:** Replace with the observable consequence: "Leaking provider text or throwing untyped errors prevents the interface from resolving messages through i18next and forces error copy into components." Drop "testable" from L38 or convert it to "covered by unit tests with an injected transport".

---

## Nit

### 13. "Created or used" weakens a testable criterion
- **Location:** L75. "When the client is created or used" permits either timing, so the assertion cannot distinguish when validation runs. **Why it matters:** FR-032 fixes the ordering ("before any network call") but not the trigger. **Change:** pick one: "When `createLLMClient` is called" (matching FR-032's factory signature).

### 14. Field names and prose names drift
- **Location:** L25 ("occurrence counts"), L176 ("occurrence count", "last-seen date") vs `occurrences`, `last_seen` in FR-004 (L157) and `src/types/memory.ts:55,57`. **Problem:** Prose renames fields, and "date" implies a date type where the field is a string. **Change:** use the field identifiers verbatim, with a short gloss if needed.

### 15. Fenced-block notation renders ambiguously
- **Location:** L50, the inline quadruple-backtick sequence around ```` ```json ... ``` ````. **Problem:** The nested fences are hard to parse visually and may break in Markdown renderers. **Change:** write "a Markdown fenced block tagged `json`" in prose.

### 16. "The six memory categories" is a count without an enumeration
- **Location:** L140. **Problem:** The reader must leave the document to discover which six categories, and the count will silently go stale if `ErrorCategory` changes. **Change:** reference the type by name and path: "outside `ErrorCategory` (`src/types/memory.ts`); no count".

### 17. "Second Brain" is used once as an undefined proper noun
- **Location:** L17. **Problem:** Elsewhere the document says "memory record" / `CompAIMemory`; the capitalized term appears once and is never tied to a type. **Change:** use "the stored `CompAIMemory` record", or define the term on first use.

### 18. Placeholder characters inside a normative JSON block
- **Location:** L210–L224. **Problem:** `…` leaves sit inside a block introduced as "exact structure", which reads as a permitted value. **Change:** add "Structure only; the `…` leaves are illustrative and MUST NOT ship", or omit the code block and state the key paths in text.

### 19. Redundant restatement between Edge Cases, Requirements, and Assumptions
- **Location:** Edge Cases L114–L131 duplicate FR-031 (L193) and FR-035 (L197); Assumptions L407 duplicates FR-004 (L157); L416 duplicates FR-032 (L194). **Problem:** Duplicated normative rules must be edited in three places and will eventually diverge. **Change:** keep the rule in the FR and have Edge Cases reference the FR ID ("see FR-031") while listing only the input, and restrict Assumptions to external facts and product context.

### 20. Run-on bullet in the Voice Bridge scope statement
- **Location:** L81 (one sentence of ~70 words listing seven carried artefacts) and FR-024 (L183, five chained imperatives in one bullet). **Why it matters:** These are the scan anchors for the section. **Change:** convert the L81 list to the same comma-delimited set used in FR-008, and split FR-024 into "do not interrupt" plus the recast rules, or present them as sub-bullets.

### 21. Out-of-scope item uses a semicolon splice and vague verification wording
- **Location:** L387 ("...; this is enforced by prompt instruction and reviewed by tests on the compiled prompt"). **Problem:** Two independent clauses joined by a semicolon, and "reviewed by tests" does not say what the tests assert. **Change:** split into two sentences and state the assertion: "Tests assert that the compiled prompt contains the native-language/explanatory instruction."

### 22. Inconsistent hyphenation of "top five"
- **Location:** L26/L105/L395 ("top five") vs L376 ("top-five selection"). **Change:** standardize on "top five" as a noun phrase and "top-five" only as a compound adjective.

### 23. British/American spelling mix
- **Location:** L81 ("practise") against "normalized" (L193), "behaviour" (L183, L403). **Problem:** Two spelling conventions coexist. **Change:** pick one convention (the codebase uses American `normalize`) and apply it throughout.

### 24. Apparent tension between the response contract and the tolerated input
- **Location:** FR-016 (L172, prompt forbids fences) vs FR-035 (L197) and Assumption L412 (client accepts fences). **Problem:** Not a contradiction, but the document never says why both rules coexist, which invites a reviewer to flag it as one. **Change:** add one clause to L412: "the prompt forbids fences; the client tolerates them defensively."

---

## Strengths

- Requirements are consistently numbered and each one is a single normative statement with an explicit modal verb; cross-references to FR IDs and success criteria are unusually disciplined.
- Given/When/Then scenarios avoid vague verbs ("handles", "supports") in favour of observable outputs, and most pair a positive case with its failure case.
- Empty-state and boundary behaviour is enumerated rather than left to the implementer — the Edge Cases list is the strongest part of the document.
- The Type Contracts block is compact and unambiguous, and the prose avoids duplicating field-level detail that the TypeScript already states.
- Terminology for the transport and error contract (`normalized`, `typed code`, `i18nKey`) is stable across sections; the drift is confined to prompt-section names and field-name prose.
- Objective framing is generally good: claims are tied to testable assertions, and the Out of Scope section is explicit about what is deliberately excluded rather than merely unmentioned.
