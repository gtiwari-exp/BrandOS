'use client'

import { useState, useTransition } from 'react'
import type { BrandMemory, AudienceProfile, MemoryItem } from '@/lib/types'
import {
  saveToneOfVoice, savePositioning, saveDoNotSay,
  saveAudiences, saveCustomItem, deleteCustomItem,
} from '@/lib/actions'
import { Button, Textarea, Input, Card, Badge, AIBanner, SectionLabel, Select } from '@/components/ui'
import { getMemoryCompleteness } from '@/lib/memory'
import { Brain, Plus, Trash2, ChevronDown, ChevronUp, Check, X } from 'lucide-react'
import { MEMORY_ITEM_TYPES, AUDIENCE_CHANNELS } from '@/lib/types'
import { cn } from '@/lib/utils'

export default function MemoryClient({
  brandId,
  initialMemory,
}: {
  brandId: string
  initialMemory: BrandMemory | null
}) {
  const [memory, setMemory] = useState<BrandMemory | null>(initialMemory)
  const [saved, setSaved] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  // Local editing state
  const [tone, setTone] = useState(initialMemory?.tone_of_voice || '')
  const [positioning, setPositioning] = useState(initialMemory?.positioning || '')
  const [doNotSayInput, setDoNotSayInput] = useState('')
  const [doNotSay, setDoNotSay] = useState<string[]>(initialMemory?.do_not_say || [])
  const [audiences, setAudiences] = useState<AudienceProfile[]>(initialMemory?.audiences || [])
  const [showAudienceForm, setShowAudienceForm] = useState(false)
  const [showItemForm, setShowItemForm] = useState(false)

  // New audience form
  const [newAudience, setNewAudience] = useState<Partial<AudienceProfile>>({
    channels: [], name: '', description: '', age_range: '', avg_order_value: '', notes: '',
  })

  // New memory item form
  const [newItem, setNewItem] = useState<Partial<MemoryItem>>({
    type: 'Brand guideline', title: '', details: '', scope: 'All campaigns',
  })

  const completeness = getMemoryCompleteness(memory)

  const showSaved = (field: string) => {
    setSaved(field)
    setTimeout(() => setSaved(null), 2000)
  }

  const handleSaveTone = () => {
    setError('')
    startTransition(async () => {
      try {
        await saveToneOfVoice(brandId, tone)
        setMemory(m => m ? { ...m, tone_of_voice: tone } : m)
        showSaved('tone')
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to save') }
    })
  }

  const handleSavePositioning = () => {
    setError('')
    startTransition(async () => {
      try {
        await savePositioning(brandId, positioning)
        setMemory(m => m ? { ...m, positioning } : m)
        showSaved('positioning')
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to save') }
    })
  }

  const handleAddPhrase = () => {
    const phrase = doNotSayInput.trim()
    if (!phrase || doNotSay.includes(phrase)) return
    const updated = [...doNotSay, phrase]
    setDoNotSay(updated)
    setDoNotSayInput('')
    startTransition(async () => {
      try { await saveDoNotSay(brandId, updated) } catch {}
    })
  }

  const handleRemovePhrase = (phrase: string) => {
    const updated = doNotSay.filter(p => p !== phrase)
    setDoNotSay(updated)
    startTransition(async () => {
      try { await saveDoNotSay(brandId, updated) } catch {}
    })
  }

  const toggleAudienceChannel = (ch: string) => {
    const channels = newAudience.channels || []
    setNewAudience(a => ({
      ...a,
      channels: channels.includes(ch) ? channels.filter(c => c !== ch) : [...channels, ch],
    }))
  }

  const handleSaveAudience = () => {
    if (!newAudience.name?.trim() || !newAudience.description?.trim()) return
    const audience: AudienceProfile = {
      id: crypto.randomUUID(),
      name: newAudience.name!.trim(),
      description: newAudience.description!.trim(),
      channels: newAudience.channels || [],
      age_range: newAudience.age_range?.trim() || '',
      avg_order_value: newAudience.avg_order_value?.trim() || '',
      notes: newAudience.notes?.trim() || '',
      created_at: new Date().toISOString(),
    }
    const updated = [...audiences, audience]
    setAudiences(updated)
    setNewAudience({ channels: [], name: '', description: '', age_range: '', avg_order_value: '', notes: '' })
    setShowAudienceForm(false)
    startTransition(async () => {
      try { await saveAudiences(brandId, updated) } catch {}
    })
  }

  const handleDeleteAudience = (id: string) => {
    const updated = audiences.filter(a => a.id !== id)
    setAudiences(updated)
    startTransition(async () => {
      try { await saveAudiences(brandId, updated) } catch {}
    })
  }

  const handleSaveItem = () => {
    if (!newItem.title?.trim()) return
    startTransition(async () => {
      try {
        const item: MemoryItem = {
          id: crypto.randomUUID(),
          type: newItem.type || 'Custom',
          title: newItem.title!.trim(),
          details: newItem.details?.trim() || '',
          scope: newItem.scope || 'All campaigns',
          created_at: new Date().toISOString(),
        }
        await saveCustomItem(brandId, item)
        setMemory(m => m ? { ...m, custom_items: [...(m.custom_items || []), item] } : m)
        setNewItem({ type: 'Brand guideline', title: '', details: '', scope: 'All campaigns' })
        setShowItemForm(false)
      } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Failed to save') }
    })
  }

  const handleDeleteItem = (id: string) => {
    startTransition(async () => {
      try {
        await deleteCustomItem(brandId, id)
        setMemory(m => m ? { ...m, custom_items: (m.custom_items || []).filter(i => i.id !== id) } : m)
      } catch {}
    })
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center">
          <Brain className="w-5 h-5 text-violet-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Brand Memory</h1>
          <p className="text-sm text-gray-500">
            {completeness.filled}/{completeness.total} fields complete · Applied to every AI output
          </p>
        </div>
      </div>

      <AIBanner className="mb-8 mt-4">
        <strong>This is your brand&apos;s institutional memory.</strong> Everything you save here is silently
        injected into every strategy, content piece, and analysis BrandOS generates — forever.
        The more you add, the smarter every output becomes.
      </AIBanner>

      {error && (
        <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-6">

        {/* Tone of voice */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <SectionLabel>Tone of voice</SectionLabel>
              <h2 className="text-base font-semibold text-gray-900">How your brand speaks</h2>
              <p className="text-sm text-gray-500 mt-0.5">Applied to every word of every campaign.</p>
            </div>
            {saved === 'tone' && (
              <Badge variant="teal"><Check className="w-3 h-3" />Saved</Badge>
            )}
          </div>
          <Textarea
            value={tone}
            onChange={e => setTone(e.target.value)}
            placeholder="e.g. Bold, modern, purpose-driven. We speak to people who want their choices to matter. Never preachy — confident and warm. Use active voice. Short sentences. Avoid jargon."
            rows={4}
          />
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveTone}
              loading={isPending}
              disabled={!tone.trim()}
            >
              Save tone
            </Button>
          </div>
        </Card>

        {/* Positioning */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <SectionLabel>Brand positioning</SectionLabel>
              <h2 className="text-base font-semibold text-gray-900">What you stand for</h2>
              <p className="text-sm text-gray-500 mt-0.5">Your core value proposition and differentiator.</p>
            </div>
            {saved === 'positioning' && (
              <Badge variant="teal"><Check className="w-3 h-3" />Saved</Badge>
            )}
          </div>
          <Textarea
            value={positioning}
            onChange={e => setPositioning(e.target.value)}
            placeholder="e.g. We make sustainable apparel for people who refuse to compromise — on style, quality, or their values. Our differentiator: we prove that ethical fashion doesn't mean boring fashion."
            rows={3}
          />
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              size="sm"
              onClick={handleSavePositioning}
              loading={isPending}
              disabled={!positioning.trim()}
            >
              Save positioning
            </Button>
          </div>
        </Card>

        {/* Do not say */}
        <Card className="p-6">
          <div className="mb-4">
            <SectionLabel>Do-not-say list</SectionLabel>
            <h2 className="text-base font-semibold text-gray-900">Copy guardrails</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Phrases BrandOS will never use in generated content — and will flag if detected.
            </p>
          </div>

          {/* Existing phrases */}
          {doNotSay.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {doNotSay.map(phrase => (
                <span
                  key={phrase}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 border border-red-200 text-red-700 text-sm rounded-full"
                >
                  {phrase}
                  <button
                    onClick={() => handleRemovePhrase(phrase)}
                    className="hover:text-red-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Add phrase */}
          <div className="flex gap-2">
            <input
              type="text"
              value={doNotSayInput}
              onChange={e => setDoNotSayInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddPhrase())}
              placeholder='e.g. "eco-friendly" or "going green"'
              className="flex-1 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500"
            />
            <Button variant="secondary" size="sm" onClick={handleAddPhrase}>
              <Plus className="w-3.5 h-3.5" />
              Add
            </Button>
          </div>
        </Card>

        {/* Audience profiles */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <SectionLabel>Audience profiles</SectionLabel>
              <h2 className="text-base font-semibold text-gray-900">Who you&apos;re talking to</h2>
              <p className="text-sm text-gray-500 mt-0.5">Up to 5 segments. Used to target content and strategy.</p>
            </div>
            {audiences.length < 5 && (
              <Button variant="secondary" size="sm" onClick={() => setShowAudienceForm(!showAudienceForm)}>
                <Plus className="w-3.5 h-3.5" />
                Add segment
              </Button>
            )}
          </div>

          {/* Existing audiences */}
          {audiences.length > 0 && (
            <div className="flex flex-col gap-3 mb-4">
              {audiences.map(audience => (
                <div key={audience.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-900">{audience.name}</p>
                    <p className="text-sm text-gray-600 mt-0.5">{audience.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {audience.age_range && <Badge variant="gray">{audience.age_range}</Badge>}
                      {audience.avg_order_value && <Badge variant="teal">{audience.avg_order_value}</Badge>}
                      {audience.channels?.map(ch => <Badge key={ch} variant="purple">{ch}</Badge>)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteAudience(audience.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add audience form */}
          {showAudienceForm && (
            <div className="border border-violet-200 rounded-xl p-4 bg-violet-50/50">
              <p className="text-sm font-semibold text-violet-700 mb-3">New audience segment</p>
              <div className="flex flex-col gap-3">
                <Input
                  label="Segment name"
                  placeholder="e.g. Metro millennial — eco-conscious"
                  value={newAudience.name}
                  onChange={e => setNewAudience(a => ({ ...a, name: e.target.value }))}
                />
                <Textarea
                  label="Description"
                  placeholder="Age, location, motivations, what they respond to..."
                  rows={2}
                  value={newAudience.description}
                  onChange={e => setNewAudience(a => ({ ...a, description: e.target.value }))}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Age range"
                    placeholder="e.g. 25–34"
                    value={newAudience.age_range}
                    onChange={e => setNewAudience(a => ({ ...a, age_range: e.target.value }))}
                  />
                  <Input
                    label="Avg order value"
                    placeholder="e.g. ₹3,200"
                    value={newAudience.avg_order_value}
                    onChange={e => setNewAudience(a => ({ ...a, avg_order_value: e.target.value }))}
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-600 tracking-wide uppercase mb-2">Best channels</p>
                  <div className="flex flex-wrap gap-1.5">
                    {AUDIENCE_CHANNELS.map(ch => (
                      <button
                        key={ch}
                        onClick={() => toggleAudienceChannel(ch)}
                        className={cn(
                          'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                          (newAudience.channels || []).includes(ch)
                            ? 'bg-violet-100 border-violet-300 text-violet-700'
                            : 'bg-white border-gray-200 text-gray-600 hover:border-violet-200'
                        )}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setShowAudienceForm(false)}>Cancel</Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveAudience}
                    disabled={!newAudience.name?.trim() || !newAudience.description?.trim()}
                  >
                    Save segment
                  </Button>
                </div>
              </div>
            </div>
          )}

          {audiences.length === 0 && !showAudienceForm && (
            <p className="text-sm text-gray-400 italic text-center py-4">
              No audience profiles yet. Add your first segment.
            </p>
          )}
        </Card>

        {/* Custom memory items */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <SectionLabel>Additional context</SectionLabel>
              <h2 className="text-base font-semibold text-gray-900">Everything else</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Competitor intelligence, market insights, creative rules, seasonal notes.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setShowItemForm(!showItemForm)}>
              <Plus className="w-3.5 h-3.5" />
              Add item
            </Button>
          </div>

          {/* Existing items */}
          {(memory?.custom_items?.length || 0) > 0 && (
            <div className="flex flex-col gap-2 mb-4">
              {memory!.custom_items.map(item => (
                <div key={item.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="purple" size="sm">{item.type}</Badge>
                      <p className="font-semibold text-sm text-gray-900">{item.title}</p>
                    </div>
                    {item.details && <p className="text-sm text-gray-600">{item.details}</p>}
                    {item.scope !== 'All campaigns' && (
                      <p className="text-xs text-gray-400 mt-1">Scope: {item.scope}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleDeleteItem(item.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add item form */}
          {showItemForm && (
            <div className="border border-violet-200 rounded-xl p-4 bg-violet-50/50">
              <p className="text-sm font-semibold text-violet-700 mb-3">New memory item</p>
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Type"
                    value={newItem.type}
                    onChange={e => setNewItem(i => ({ ...i, type: e.target.value }))}
                    options={MEMORY_ITEM_TYPES.map(t => ({ value: t, label: t }))}
                  />
                  <Select
                    label="Apply to"
                    value={newItem.scope}
                    onChange={e => setNewItem(i => ({ ...i, scope: e.target.value }))}
                    options={[
                      { value: 'All campaigns', label: 'All campaigns' },
                      { value: 'India only', label: 'India only' },
                      { value: 'Festive campaigns only', label: 'Festive campaigns only' },
                      { value: 'Awareness campaigns', label: 'Awareness campaigns' },
                      { value: 'Sales campaigns', label: 'Sales campaigns' },
                    ]}
                  />
                </div>
                <Input
                  label="Title"
                  placeholder="e.g. Avoid IPL season — audience intent shifts to cricket content"
                  value={newItem.title}
                  onChange={e => setNewItem(i => ({ ...i, title: e.target.value }))}
                />
                <Textarea
                  label="Details (optional)"
                  placeholder="Supporting context, data, or source..."
                  rows={2}
                  value={newItem.details}
                  onChange={e => setNewItem(i => ({ ...i, details: e.target.value }))}
                />
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setShowItemForm(false)}>Cancel</Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveItem}
                    disabled={!newItem.title?.trim()}
                    loading={isPending}
                  >
                    Save to vault
                  </Button>
                </div>
              </div>
            </div>
          )}

          {(memory?.custom_items?.length || 0) === 0 && !showItemForm && (
            <p className="text-sm text-gray-400 italic text-center py-4">
              No additional memory items yet.
            </p>
          )}
        </Card>

        {/* AI learnings (read-only, populated by system after campaigns) */}
        {(memory?.learnings?.length || 0) > 0 && (
          <Card className="p-6">
            <SectionLabel>AI learnings</SectionLabel>
            <h2 className="text-base font-semibold text-gray-900 mb-1">Extracted from campaigns</h2>
            <p className="text-sm text-gray-500 mb-4">
              Automatically generated from completed campaigns. These compound over time.
            </p>
            <div className="flex flex-col gap-2">
              {memory!.learnings.map(learning => (
                <div key={learning.id} className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="teal">{learning.confidence}</Badge>
                    <p className="font-semibold text-sm text-gray-900">{learning.title}</p>
                  </div>
                  {learning.body && <p className="text-sm text-gray-600">{learning.body}</p>}
                  {learning.source && (
                    <p className="text-xs text-gray-400 mt-1">Source: {learning.source}</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
