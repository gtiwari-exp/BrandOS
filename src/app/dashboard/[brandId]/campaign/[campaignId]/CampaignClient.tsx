'use client'

import { useState, useTransition } from 'react'
import type { Campaign, ContentItem } from '@/lib/types'
import {
  saveBrief, generateStrategy, approveStrategy,
  generateContent, approveContentItem, regenerateContentItem,
  updateContentCopy, submitRating,
} from '@/lib/actions'
import { parseStrategy, formatSectionLabel } from '@/lib/strategy-parser'
import { Button, Textarea, Input, Card, Badge, AIBanner, SectionLabel, Select, Spinner } from '@/components/ui'
import { CHANNELS, OBJECTIVES, DURATIONS, CHANNEL_FORMATS } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  Check, X, RefreshCw, Edit2, Save, ThumbsUp, ThumbsDown,
  AlertTriangle, ChevronRight, Sparkles, Brain,
} from 'lucide-react'

type Step = 'brief' | 'strategy' | 'content'

const STEP_ORDER: Step[] = ['brief', 'strategy', 'content']

export default function CampaignClient({
  brandId,
  initialCampaign,
  initialContentItems,
}: {
  brandId: string
  initialCampaign: Campaign
  initialContentItems: ContentItem[]
}) {
  const [campaign, setCampaign] = useState<Campaign>(initialCampaign)
  const [contentItems, setContentItems] = useState<ContentItem[]>(initialContentItems)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  // Step tracking
  const currentStep: Step =
    campaign.strategy_approved_at ? 'content' :
    campaign.strategy_text ? 'strategy' : 'brief'

  // Brief form state
  const [briefText, setBriefText] = useState(campaign.brief_text || '')
  const [objective, setObjective] = useState(campaign.objective || OBJECTIVES[0])
  const [budget, setBudget] = useState(campaign.budget || '')
  const [duration, setDuration] = useState(campaign.duration || '6 weeks')
  const [selectedChannels, setSelectedChannels] = useState<string[]>(campaign.channels || [])

  // Strategy state
  const [strategyText, setStrategyText] = useState(campaign.strategy_text || '')
  const [strategyFeedback, setStrategyFeedback] = useState('')
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false)

  // Content state
  const [isGeneratingContent, setIsGeneratingContent] = useState(false)
  const [globalFeedback, setGlobalFeedback] = useState('')
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editingCopy, setEditingCopy] = useState('')
  const [regenFeedback, setRegenFeedback] = useState<Record<string, string>>({})
  const [showRegenInput, setShowRegenInput] = useState<Record<string, boolean>>({})

  const toggleChannel = (ch: string) => {
    setSelectedChannels(prev =>
      prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]
    )
  }

  const handleSaveBrief = async () => {
    setError('')
    if (!briefText.trim()) { setError('Please write a campaign brief.'); return }
    if (selectedChannels.length === 0) { setError('Select at least one channel.'); return }

    startTransition(async () => {
      try {
        await saveBrief(campaign.id, {
          brief_text: briefText,
          objective,
          budget,
          duration,
          channels: selectedChannels,
        })
        setCampaign(c => ({ ...c, brief_text: briefText, objective, budget, duration, channels: selectedChannels }))
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to save') }
    })
  }

  const handleGenerateStrategy = async () => {
    setError('')
    if (!briefText.trim()) { setError('Please write a campaign brief first.'); return }
    if (selectedChannels.length === 0) { setError('Select at least one channel.'); return }

    // Save brief first
    await saveBrief(campaign.id, { brief_text: briefText, objective, budget, duration, channels: selectedChannels })

    setIsGeneratingStrategy(true)
    try {
      const text = await generateStrategy(campaign.id, strategyFeedback || undefined)
      setStrategyText(text)
      setCampaign(c => ({ ...c, strategy_text: text, status: 'strategy' }))
      setStrategyFeedback('')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to generate strategy')
    } finally {
      setIsGeneratingStrategy(false)
    }
  }

  const handleApproveStrategy = () => {
    startTransition(async () => {
      try {
        await approveStrategy(campaign.id)
        setCampaign(c => ({ ...c, strategy_approved_at: new Date().toISOString(), status: 'content' }))
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to approve') }
    })
  }

  const handleGenerateContent = async () => {
    setError('')
    setIsGeneratingContent(true)
    try {
      await generateContent(campaign.id, globalFeedback || undefined)
      // Refresh content items
      const { getContentItems } = await import('@/lib/actions')
      const items = await getContentItems(campaign.id)
      setContentItems(items)
      setGlobalFeedback('')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to generate content')
    } finally {
      setIsGeneratingContent(false)
    }
  }

  const handleApproveItem = (itemId: string) => {
    startTransition(async () => {
      try {
        await approveContentItem(itemId)
        setContentItems(items => items.map(i => i.id === itemId ? { ...i, status: 'approved' } : i))
      } catch {}
    })
  }

  const handleRegenItem = async (itemId: string) => {
    const fb = regenFeedback[itemId]
    setContentItems(items => items.map(i => i.id === itemId ? { ...i, copy_text: '...generating...' } : i))
    try {
      const newCopy = await regenerateContentItem(itemId, fb || undefined)
      setContentItems(items => items.map(i => i.id === itemId ? { ...i, copy_text: newCopy, status: 'pending', guardrail_violations: [] } : i))
      setShowRegenInput(r => ({ ...r, [itemId]: false }))
      setRegenFeedback(r => ({ ...r, [itemId]: '' }))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to regenerate')
    }
  }

  const handleSaveEdit = async (itemId: string) => {
    try {
      await updateContentCopy(itemId, editingCopy)
      setContentItems(items => items.map(i => i.id === itemId ? { ...i, copy_text: editingCopy, status: 'pending' } : i))
      setEditingItemId(null)
    } catch {}
  }

  const handleRating = (itemId: string, rating: -1 | 1) => {
    startTransition(async () => {
      try { await submitRating(itemId, rating) } catch {}
    })
  }

  // Parsed strategy for display
  const parsedStrategy = strategyText ? parseStrategy(strategyText) : null

  // Step progress indicator
  const StepBar = () => (
    <div className="flex items-center gap-2 mb-8">
      {STEP_ORDER.map((step, i) => {
        const isCompleted = STEP_ORDER.indexOf(currentStep) > i
        const isActive = currentStep === step
        return (
          <div key={step} className="flex items-center gap-2">
            <div className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
              isCompleted ? 'bg-emerald-100 border-emerald-200 text-emerald-700' :
              isActive ? 'bg-violet-100 border-violet-200 text-violet-700' :
              'bg-gray-100 border-gray-200 text-gray-400'
            )}>
              {isCompleted ? <Check className="w-3 h-3" /> : <span>{i + 1}</span>}
              {step.charAt(0).toUpperCase() + step.slice(1)}
            </div>
            {i < STEP_ORDER.length - 1 && (
              <ChevronRight className="w-3.5 h-3.5 text-gray-300" />
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">{campaign.name}</h1>
      </div>

      <StepBar />

      {error && (
        <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      {/* ── BRIEF ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-6">
        <Card className="p-6">
          <SectionLabel>Step 1</SectionLabel>
          <h2 className="text-base font-semibold text-gray-900 mb-1">Campaign brief</h2>
          <p className="text-sm text-gray-500 mb-4">
            Write exactly what you&apos;d tell your agency. Brand memory is automatically applied.
          </p>

          <div className="flex flex-col gap-4">
            <Textarea
              label="Campaign brief"
              value={briefText}
              onChange={e => setBriefText(e.target.value)}
              placeholder="e.g. We're launching our summer collection targeting eco-conscious millennials in metro India. Objective is brand awareness + first-week sales. Budget ₹20L, 4 weeks. Tone: bold, purpose-driven."
              rows={5}
              disabled={currentStep === 'content'}
            />

            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Objective"
                value={objective}
                onChange={e => setObjective(e.target.value)}
                options={OBJECTIVES.map(o => ({ value: o, label: o }))}
                disabled={currentStep === 'content'}
              />
              <Input
                label="Budget"
                placeholder="e.g. ₹20,00,000"
                value={budget}
                onChange={e => setBudget(e.target.value)}
                disabled={currentStep === 'content'}
              />
              <Select
                label="Duration"
                value={duration}
                onChange={e => setDuration(e.target.value)}
                options={DURATIONS.map(d => ({ value: d, label: d }))}
                disabled={currentStep === 'content'}
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-600 tracking-wide uppercase mb-2">
                Channels
              </p>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map(ch => (
                  <button
                    key={ch}
                    onClick={() => toggleChannel(ch)}
                    disabled={currentStep === 'content'}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                      selectedChannels.includes(ch)
                        ? 'bg-violet-100 border-violet-300 text-violet-700'
                        : 'bg-white border-gray-200 text-gray-600 hover:border-violet-200'
                    )}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {currentStep === 'brief' && (
            <div className="mt-4 flex justify-end">
              <Button
                variant="primary"
                onClick={handleGenerateStrategy}
                loading={isGeneratingStrategy || isPending}
                disabled={!briefText.trim() || selectedChannels.length === 0}
              >
                <Sparkles className="w-4 h-4" />
                Generate strategy
              </Button>
            </div>
          )}
        </Card>

        {/* ── STRATEGY ──────────────────────────────────────────────────── */}
        {(campaign.strategy_text || isGeneratingStrategy) && (
          <Card className="p-6">
            <SectionLabel>Step 2</SectionLabel>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Campaign strategy</h2>
            <p className="text-sm text-gray-500 mb-4">
              Generated from your brief with brand memory applied. Review, refine, then approve.
            </p>

            {isGeneratingStrategy ? (
              <div className="flex items-center gap-3 py-8 justify-center text-gray-500">
                <Spinner className="w-5 h-5 text-violet-600" />
                <span className="text-sm">Generating strategy with brand memory…</span>
              </div>
            ) : parsedStrategy ? (
              <div className="flex flex-col gap-4">
                {parsedStrategy.sections.map(section => (
                  <div
                    key={section.label}
                    className={cn(
                      'rounded-xl p-4',
                      section.isMemory
                        ? 'bg-violet-50 border-l-4 border-violet-400'
                        : 'bg-gray-50'
                    )}
                  >
                    <p className={cn(
                      'text-xs font-bold tracking-widest uppercase mb-2',
                      section.isMemory ? 'text-violet-600' : 'text-gray-500'
                    )}>
                      {section.isMemory && <Brain className="w-3 h-3 inline mr-1" />}
                      {formatSectionLabel(section.label)}
                    </p>
                    <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                      {section.content}
                    </p>
                  </div>
                ))}

                {/* Strategy feedback + actions */}
                {!campaign.strategy_approved_at && (
                  <div className="pt-2">
                    <div className="flex gap-2 mb-3">
                      <Input
                        placeholder="Feedback for refinement (optional) — e.g. focus more on Gen Z"
                        value={strategyFeedback}
                        onChange={e => setStrategyFeedback(e.target.value)}
                      />
                      <Button
                        variant="secondary"
                        onClick={handleGenerateStrategy}
                        loading={isGeneratingStrategy}
                      >
                        <RefreshCw className="w-4 h-4" />
                        Refine
                      </Button>
                    </div>
                    <div className="flex justify-end">
                      <Button variant="primary" onClick={handleApproveStrategy} loading={isPending}>
                        <Check className="w-4 h-4" />
                        Approve strategy → generate content
                      </Button>
                    </div>
                  </div>
                )}

                {campaign.strategy_approved_at && (
                  <div className="flex items-center gap-2 pt-1">
                    <Badge variant="teal"><Check className="w-3 h-3" />Strategy approved</Badge>
                    <span className="text-xs text-gray-400">
                      {new Date(campaign.strategy_approved_at).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </Card>
        )}

        {/* ── CONTENT STUDIO ────────────────────────────────────────────── */}
        {campaign.strategy_approved_at && (
          <Card className="p-6">
            <SectionLabel>Step 3</SectionLabel>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Content studio</h2>
            <p className="text-sm text-gray-500 mb-4">
              Channel-specific content generated from your strategy. Approve, edit, or regenerate each piece.
            </p>

            {/* Generate / regenerate all */}
            <div className="flex gap-2 mb-5">
              <Input
                placeholder="Global feedback — apply to all channels (optional)"
                value={globalFeedback}
                onChange={e => setGlobalFeedback(e.target.value)}
                className="flex-1"
              />
              <Button
                variant={contentItems.length === 0 ? 'primary' : 'secondary'}
                onClick={handleGenerateContent}
                loading={isGeneratingContent}
              >
                {contentItems.length === 0 ? (
                  <><Sparkles className="w-4 h-4" />Generate content</>
                ) : (
                  <><RefreshCw className="w-4 h-4" />Regenerate all</>
                )}
              </Button>
            </div>

            {isGeneratingContent && (
              <div className="flex items-center gap-3 py-8 justify-center text-gray-500">
                <Spinner className="w-5 h-5 text-violet-600" />
                <span className="text-sm">Generating channel content with brand guardrails…</span>
              </div>
            )}

            {/* Content cards */}
            {!isGeneratingContent && contentItems.length > 0 && (
              <div className="flex flex-col gap-4">
                {contentItems.map(item => (
                  <ContentCard
                    key={item.id}
                    item={item}
                    isEditing={editingItemId === item.id}
                    editingCopy={editingCopy}
                    showRegenInput={showRegenInput[item.id] || false}
                    regenFeedback={regenFeedback[item.id] || ''}
                    onApprove={() => handleApproveItem(item.id)}
                    onStartEdit={() => { setEditingItemId(item.id); setEditingCopy(item.copy_text) }}
                    onSaveEdit={() => handleSaveEdit(item.id)}
                    onCancelEdit={() => setEditingItemId(null)}
                    onEditChange={setEditingCopy}
                    onToggleRegen={() => setShowRegenInput(r => ({ ...r, [item.id]: !r[item.id] }))}
                    onRegenFeedbackChange={fb => setRegenFeedback(r => ({ ...r, [item.id]: fb }))}
                    onRegen={() => handleRegenItem(item.id)}
                    onRate={(rating) => handleRating(item.id, rating)}
                  />
                ))}

                {/* Approve all */}
                {contentItems.every(i => i.status === 'approved') && (
                  <AIBanner>
                    <strong>All content approved.</strong> Next step: download the schedule or
                    connect your ad platforms to publish directly.
                  </AIBanner>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  )
}

// ── Content Card component ────────────────────────────────────────────────────
function ContentCard({
  item, isEditing, editingCopy, showRegenInput, regenFeedback,
  onApprove, onStartEdit, onSaveEdit, onCancelEdit, onEditChange,
  onToggleRegen, onRegenFeedbackChange, onRegen, onRate,
}: {
  item: ContentItem
  isEditing: boolean
  editingCopy: string
  showRegenInput: boolean
  regenFeedback: string
  onApprove: () => void
  onStartEdit: () => void
  onSaveEdit: () => void
  onCancelEdit: () => void
  onEditChange: (v: string) => void
  onToggleRegen: () => void
  onRegenFeedbackChange: (v: string) => void
  onRegen: () => void
  onRate: (r: -1 | 1) => void
}) {
  const isApproved = item.status === 'approved'
  const hasViolations = item.guardrail_violations?.length > 0

  return (
    <div className={cn(
      'border rounded-xl p-4 transition-colors',
      isApproved ? 'border-emerald-200 bg-emerald-50/30' :
      hasViolations ? 'border-amber-200 bg-amber-50/30' :
      'border-gray-200 bg-white'
    )}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold text-gray-500 tracking-widest uppercase">
            {item.channel}
          </p>
          <span className="text-gray-300">·</span>
          <p className="text-xs text-gray-500">{item.format}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {isApproved && <Badge variant="teal"><Check className="w-3 h-3" />Approved</Badge>}
          {hasViolations && !isApproved && (
            <Badge variant="amber">
              <AlertTriangle className="w-3 h-3" />
              {item.guardrail_violations.length} guardrail{item.guardrail_violations.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>
      </div>

      {/* Guardrail warning */}
      {hasViolations && !isApproved && (
        <div className="mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
          <strong>Guardrail violations:</strong> {item.guardrail_violations.join(', ')}. Edit or regenerate before approving.
        </div>
      )}

      {/* Copy */}
      {isEditing ? (
        <div className="mb-3">
          <textarea
            value={editingCopy}
            onChange={e => onEditChange(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-violet-300 rounded-lg resize-y focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            rows={4}
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <Button variant="primary" size="sm" onClick={onSaveEdit}>
              <Save className="w-3.5 h-3.5" />Save
            </Button>
            <Button variant="ghost" size="sm" onClick={onCancelEdit}>Cancel</Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-800 leading-relaxed mb-3 whitespace-pre-line">
          {item.copy_text}
        </p>
      )}

      {/* Tags */}
      {item.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {item.tags.map(tag => (
            <Badge key={tag} variant="gray">{tag}</Badge>
          ))}
        </div>
      )}

      {/* Regen input */}
      {showRegenInput && (
        <div className="flex gap-2 mb-3">
          <Input
            placeholder="Feedback for this card (optional)"
            value={regenFeedback}
            onChange={e => onRegenFeedbackChange(e.target.value)}
            className="flex-1"
          />
          <Button variant="primary" size="sm" onClick={onRegen}>
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerate
          </Button>
          <Button variant="ghost" size="sm" onClick={onToggleRegen}>Cancel</Button>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
        {!isApproved && (
          <Button variant="success" size="sm" onClick={onApprove} disabled={hasViolations}>
            <Check className="w-3.5 h-3.5" />Approve
          </Button>
        )}
        {!isEditing && !isApproved && (
          <Button variant="secondary" size="sm" onClick={onStartEdit}>
            <Edit2 className="w-3.5 h-3.5" />Edit
          </Button>
        )}
        {!isApproved && (
          <Button variant="secondary" size="sm" onClick={onToggleRegen}>
            <RefreshCw className="w-3.5 h-3.5" />Regenerate
          </Button>
        )}

        {/* Rating */}
        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={() => onRate(1)}
            className="p-1.5 rounded text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
            title="Good output"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onRate(-1)}
            className="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Poor output"
          >
            <ThumbsDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
