import type { ParsedStrategy, StrategySection } from '@/lib/types'

const STRATEGY_SECTIONS = [
  'CAMPAIGN NAME',
  'STRATEGY SUMMARY',
  'TARGET AUDIENCE',
  'KEY MESSAGES',
  'CHANNEL PLAN',
  'MEMORY APPLIED',
] as const

/**
 * Parses Claude's plain-text strategy output into structured sections.
 * Sprint 2, Story S2-5: Strategy rendered as structured cards.
 */
export function parseStrategy(rawText: string): ParsedStrategy {
  if (!rawText?.trim()) {
    return { sections: [], raw: '' }
  }

  const sections: StrategySection[] = []

  STRATEGY_SECTIONS.forEach((sectionLabel, i) => {
    // Build a regex that matches the label followed by content until the next label
    const nextLabels = STRATEGY_SECTIONS.slice(i + 1)
    const endPattern = nextLabels.length > 0
      ? `(?=${nextLabels.join('|')}|$)`
      : '(?=$)'

    const regex = new RegExp(
      `${sectionLabel}\\s*[:\\n]?\\s*([\\s\\S]*?)\\s*${endPattern}`,
      'i'
    )

    const match = rawText.match(regex)

    if (match && match[1]?.trim()) {
      sections.push({
        label: sectionLabel,
        content: match[1].trim(),
        isMemory: sectionLabel === 'MEMORY APPLIED',
      })
    }
  })

  // Fallback: if parsing failed, put everything in a summary section
  if (sections.length === 0) {
    sections.push({
      label: 'STRATEGY SUMMARY',
      content: rawText.trim(),
      isMemory: false,
    })
  }

  return { sections, raw: rawText }
}

/**
 * Formats a section label for display (Title Case, no underscores)
 */
export function formatSectionLabel(label: string): string {
  return label
    .split(' ')
    .map(w => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ')
    .replace(/_/g, ' ')
}

/**
 * Checks if a strategy output passes the quality bar:
 * MEMORY APPLIED section must cite at least 2 specific memory elements.
 * Sprint 2, Story S2-4 quality bar.
 */
export function passesQualityBar(strategy: ParsedStrategy): {
  passes: boolean
  reason?: string
} {
  const memorySection = strategy.sections.find(s => s.label === 'MEMORY APPLIED')

  if (!memorySection) {
    return { passes: false, reason: 'Missing MEMORY APPLIED section' }
  }

  // Count bullet points or distinct memory references
  const lines = memorySection.content
    .split('\n')
    .filter(l => l.trim().length > 20) // meaningful lines only

  if (lines.length < 2) {
    return {
      passes: false,
      reason: 'MEMORY APPLIED section must cite at least 2 specific memory elements',
    }
  }

  return { passes: true }
}
