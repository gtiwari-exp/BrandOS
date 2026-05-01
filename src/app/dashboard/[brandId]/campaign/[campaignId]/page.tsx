import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getCampaign, getContentItems } from '@/lib/actions'
import CampaignClient from './CampaignClient'

export default async function CampaignPage({
  params,
}: {
  params: Promise<{ brandId: string; campaignId: string }>
}) {
  const { brandId, campaignId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 'new' is a special route — redirect to create
  if (campaignId === 'new') {
    const { createCampaign } = await import('@/lib/actions')
    const id = await createCampaign(brandId)
    redirect(`/dashboard/${brandId}/campaign/${id}`)
  }

  const [campaign, contentItems] = await Promise.all([
    getCampaign(campaignId),
    getContentItems(campaignId),
  ])

  if (!campaign) redirect(`/dashboard/${brandId}`)

  return (
    <CampaignClient
      brandId={brandId}
      initialCampaign={campaign}
      initialContentItems={contentItems}
    />
  )
}
