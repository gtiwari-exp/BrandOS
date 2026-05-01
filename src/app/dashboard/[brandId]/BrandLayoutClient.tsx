'use client'

import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import type { Brand } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  Brain, FileText, Sparkles, Calendar, BarChart3,
  ChevronDown, Plus, Building2, LogOut
} from 'lucide-react'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  description: string
}

function getNavItems(brandId: string): NavItem[] {
  return [
    {
      href: `/dashboard/${brandId}/memory`,
      label: 'Brand Memory',
      icon: Brain,
      description: 'Tone, audiences, learnings',
    },
    {
      href: `/dashboard/${brandId}/campaign/new`,
      label: 'New campaign',
      icon: Plus,
      description: 'Brief & strategy',
    },
    {
      href: `/dashboard/${brandId}`,
      label: 'Campaigns',
      icon: FileText,
      description: 'All campaigns',
    },
  ]
}

export default function BrandLayoutClient({
  brand,
  brands,
  children,
}: {
  brand: Brand
  brands: Brand[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [showBrandMenu, setShowBrandMenu] = useState(false)
  const supabase = createClient()

  const navItems = getNavItems(brand.id)

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const isActive = (href: string) => {
    if (href === `/dashboard/${brand.id}`) {
      return pathname === href
    }
    return pathname.startsWith(href)
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
        {/* Logo + Brand selector */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-baseline gap-0.5 mb-3">
            <span className="text-base font-bold text-gray-900">Brand</span>
            <span className="text-base font-bold text-violet-600">OS</span>
          </div>

          {/* Brand selector button */}
          <button
            onClick={() => setShowBrandMenu(!showBrandMenu)}
            className={cn(
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left',
              'text-sm font-medium text-gray-900 hover:bg-gray-50 transition-colors'
            )}
          >
            <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5 text-violet-600" />
            </div>
            <span className="flex-1 truncate">{brand.name}</span>
            <ChevronDown className={cn('w-3.5 h-3.5 text-gray-400 transition-transform', showBrandMenu && 'rotate-180')} />
          </button>

          {/* Brand dropdown */}
          {showBrandMenu && (
            <div className="mt-1 border border-gray-200 rounded-xl shadow-sm bg-white overflow-hidden">
              {brands.map(b => (
                <button
                  key={b.id}
                  onClick={() => { router.push(`/dashboard/${b.id}`); setShowBrandMenu(false) }}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-gray-50',
                    b.id === brand.id ? 'text-violet-700 font-medium' : 'text-gray-700'
                  )}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{b.name}</span>
                </button>
              ))}
              <div className="border-t border-gray-100">
                <button
                  onClick={() => { router.push('/dashboard'); setShowBrandMenu(false) }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add brand
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 flex flex-col gap-1">
          <p className="text-xs font-semibold text-gray-400 tracking-widest uppercase px-2 mb-2">
            Workspace
          </p>
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors',
                isActive(item.href)
                  ? 'bg-violet-50 text-violet-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <item.icon className={cn(
                'w-4 h-4 shrink-0',
                isActive(item.href) ? 'text-violet-600' : 'text-gray-400'
              )} />
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Sign out */}
        <div className="p-3 border-t border-gray-200">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 px-2.5 py-2 w-full rounded-lg text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
