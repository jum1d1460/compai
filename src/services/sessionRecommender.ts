import { selectActiveErrors } from './promptBuilder'
import type { CompAIMemory, ErrorCategory, StudySession } from '../types/memory'

export type RecommendationKind =
  | 'error-focus'
  | 'continuity'
  | 'domain-focus'
  | 'fresh-start'

export interface SessionRecommendation {
  readonly key: string
  readonly kind: RecommendationKind
  readonly category: ErrorCategory | null
  readonly pattern: string | null
  readonly correction: string | null
  readonly topic: string | null
  readonly domain: string | null
  readonly promptInstruction: string
}

export const MAX_TOPIC_LENGTH = 120

const FRESH_START: SessionRecommendation = Object.freeze({
  key: 'fresh-start',
  kind: 'fresh-start',
  category: null,
  pattern: null,
  correction: null,
  topic: null,
  domain: null,
  promptInstruction:
    'Start a short, low-pressure conversation and let the learner choose the topic.',
})

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function truncate(value: string): string {
  if (value.length <= MAX_TOPIC_LENGTH) return value
  return `${value.slice(0, MAX_TOPIC_LENGTH)}…`
}

interface LearnerTopic {
  readonly date: string
  readonly topic: string
}

function latestLearnerTopic(sessions: readonly StudySession[]): LearnerTopic | null {
  const ordered = sessions
    .slice()
    .sort((left, right) => (left.date < right.date ? 1 : left.date > right.date ? -1 : 0))

  for (const session of ordered) {
    for (let index = session.turns.length - 1; index >= 0; index -= 1) {
      const turn = session.turns[index]
      if (turn === undefined || turn.role !== 'learner') continue
      const topic = collapseWhitespace(turn.content)
      if (topic === '') continue
      return { date: session.date, topic: truncate(topic) }
    }
  }

  return null
}

function errorRecommendations(memory: CompAIMemory): readonly SessionRecommendation[] {
  const recommendations: SessionRecommendation[] = []
  for (const entry of selectActiveErrors(memory)) {
    const pattern = collapseWhitespace(entry.pattern)
    const correction = collapseWhitespace(entry.correction)
    if (pattern === '' || correction === '') continue
    recommendations.push({
      key: `error:${entry.id}`,
      kind: 'error-focus',
      category: entry.category,
      pattern,
      correction,
      topic: null,
      domain: null,
      promptInstruction: `Spend this session drilling the recurring ${entry.category} error "${pattern}" until "${correction}" becomes automatic.`,
    })
  }
  return recommendations
}

function continuityRecommendation(memory: CompAIMemory): SessionRecommendation | null {
  const candidate = latestLearnerTopic(memory.sessions)
  if (candidate === null) return null
  return {
    key: `continuity:${candidate.date}`,
    kind: 'continuity',
    category: null,
    pattern: null,
    correction: null,
    topic: candidate.topic,
    domain: null,
    promptInstruction: `Continue the recent conversation about: "${candidate.topic}". Ask the learner to extend it with new details.`,
  }
}

function domainRecommendation(memory: CompAIMemory): SessionRecommendation | null {
  const domain = collapseWhitespace(memory.pedagogy_config.domain_context)
  if (domain === '') return null
  return {
    key: 'domain',
    kind: 'domain-focus',
    category: null,
    pattern: null,
    correction: null,
    topic: null,
    domain,
    promptInstruction: `Keep the whole conversation inside the configured domain: "${domain}". Ask domain-specific questions and correct precision inside it.`,
  }
}

export function buildDailyRecommendations(
  memory: CompAIMemory,
): readonly SessionRecommendation[] {
  const recommendations: SessionRecommendation[] = [
    ...errorRecommendations(memory),
  ]
  const continuity = continuityRecommendation(memory)
  if (continuity !== null) recommendations.push(continuity)
  const domain = domainRecommendation(memory)
  if (domain !== null) recommendations.push(domain)
  if (recommendations.length === 0) recommendations.push(FRESH_START)
  return recommendations
}

export function pickDailyRecommendation(
  memory: CompAIMemory,
  variant = 0,
): SessionRecommendation {
  const recommendations = buildDailyRecommendations(memory)
  const finiteVariant = Number.isFinite(variant) ? Math.trunc(variant) : 0
  const size = recommendations.length
  const index = ((finiteVariant % size) + size) % size
  const selected = recommendations[index]
  return selected ?? FRESH_START
}
