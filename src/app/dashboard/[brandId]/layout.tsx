import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getBrands } from '@/lib/actions'
import BrandLayoutClient from './BrandLayoutClient'

export default async function BrandLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ brandId: string }>
}) {
  const { brandId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const brands = await getBrands()
  const currentBrand = brands.find(b => b.id === brandId)
  if (!currentBrand) redirect('/dashboard')

  return (
    <BrandLayoutClient brand={currentBrand} brands={brands}>
      {children}
    </BrandLayoutClient>
  )
}
