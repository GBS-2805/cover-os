/**
 * The face's rules: short sentences that watch a reading or a time window and show or hide one piece.
 *
 * Everything here is pure. `evaluateRules` takes the rules, the ids the face holds and one
 * `RuleInput` — the same `now`, `steps` and `battery` the live tick already gathers — and returns
 * which pieces to put away. It reads no clock and touches no state, so the gate pins an instant and
 * gets the same answer the face does, and the same document twice paints the same tree.
 *
 * A rule that names a piece the face does not hold is a **problem**, not a silent miss: the sentence
 * says which rule and which piece, and the editor shows it. That is the same rule the taps follow.
 *
 * The brief's other two sentence shapes — `WHEN fold is 60–120°` and `ON hand wave` — watch sensors
 * the browser does not have. They join this table with the native pass; until then the sources are the
 * three the browser can read.
 */
import { STEP_GOAL } from './live'
import type { CoverRule, CoverRuleSource } from './storage'

/** What a rule is read against: the same instant the live tick hands the painter. */
export interface RuleInput {
  now: Date
  steps: number
  battery: number
}

/** The pieces to put away, and the rules that could not be read. */
export interface CoverRulesResult {
  hidden: readonly string[]
  problems: readonly string[]
}

/** A source's value at one instant: a percentage for battery and goal, a count for steps. */
export function ruleValue(source: CoverRuleSource, input: RuleInput): number {
  if (source === 'battery') return clamp(input.battery * 100, 0, 100)
  if (source === 'goal') return clamp((input.steps / STEP_GOAL) * 100, 0, 100)
  return Math.max(0, input.steps)
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

/** `HH:MM` as minutes past midnight; the validator has already refused anything else. */
export function clockMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

/**
 * True when the rule is in force at this instant. A `from` window that ends before it starts wraps
 * over midnight — 22:00 to 06:00 is the night, not an empty set — which is what someone writing an
 * evening rule means.
 */
export function ruleMatches(rule: CoverRule, input: RuleInput): boolean {
  if (rule.kind === 'if') {
    const value = ruleValue(rule.source, input)
    switch (rule.op) {
      case '<':
        return value < rule.value
      case '<=':
        return value <= rule.value
      case '=':
        return value === rule.value
      case '>=':
        return value >= rule.value
      case '>':
        return value > rule.value
    }
  }
  const now = input.now.getHours() * 60 + input.now.getMinutes()
  const from = clockMinutes(rule.from)
  const to = clockMinutes(rule.to)
  return from <= to ? now >= from && now < to : now >= from || now < to
}

/** The sentence the sheet shows, in the brief's own shape. */
export function ruleSentence(rule: CoverRule): string {
  const action = `${rule.effect} ${rule.target}`
  return rule.kind === 'if'
    ? `IF ${rule.source} ${rule.op} ${rule.value} then ${action}.`
    : `FROM ${rule.from} to ${rule.to} then ${action}.`
}

/**
 * Which pieces the rules put away, in rule order: a later rule's show or hide wins over an earlier
 * one's, which is the only ordering that lets a broad rule be narrowed by a specific one.
 */
export function evaluateRules(rules: readonly CoverRule[] | undefined, pieces: readonly string[], input: RuleInput): CoverRulesResult {
  if (!rules?.length) return { hidden: [], problems: [] }
  const hidden = new Set<string>()
  const problems: string[] = []
  for (const rule of rules) {
    if (!pieces.includes(rule.target)) {
      problems.push(`No piece “${rule.target}”, so “${ruleSentence(rule)}” has nothing to ${rule.effect}.`)
      continue
    }
    if (!ruleMatches(rule, input)) continue
    if (rule.effect === 'hide') hidden.add(rule.target)
    else hidden.delete(rule.target)
  }
  return { hidden: [...hidden], problems }
}
