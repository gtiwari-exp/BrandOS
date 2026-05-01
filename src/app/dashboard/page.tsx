import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getBrands } from '@/lib/actions'
import DashboardClient from './DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const brands = await getBrands()

  // If user has one brand, go directly to it
  if (brands.length === 1) {
    redirect(`/dashboard/${brands[0].id}`)
  }

  return <DashboardClient brands={brands} />
}
