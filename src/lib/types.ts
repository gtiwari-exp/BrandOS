// ── Database types ────────────────────────────────────────────────────────────

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Brand {
  id: string
  owner_id: string
  name: string
  industry: string | null
  logo_url: string | null
  created_at: string
  updated_at: string
}

export interface AudienceProfile {
  id: string
  name: string
  description: string
  channels: string[]
  age_range: string
  avg_order_value: string
  notes: string
  created_at: string
}

export interface MemoryLearning {
  id: string
  title: string
  body: string
  source: string
  confidence: 'High' | 'Medium' | 'Low'
  created_at: string
}

export interface MemoryItem {
  id: string
  type: string
  title: string
  details: string
  scope: string
  created_at: string
}

export interface BrandMemory {
  id: string
  brand_id: string
  tone_of_voice: string | null
  positioning: string | null
  do_not_say: string[]
  audiences: AudienceProfile[]
  learnings: MemoryLearning[]
  custom_items: MemoryItem[]
  updated_at: string
}

export type CampaignStatus =
  | 'draft'
  | 'strategy'
  | 'content'
  | 'scheduled'
  | 'live'
  | 'complete'

export interface Campaign {
  id: string
  brand_id: string
  name: string
  status: CampaignStatus
  brief_text: string | null
  objective: string | null
  budget: string | null
  duration: string | null
  channels: string[]
  strategy_text: string | null
  strategy_approved_at: string | null
  launched_at: string | null
  created_at: string
  updated_at: string
}

export type ContentStatus = 'pending' | 'approved' | 'rejected'

export interface ContentItem {
  id: string
  campaign_id: string
  channel: string
  format: string
  copy_text: string
  copy_hindi: string | null
  tags: string[]
  status: ContentStatus
  guardrail_violations: string[]
  sort_order: number
  created_at: string
  updated_at: string
}

export interface AIFeedback {
  id: string
  brand_id: string | null
  campaign_id: string | null
  content_item_id: string | null
  module: string
  prompt_hash: string | null
  rating: -1 | 1
  feedback_text: string | null
  session_id: string | null
  created_at: string
}

export interface CampaignMetric {
  id: string
  campaign_id: string
  channel: string
  spend: number | null
  revenue: number | null
  roas: number | null
  ctr: number | null
  cpa: number | null
  impressions: number | null
  clicks: number | null
  conversions: number | null
  budget_pct_used: number | null
  anomalies: Anomaly[]
  reallocation: ReallocationSuggestion | null
  reported_at: string
  created_at: string
}

// ── AI output types ───────────────────────────────────────────────────────────

export interface StrategySection {
  label: string
  content: string
  isMemory?: boolean
}

export interface ParsedStrategy {
  sections: StrategySection[]
  raw: string
}

export interface GeneratedContentItem {
  channel: string
  format: string
  copy: string
  copy_hindi?: string
  tags: string[]
  guardrail_violations: string[]
}

export interface Anomaly {
  channel: string
  severity: 'high' | 'medium' | 'low'
  type: 'warning' | 'alert' | 'positive'
  title: string
  description: string
  action: string
}

export interface ReallocationMove {
  from: string
  to: string
  amount_L: number
  rationale: string
}

export interface ReallocationSuggestion {
  summary: string
  remaining_budget_L: number
  moves: ReallocationMove[]
}

// ── UI types ──────────────────────────────────────────────────────────────────

export type NavSection = 'memory' | 'brief' | 'content' | 'schedule' | 'performance'

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

// ── Constants ─────────────────────────────────────────────────────────────────

export const CHANNELS = [
  'Instagram',
  'Google Ads',
  'YouTube',
  'Meta / Facebook',
  'Email',
  'LinkedIn',
  'WhatsApp',
  'X / Twitter',
] as const

export type Channel = typeof CHANNELS[number]

export const CHANNEL_FORMATS: Record<string, string> = {
  'Instagram': 'Reel caption',
  'Google Ads': 'Search headline + description',
  'YouTube': 'Video script intro (30 sec)',
  'Meta / Facebook': 'Feed post',
  'Email': 'Subject line + preview text',
  'LinkedIn': 'Post copy',
  'WhatsApp': 'Message copy',
  'X / Twitter': 'Tweet thread (2 tweets)',
}

export const OBJECTIVES = [
  'Brand awareness',
  'Direct sales / conversion',
  'Product launch',
  'Lead generation',
  'Re-engagement',
] as const

export const DURATIONS = [
  '2 weeks',
  '4 weeks',
  '6 weeks',
  '8 weeks',
  '12 weeks',
] as const

export const MEMORY_ITEM_TYPES = [
  'Brand guideline',
  'Channel insight',
  'Audience observation',
  'Competitor intelligence',
  'Market insight',
  'Creative rule',
  'Custom',
] as const

export const AUDIENCE_CHANNELS = [
  'Instagram',
  'YouTube',
  'Google',
  'Email',
  'Meta / Facebook',
  'WhatsApp',
  'LinkedIn',
  'Offline / OOH',
] as const
