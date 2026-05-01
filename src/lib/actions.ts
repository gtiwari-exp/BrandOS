'use server'

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { buildMemoryContext, checkGuardrails } from '@/lib/memory'
import { CHANNEL_FORMATS } from '@/lib/types'
import type {
  Brand, BrandMemory, AudienceProfile, MemoryItem,
  GeneratedContentItem, Anomaly, ReallocationSuggestion,
} from '@/lib/types'
import { revalidatePath } from 'next/cache'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MODEL = 'claude-sonnet-4-5'

// ── Auth helpers ──────────────────────────────────────────────────────────────

export async function getSession() {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export async function getCurrentUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// ── Brand actions ─────────────────────────────────────────────────────────────

export async function getBrands(): Promise<Brand[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data || []
}

export async function createBrand(formData: FormData): Promise<Brand> {
  const supabase = await createClient()
  const user = await getCurrentUser()
  if (!user) throw new Error('Not authenticated')

  const name = formData.get('name') as string
  const industry = formData.get('industry') as string

  if (!name?.trim()) throw new Error('Brand name is required')

  const { data, error } = await supabase
    .from('brands')
    .insert({ name: name.trim(), industry: industry?.trim() || null, owner_id: user.id })
    .select()
    .single()

  if (error) throw new Error(error.message)

  // Create empty memory record
  await supabase.from('brand_memory').insert({ brand_id: data.id })

  revalidatePath('/dashboard')
  return data
}

export async function updateBrand(brandId: string, updates: Partial<Brand>): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('brands').update(updates).eq('id', brandId)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard')
}

// ── Brand memory actions ──────────────────────────────────────────────────────

export async function getMemory(brandId: string): Promise<BrandMemory | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('brand_memory')
    .select('*')
    .eq('brand_id', brandId)
    .single()

  if (error && error.code !== 'PGRST116') throw new Error(error.message)
  return data || null
}

export async function saveToneOfVoice(brandId: string, tone: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, tone_of_voice: tone.trim() }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

export async function savePositioning(brandId: string, positioning: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, positioning: positioning.trim() }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

export async function saveDoNotSay(brandId: string, phrases: string[]): Promise<void> {
  const supabase = await createClient()
  const cleaned = phrases.map(p => p.trim()).filter(Boolean)
  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, do_not_say: cleaned }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

export async function saveAudiences(
  brandId: string,
  audiences: AudienceProfile[]
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, audiences }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

export async function saveCustomItem(brandId: string, item: MemoryItem): Promise<void> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('brand_memory')
    .select('custom_items')
    .eq('brand_id', brandId)
    .single()

  const existing: MemoryItem[] = data?.custom_items || []
  const updated = [...existing, { ...item, id: crypto.randomUUID(), created_at: new Date().toISOString() }]

  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, custom_items: updated }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

export async function deleteCustomItem(brandId: string, itemId: string): Promise<void> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('brand_memory')
    .select('custom_items')
    .eq('brand_id', brandId)
    .single()

  const updated = (data?.custom_items || []).filter((i: MemoryItem) => i.id !== itemId)
  const { error } = await supabase
    .from('brand_memory')
    .upsert({ brand_id: brandId, custom_items: updated }, { onConflict: 'brand_id' })
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}/memory`)
}

// ── Campaign actions ──────────────────────────────────────────────────────────

export async function getCampaigns(brandId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('brand_id', brandId)
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data || []
}

export async function getCampaign(campaignId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', campaignId)
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function createCampaign(brandId: string): Promise<string> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('campaigns')
    .insert({ brand_id: brandId, name: 'Untitled Campaign', status: 'draft' })
    .select('id')
    .single()

  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard/${brandId}`)
  return data.id
}

export async function saveBrief(
  campaignId: string,
  brief: {
    brief_text: string
    objective: string
    budget: string
    duration: string
    channels: string[]
    name?: string
  }
): Promise<void> {
  const supabase = await createClient()

  const name = brief.name?.trim() ||
    (brief.brief_text?.trim().slice(0, 50) + '...') ||
    'Untitled Campaign'

  const { error } = await supabase
    .from('campaigns')
    .update({ ...brief, name, status: 'draft' })
    .eq('id', campaignId)

  if (error) throw new Error(error.message)
}

// ── AI: Strategy generation ───────────────────────────────────────────────────
// Sprint 2, Story S2-3 & S2-4

export async function generateStrategy(
  campaignId: string,
  feedback?: string
): Promise<string> {
  const supabase = await createClient()

  // Fetch campaign and brand memory
  const campaign = await getCampaign(campaignId)
  if (!campaign) throw new Error('Campaign not found')

  const [brandResult, memoryResult] = await Promise.all([
    supabase.from('brands').select('*').eq('id', campaign.brand_id).single(),
    supabase.from('brand_memory').select('*').eq('brand_id', campaign.brand_id).single(),
  ])

  const brand: Brand = brandResult.data
  const memory: BrandMemory = memoryResult.data

  const memoryContext = buildMemoryContext(brand, memory)

  const systemPrompt = `You are a senior marketing strategist with deep expertise in brand campaigns. You have access to the brand's complete memory vault.

Your job is to generate a campaign strategy that is:
- Specific and actionable, not generic
- Deeply aligned with the brand's tone, audience, and positioning
- Grounded in the brand's past campaign learnings
- Honest about trade-offs

Output format: Plain text only. Use EXACTLY these section labels on their own lines, in this order:
CAMPAIGN NAME
STRATEGY SUMMARY
TARGET AUDIENCE
KEY MESSAGES
CHANNEL PLAN
MEMORY APPLIED

No markdown. No bullet symbols. No asterisks. Write in clear prose paragraphs.

CRITICAL: The MEMORY APPLIED section must explicitly cite at least 2 specific elements from the brand memory vault and explain precisely how each shaped the strategy. Name the specific learning, tone element, or audience insight you applied.`

  const userPrompt = `${memoryContext}

CAMPAIGN BRIEF:
${campaign.brief_text || '(No brief text provided)'}

Objective: ${campaign.objective || 'Not specified'}
Budget: ${campaign.budget || 'Not specified'}
Duration: ${campaign.duration || 'Not specified'}
Channels: ${campaign.channels?.join(', ') || 'Not specified'}
${feedback ? `\nREFINEMENT FEEDBACK FROM BRAND MANAGER:\n${feedback}\n\nIncorporate this feedback directly into the revised strategy.` : ''}`

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  })

  const strategyText = response.content
    .filter(b => b.type === 'text')
    .map(b => b.type === 'text' ? b.text : '')
    .join('')

  // Save to DB
  const { error } = await supabase
    .from('campaigns')
    .update({ strategy_text: strategyText, status: 'strategy' })
    .eq('id', campaignId)

  if (error) throw new Error(error.message)

  // Log AI usage
  await logAIFeedback({
    brand_id: campaign.brand_id,
    campaign_id: campaignId,
    module: 'M2',
    prompt_hash: await hashString(userPrompt),
  })

  revalidatePath(`/dashboard/${campaign.brand_id}/campaign/${campaignId}`)
  return strategyText
}

export async function approveStrategy(campaignId: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('campaigns')
    .update({ strategy_approved_at: new Date().toISOString(), status: 'content' })
    .eq('id', campaignId)
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard`)
}

// ── AI: Content generation ────────────────────────────────────────────────────
// Sprint 3, Story S3-1 & S3-2

export async function generateContent(
  campaignId: string,
  globalFeedback?: string
): Promise<GeneratedContentItem[]> {
  const supabase = await createClient()
  const campaign = await getCampaign(campaignId)
  if (!campaign) throw new Error('Campaign not found')

  const [brandResult, memoryResult] = await Promise.all([
    supabase.from('brands').select('*').eq('id', campaign.brand_id).single(),
    supabase.from('brand_memory').select('*').eq('brand_id', campaign.brand_id).single(),
  ])

  const brand: Brand = brandResult.data
  const memory: BrandMemory = memoryResult.data
  const memoryContext = buildMemoryContext(brand, memory)

  const channelFormatLines = campaign.channels
    .map((ch: string) => `${ch}: ${CHANNEL_FORMATS[ch] || 'Short-form copy'}`)
    .join('\n')

  const systemPrompt = `You are a creative director generating performance marketing copy.

CRITICAL RULES:
1. Respond ONLY with valid JSON. No markdown fences, no explanation, no preamble.
2. Return a JSON array of objects, one per channel.
3. Each object must have exactly these keys: "channel", "format", "copy", "tags"
4. "copy" should be compelling, channel-appropriate, and strictly aligned with brand tone.
5. "tags" should be 2-4 short descriptive strings (e.g. ["Hindi", "Awareness", "Reel"]).
6. NEVER include any of the brand's do-not-say phrases.

Channel format requirements:
${channelFormatLines}

Apply brand voice and guardrails from the memory vault strictly. If a do-not-say phrase appears in your draft, rewrite it.`

  const userPrompt = `${memoryContext}

CAMPAIGN STRATEGY SUMMARY:
${campaign.strategy_text?.slice(0, 800) || campaign.brief_text || ''}

Generate one piece of content for each of these channels: ${campaign.channels?.join(', ')}
${globalFeedback ? `\nGLOBAL FEEDBACK FROM BRAND MANAGER: ${globalFeedback}` : ''}`

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  })

  const raw = response.content
    .filter(b => b.type === 'text')
    .map(b => b.type === 'text' ? b.text : '')
    .join('')

  let items: GeneratedContentItem[]
  try {
    const cleaned = raw.replace(/```json|```/g, '').trim()
    const match = cleaned.match(/\[[\s\S]*\]/)
    if (!match) throw new Error('No JSON array found')
    const parsed = JSON.parse(match[0])
    items = parsed.map((item: GeneratedContentItem) => ({
      ...item,
      copy_hindi: undefined,
      guardrail_violations: checkGuardrails(item.copy, memory?.do_not_say || []),
    }))
  } catch (e) {
    throw new Error(`Failed to parse content JSON: ${raw.slice(0, 200)}`)
  }

  // Delete existing content items for this campaign and insert new ones
  await supabase.from('content_items').delete().eq('campaign_id', campaignId)

  const insertData = items.map((item, idx) => ({
    campaign_id: campaignId,
    channel: item.channel,
    format: item.format,
    copy_text: item.copy,
    copy_hindi: item.copy_hindi || null,
    tags: item.tags || [],
    status: 'pending' as const,
    guardrail_violations: item.guardrail_violations || [],
    sort_order: idx,
  }))

  const { error } = await supabase.from('content_items').insert(insertData)
  if (error) throw new Error(error.message)

  await supabase.from('campaigns').update({ status: 'content' }).eq('id', campaignId)

  revalidatePath(`/dashboard/${campaign.brand_id}/campaign/${campaignId}`)
  return items
}

export async function regenerateContentItem(
  itemId: string,
  feedback?: string
): Promise<string> {
  const supabase = await createClient()

  const { data: item } = await supabase
    .from('content_items')
    .select('*, campaigns(brand_id, strategy_text, brief_text)')
    .eq('id', itemId)
    .single()

  if (!item) throw new Error('Content item not found')

  const brandId = item.campaigns.brand_id
  const [brandResult, memoryResult] = await Promise.all([
    supabase.from('brands').select('*').eq('id', brandId).single(),
    supabase.from('brand_memory').select('*').eq('brand_id', brandId).single(),
  ])

  const brand: Brand = brandResult.data
  const memory: BrandMemory = memoryResult.data
  const memoryContext = buildMemoryContext(brand, memory)

  const systemPrompt = `You are a creative director. Rewrite a single piece of marketing copy.
Return ONLY the new copy text — no labels, no JSON, no markdown, no explanation.
Apply brand voice and guardrails from the memory vault.`

  const userPrompt = `${memoryContext}

Channel: ${item.channel}
Format: ${item.format}

Current copy (to improve):
${item.copy_text}

Campaign context: ${item.campaigns.strategy_text?.slice(0, 400) || item.campaigns.brief_text || ''}
${feedback ? `\nSPECIFIC FEEDBACK: ${feedback}` : '\nImprove quality, on-brand voice, and impact.'}`

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 500,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  })

  const newCopy = response.content
    .filter(b => b.type === 'text')
    .map(b => b.type === 'text' ? b.text : '')
    .join('')
    .trim()

  const violations = checkGuardrails(newCopy, memory?.do_not_say || [])

  await supabase
    .from('content_items')
    .update({ copy_text: newCopy, status: 'pending', guardrail_violations: violations })
    .eq('id', itemId)

  revalidatePath(`/dashboard`)
  return newCopy
}

export async function approveContentItem(itemId: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('content_items')
    .update({ status: 'approved' })
    .eq('id', itemId)
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard`)
}

export async function updateContentCopy(itemId: string, copy: string): Promise<void> {
  const supabase = await createClient()

  // Re-check guardrails on edited copy
  const { data: item } = await supabase
    .from('content_items')
    .select('campaign_id, campaigns(brand_id)')
    .eq('id', itemId)
    .single()

  let violations: string[] = []
  if (item) {
    const { data: mem } = await supabase
      .from('brand_memory')
      .select('do_not_say')
      .eq('brand_id', ((item.campaigns as unknown) as { brand_id: string }).brand_id)
      .single()
    violations = checkGuardrails(copy, mem?.do_not_say || [])
  }

  const { error } = await supabase
    .from('content_items')
    .update({ copy_text: copy.trim(), status: 'pending', guardrail_violations: violations })
    .eq('id', itemId)
  if (error) throw new Error(error.message)
  revalidatePath(`/dashboard`)
}

export async function getContentItems(campaignId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('content_items')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return data || []
}

// ── AI Feedback logging ───────────────────────────────────────────────────────

export async function logAIFeedback(params: {
  brand_id?: string
  campaign_id?: string
  content_item_id?: string
  module: string
  prompt_hash?: string
  rating?: -1 | 1
  feedback_text?: string
}): Promise<void> {
  try {
    const supabase = await createClient()
    await supabase.from('ai_feedback').insert({
      ...params,
      session_id: undefined, // set client-side if needed
    })
  } catch {
    // Non-critical — don't fail the request if logging fails
    console.error('Failed to log AI feedback')
  }
}

export async function submitRating(
  contentItemId: string,
  rating: -1 | 1,
  feedbackText?: string
): Promise<void> {
  const supabase = await createClient()
  const { data: item } = await supabase
    .from('content_items')
    .select('campaign_id, campaigns(brand_id)')
    .eq('id', contentItemId)
    .single()

  await logAIFeedback({
    brand_id: ((item?.campaigns as unknown) as { brand_id: string })?.brand_id,
    campaign_id: item?.campaign_id,
    content_item_id: contentItemId,
    module: 'M3',
    rating,
    feedback_text: feedbackText,
  })
}

// ── Utilities ─────────────────────────────────────────────────────────────────

async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(str)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}
