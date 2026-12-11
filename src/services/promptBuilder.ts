import type {
  CollocationEntry,
  CompAIMemory,
  ErrorLedgerEntry,
  Strictness,
} from '../types/memory'
import type { SessionRecommendation } from './sessionRecommender'

export const MAX_ACTIVE_ERRORS = 5
export const MAX_RELEVANT_COLLOCATIONS = 5

function compareDescending(left: string, right: string): number {
  if (left < right) return 1
  if (left > right) return -1
  return 0
}

function compareAscending(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function compareLedgerEntries(left: ErrorLedgerEntry, right: ErrorLedgerEntry): number {
  if (left.occurrences !== right.occurrences) {
    return right.occurrences - left.occurrences
  }
  const byLastSeen = compareDescending(left.last_seen, right.last_seen)
  if (byLastSeen !== 0) return byLastSeen
  return compareAscending(left.id, right.id)
}

export function selectActiveErrors(memory: CompAIMemory): readonly ErrorLedgerEntry[] {
  return memory.error_ledger
    .filter((entry) => entry.status === 'active')
    .slice()
    .sort(compareLedgerEntries)
    .slice(0, MAX_ACTIVE_ERRORS)
}

export function selectLearningCollocations(memory: CompAIMemory): readonly CollocationEntry[] {
  return memory.collocations
    .filter((entry) => entry.status === 'learning')
    .slice(0, MAX_RELEVANT_COLLOCATIONS)
}

const ROLE_TEXT =
  'You are "compa": an informal, supportive, direct and non-condescending language peer. ' +
  'Keep the tone friendly and practical, and preserve technical accuracy when a domain context and strictness are configured.'

function languagePairSection(memory: CompAIMemory): string {
  const { native_language: native, target_language: target } = memory.language_config
  return [
    `Native language: ${native.code} (${native.label}), direction: ${native.direction}.`,
    `Target language: ${target.code} (${target.label}), direction: ${target.direction}.`,
    'Reply in the target language and write every correction explanation in the native language.',
  ].join('\n')
}

function learnerProfileSection(memory: CompAIMemory): string {
  const profile = memory.learner_profile
  const focusAreas =
    profile.focus_areas.length === 0
      ? 'No focus areas are configured; use the language pair and levels only.'
      : `Focus areas: ${profile.focus_areas.join(', ')}.`
  return [
    `Current level: ${profile.current_level}.`,
    `Target level: ${profile.target_level}.`,
    focusAreas,
  ].join('\n')
}

function pedagogySection(memory: CompAIMemory): string {
  const pedagogy = memory.pedagogy_config
  const domain =
    pedagogy.domain_context === ''
      ? 'No specialised domain is configured: forbid domain_precision corrections.'
      : `Domain context: ${pedagogy.domain_context}. domain_precision corrections are allowed only inside this domain.`
  return [
    `Register: ${pedagogy.register}.`,
    `Strictness: ${pedagogy.strictness}.`,
    domain,
  ].join('\n')
}

function activeErrorsSection(memory: CompAIMemory): string {
  const errors = selectActiveErrors(memory)
  if (errors.length === 0) return 'No active errors are recorded.'
  const items = errors.map(
    (entry) =>
      `- category: ${entry.category}; pattern: "${entry.pattern}"; correction: "${entry.correction}"; occurrences: ${entry.occurrences}; recorded ${entry.last_seen}`,
  )
  return [
    'Treat them as priorities to watch, not as text to quote mechanically.',
    ...items,
  ].join('\n')
}

function collocationsSection(memory: CompAIMemory): string {
  const collocations = selectLearningCollocations(memory)
  if (collocations.length === 0) return 'No collocations are in learning.'
  const items = collocations.map((entry) => `- ${entry.expression} — ${entry.meaning}`)
  return ['Reuse them naturally as expressions in the conversation.', ...items].join('\n')
}

const STRICTNESS_POLICY: Readonly<Record<Strictness, string>> = {
  lenient:
    'Correct only grammar problems that block meaning; at most one item; include brief encouragement.',
  balanced: 'Correct grammar and naturalness when meaning is clear; skip cosmetic issues.',
  strict:
    'Correct grammar, naturalness, and domain precision, including minor naturalness issues.',
}

function correctionPolicySection(memory: CompAIMemory): string {
  const pedagogy = memory.pedagogy_config
  const domain =
    pedagogy.domain_context === ''
      ? 'domain_precision corrections are forbidden because no domain context is configured.'
      : `domain_precision corrections are permitted only inside the domain: ${pedagogy.domain_context}.`
  return [
    'The correction tiers are exactly:',
    '- grammar: structural correctness.',
    '- naturalness: idiomatic or native-like phrasing.',
    '- domain_precision: accuracy inside the configured domain.',
    `Correction policy for strictness "${pedagogy.strictness}": ${STRICTNESS_POLICY[pedagogy.strictness]}`,
    domain,
  ].join('\n')
}

const RESPONSE_SKELETON = `{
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
}`

const RESPONSE_CONTRACT_TEXT = [
  'Return exactly one bare JSON object with no surrounding prose and no markdown fence.',
  'The object must match this structure:',
  RESPONSE_SKELETON,
  'The corrections, new_errors, and suggested_collocations arrays may be empty.',
  'Put only genuinely new errors and newly useful collocations in memory_updates; do not rewrite the full ledger.',
].join('\n')

function section(title: string, body: string): string {
  return `## ${title}\n${body}`
}

function renderContextSections(memory: CompAIMemory): readonly string[] {
  return [
    section('Role', ROLE_TEXT),
    section('Language pair', languagePairSection(memory)),
    section('Learner profile', learnerProfileSection(memory)),
    section('Pedagogy', pedagogySection(memory)),
    section('Active error priorities', activeErrorsSection(memory)),
  ]
}

export function buildWrittenStudioPrompt(memory: CompAIMemory): string {
  return [
    ...renderContextSections(memory),
    section('Relevant collocations', collocationsSection(memory)),
    section('Correction policy', correctionPolicySection(memory)),
    section('Response contract', RESPONSE_CONTRACT_TEXT),
  ].join('\n\n')
}

const PACING_TEXT = [
  'Keep short turns and stay conversational.',
  'Use natural pauses between ideas.',
  'No monologues.',
  'Ask at most one question at a time.',
  'Let the learner interrupt at any moment.',
].join('\n')

const ORAL_CORRECTION_TEXT = [
  'Never interrupt the learner.',
  'Recast the correct form naturally.',
  'Limit correction to at most one item per learner turn.',
  'Prioritise active ledger patterns.',
  'Continue the conversation after the recast.',
].join('\n')

const PORTABILITY_TEXT = [
  'This prompt is standalone plain text and can be pasted into any real-time voice tool without modification or setup.',
  'Do not produce structured output of any kind; speak only.',
  'Do not reference product screens, local storage, cloud files, or vendor-specific syntax.',
].join('\n')

function prosodySection(memory: CompAIMemory): string {
  const target = memory.language_config.target_language
  const focusAreas = memory.learner_profile.focus_areas
  const hasPronunciation = focusAreas.includes('pronunciation')
  const hasFluency = focusAreas.includes('fluency')
  const lines = [
    `Focus on pronunciation and prosody for ${target.code} (${target.label}), direction: ${target.direction}.`,
    'Attend to segmental accuracy, stress, rhythm, intonation, and connected speech.',
  ]
  if (hasPronunciation) lines.push('Prioritise segmental accuracy and corrective recasts.')
  if (hasFluency) lines.push('Prioritise rhythm and flow over isolated accuracy.')
  if (!hasPronunciation && !hasFluency) {
    lines.push('Prioritise natural stress, rhythm, and intonation.')
  }
  if (target.direction === 'rtl') {
    lines.push('Respect right-to-left reading and script direction.')
  }
  return lines.join('\n')
}

function recommendationAnchor(recommendation: SessionRecommendation): string {
  switch (recommendation.kind) {
    case 'error-focus':
      return `Anchor: recurring ${String(recommendation.category)} error "${recommendation.pattern ?? ''}" → "${recommendation.correction ?? ''}".`
    case 'continuity':
      return `Anchor: recent topic "${recommendation.topic ?? ''}".`
    case 'domain-focus':
      return `Anchor: configured domain "${recommendation.domain ?? ''}".`
    case 'fresh-start':
      return 'Anchor: open topic.'
  }
}

function recommendationSection(recommendation: SessionRecommendation): string {
  return [
    `Kind: ${recommendation.kind}.`,
    recommendation.promptInstruction,
    recommendationAnchor(recommendation),
  ].join('\n')
}

export function buildVoiceBridgePrompt(
  memory: CompAIMemory,
  recommendation?: SessionRecommendation | null,
): string {
  const sections = [...renderContextSections(memory)]
  if (recommendation !== undefined && recommendation !== null) {
    sections.push(section("Today's recommendation", recommendationSection(recommendation)))
  }
  sections.push(
    section('Conversational pacing', PACING_TEXT),
    section('Oral correction policy', ORAL_CORRECTION_TEXT),
    section('Pronunciation and prosody focus', prosodySection(memory)),
    section('Portability', PORTABILITY_TEXT),
  )
  return sections.join('\n\n')
}

const DEBRIEF_RESPONSE_SKELETON = `{
  "new_errors": [
    {
      "category": "grammar | lexis | pronunciation | register | orthography | pragmatics",
      "pattern": "<string>",
      "correction": "<string>"
    }
  ],
  "suggested_collocations": [
    {
      "expression": "<string>",
      "meaning": "<string>"
    }
  ]
}`

const DEBRIEF_INSTRUCTIONS = [
  'Read the transcript below as a spoken practice session in the target language.',
  'Extract only recurring errors that the learner actually produced and useful collocations that appear in the transcript.',
  'Do not invent errors, corrections, expressions, or meanings.',
  'Use exactly one of the six error categories for every new error.',
  'Return exactly one bare JSON object with no surrounding prose and no markdown fence.',
  'The object must match this structure:',
  DEBRIEF_RESPONSE_SKELETON,
  'Both arrays may be empty when the transcript contains nothing new.',
].join('\n')

export function buildVoiceDebriefPrompt(memory: CompAIMemory, transcript: string): string {
  if (typeof transcript !== 'string' || transcript.trim() === '') {
    throw new TypeError('invalid_voice_transcript: expected non-empty transcript text')
  }
  return [
    ...renderContextSections(memory),
    section('Relevant collocations', collocationsSection(memory)),
    section('Debrief instructions', DEBRIEF_INSTRUCTIONS),
    section('Transcript', transcript.trim()),
  ].join('\n\n')
}
