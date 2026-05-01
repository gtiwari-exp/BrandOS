'use client'

import { useRouter } from 'next/navigation'
import { createCampaign } from '@/lib/actions'
import type { Campaign } from '@/lib/types'
import { Button, Card, Badge, ProgressBar, EmptyState, AIBanner } from '@/components/ui'
import { Plus, Brain, Clock, CheckCircle2, Zap } from 'lucide-react'
import { useTransition } from 'react'

const STATUS_CONFIG = {
  draft:     { label: 'Draft',     variant: 'gray' as const,   icon: Clock },
  strategy:  { label: 'Strategy',  variant: 'purple' as const, icon: Brain },
  content:   { label: 'Content',   variant: 'amber' as const,  icon: Zap },
  scheduled: { label: 'Scheduled', variant: 'blue' as const,   icon: Clock },
  live:      { label: 'Live',      variant: 'teal' as const,   icon: CheckCircle2 },
  complete:  { label: 'Complete',  variant: 'gray' as const,   icon: CheckCircle2 },
}

export default function BrandHomeClient({
  brandId,
  campaigns,
  memoryCompleteness,
}: {
  brandId: string
  campaigns: Campaign[]
  memoryCompleteness: { filled: number; total: number; pct: number; isEmpty: boolean }
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleNewCampaign = () => {
    startTransition(async () => {
      const id = await createCampaign(brandId)
      router.push(`/dashboard/${brandId}/campaign/${id}`)
    })
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-gray-500 mt-0.5">All your campaigns in one place.</p>
        </div>
        <Button variant="primary" onClick={handleNewCampaign} loading={isPending}>
          <Plus className="w-4 h-4" />
          New campaign
        </Button>
      </div>

      {/* Memory status banner */}
      {memoryCompleteness.isEmpty && (
        <AIBanner className="mb-6">
          <strong className="text-violet-700">Brand memory is empty.</strong>{' '}
          Setting up your tone of voice, audiences, and positioning takes 10 minutes and
          makes every AI output dramatically better.{' '}
          <button
            onClick={() => router.push(`/dashboard/${brandId}/memory`)}
            className="text-violet-700 font-semibold underline"
          >
            Set up memory →
          </button>
        </AIBanner>
      )}

      {!memoryCompleteness.isEmpty && memoryCompleteness.pct < 80 && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
          <Brain className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">
              Memory vault {memoryCompleteness.pct}% complete
            </p>
            <ProgressBar value={memoryCompleteness.pct} color="amber" />
            <button
              onClick={() => router.push(`/dashboard/${brandId}/memory`)}
              className="text-xs text-amber-700 font-medium mt-1 hover:underline"
            >
              Complete memory setup →
            </button>
          </div>
        </div>
      )}

      {/* Campaign list */}
      {campaigns.length === 0 ? (
        <EmptyState
          title="No campaigns yet"
          description="Create your first campaign. BrandOS will generate a strategy and content from your brief."
          action={
            <Button variant="primary" onClick={handleNewCampaign} loading={isPending}>
              <Plus className="w-4 h-4" />
              Create your first campaign
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {campaigns.map(campaign => {
            const config = STATUS_CONFIG[campaign.status]
            return (
              <Card
                key={campaign.id}
                className="p-5 flex items-center gap-4 cursor-pointer hover:border-violet-200 transition-colors"
                onClick={() => router.push(`/dashboard/${brandId}/campaign/${campaign.id}`)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold text-gray-900 truncate">{campaign.name}</p>
                    <Badge variant={config.variant}>
                      <config.icon className="w-3 h-3" />
                      {config.label}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-500">
                    {campaign.channels?.length > 0 && (
                      <span>{campaign.channels.join(' · ')}</span>
                    )}
                    {campaign.channels?.length > 0 && <span>·</span>}
                    <span>{formatDate(campaign.created_at)}</span>
                  </div>
                </div>
                <span className="text-gray-300">→</span>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
