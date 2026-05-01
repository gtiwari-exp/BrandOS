import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getMemory } from '@/lib/actions'
import MemoryClient from './MemoryClient'

export default async function MemoryPage({
  params,
}: {
  params: Promise<{ brandId: string }>
}) {
  const { brandId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const memory = await getMemory(brandId)

  return <MemoryClient brandId={brandId} initialMemory={memory} />
}
