import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getCampaigns, getMemory } from '@/lib/actions'
import { getMemoryCompleteness } from '@/lib/memory'
import BrandHomeClient from './BrandHomeClient'

export default async function BrandHomePage({
  params,
}: {
  params: Promise<{ brandId: string }>
}) {
  const { brandId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [campaigns, memory] = await Promise.all([
    getCampaigns(brandId),
    getMemory(brandId),
  ])

  const completeness = getMemoryCompleteness(memory)

  return (
    <BrandHomeClient
      brandId={brandId}
      campaigns={campaigns}
      memoryCompleteness={completeness}
    />
  )
}
