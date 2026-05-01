import type { BrandMemory, Brand } from '@/lib/types'

/**
 * Assembles all brand memory into a structured context string
 * that gets prepended to every Claude API call.
 *
 * Sprint 1, Story S1-8: Memory context builder function.
 * Unit tested — handles empty fields gracefully.
 */
export function buildMemoryContext(brand: Brand, memory: BrandMemory | null): string {
  if (!memory) {
    return `BRAND: ${brand.name}${brand.industry ? ` (${brand.industry})` : ''}\n\nNo brand memory has been set up yet. Generate output using general best practices.`
  }

  const sections: string[] = []

  sections.push(`BRAND MEMORY VAULT — ${brand.name.toUpperCase()}${brand.industry ? ` (${brand.industry})` : ''}`)
  sections.push('='.repeat(60))

  // Tone of voice
  if (memory.tone_of_voice?.trim()) {
    sections.push(`\nTONE OF VOICE:\n${memory.tone_of_voice.trim()}`)
  }

  // Brand positioning
  if (memory.positioning?.trim()) {
    sections.push(`\nBRAND POSITIONING:\n${memory.positioning.trim()}`)
  }

  // Do-not-say guardrails
  if (memory.do_not_say?.length > 0) {
    sections.push(`\nCOPY GUARDRAILS — NEVER USE THESE PHRASES:\n${memory.do_not_say.map(p => `• "${p}"`).join('\n')}`)
  }

  // Audience profiles
  if (memory.audiences?.length > 0) {
    const audienceLines = memory.audiences.map((a, i) =>
      `${i + 1}. ${a.name}${a.age_range ? ` (${a.age_range})` : ''}: ${a.description}` +
      (a.channels?.length ? ` Channels: ${a.channels.join(', ')}.` : '') +
      (a.avg_order_value ? ` Avg order: ${a.avg_order_value}.` : '') +
      (a.notes ? ` ${a.notes}` : '')
    )
    sections.push(`\nAUDIENCE PROFILES:\n${audienceLines.join('\n')}`)
  }

  // AI learnings from past campaigns
  if (memory.learnings?.length > 0) {
    const learningLines = memory.learnings.map((l, i) =>
      `${i + 1}. [${l.confidence} confidence] ${l.title}` +
      (l.body ? `\n   ${l.body}` : '') +
      (l.source ? `\n   Source: ${l.source}` : '')
    )
    sections.push(`\nAI LEARNINGS FROM PAST CAMPAIGNS:\n${learningLines.join('\n')}`)
  }

  // Custom memory items
  if (memory.custom_items?.length > 0) {
    const itemLines = memory.custom_items.map((item, i) =>
      `${i + 1}. [${item.type}] ${item.title}` +
      (item.details ? `: ${item.details}` : '') +
      (item.scope !== 'All campaigns' ? ` (Scope: ${item.scope})` : '')
    )
    sections.push(`\nADDITIONAL BRAND CONTEXT:\n${itemLines.join('\n')}`)
  }

  sections.push('\n' + '='.repeat(60))

  return sections.join('\n')
}

/**
 * Checks copy text against the do-not-say list.
 * Returns array of violated phrases.
 * Sprint 3, Story S3-8: Guardrail enforcement.
 */
export function checkGuardrails(copyText: string, doNotSay: string[]): string[] {
  if (!doNotSay?.length || !copyText) return []

  const lowerCopy = copyText.toLowerCase()
  return doNotSay.filter(phrase =>
    phrase.trim() && lowerCopy.includes(phrase.trim().toLowerCase())
  )
}

/**
 * Counts how many memory fields are populated.
 * Used to show memory completeness in the UI.
 */
export function getMemoryCompleteness(memory: BrandMemory | null): {
  filled: number
  total: number
  pct: number
  isEmpty: boolean
} {
  if (!memory) return { filled: 0, total: 5, pct: 0, isEmpty: true }

  const checks = [
    !!memory.tone_of_voice?.trim(),
    !!memory.positioning?.trim(),
    memory.do_not_say?.length > 0,
    memory.audiences?.length > 0,
    memory.learnings?.length > 0 || memory.custom_items?.length > 0,
  ]

  const filled = checks.filter(Boolean).length
  const total = checks.length

  return {
    filled,
    total,
    pct: Math.round((filled / total) * 100),
    isEmpty: filled === 0,
  }
}
