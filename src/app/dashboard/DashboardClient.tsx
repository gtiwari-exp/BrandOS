'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createBrand } from '@/lib/actions'
import type { Brand } from '@/lib/types'
import { Button, Input, Card } from '@/components/ui'
import { Plus, ArrowRight, Building2 } from 'lucide-react'

export default function DashboardClient({ brands }: { brands: Brand[] }) {
  const router = useRouter()
  const [showCreate, setShowCreate] = useState(brands.length === 0)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      try {
        const brand = await createBrand(formData)
        router.push(`/dashboard/${brand.id}`)
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to create brand')
      }
    })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-baseline gap-0.5">
          <span className="text-xl font-bold text-gray-900">Brand</span>
          <span className="text-xl font-bold text-violet-600">OS</span>
        </div>
        <form action="/auth/signout" method="post">
          <button type="submit" className="text-sm text-gray-500 hover:text-gray-700">
            Sign out
          </button>
        </form>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-16">
        {brands.length === 0 && !showCreate ? null : null}

        {/* Existing brands */}
        {brands.length > 0 && !showCreate && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Your brand workspaces</h1>
            <p className="text-gray-500 mb-8">Select a brand to continue.</p>

            <div className="flex flex-col gap-3 mb-8">
              {brands.map(brand => (
                <Card
                  key={brand.id}
                  className="p-5 flex items-center justify-between cursor-pointer hover:border-violet-300 transition-colors"
                  onClick={() => router.push(`/dashboard/${brand.id}`)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-violet-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{brand.name}</p>
                      {brand.industry && (
                        <p className="text-sm text-gray-500">{brand.industry}</p>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400" />
                </Card>
              ))}
            </div>

            <Button
              variant="secondary"
              onClick={() => setShowCreate(true)}
              className="w-full"
            >
              <Plus className="w-4 h-4" />
              Add another brand
            </Button>
          </div>
        )}

        {/* Create brand form */}
        {(showCreate || brands.length === 0) && (
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              {brands.length === 0 ? 'Create your brand workspace' : 'Add a brand'}
            </h1>
            <p className="text-gray-500 mb-8">
              This is where your brand&apos;s memory, campaigns, and intelligence live.
            </p>

            <Card className="p-6">
              <form onSubmit={handleCreate} className="flex flex-col gap-5">
                <Input
                  name="name"
                  label="Brand name"
                  placeholder="e.g. ThreadCo"
                  required
                  autoFocus
                />
                <Input
                  name="industry"
                  label="Industry (optional)"
                  placeholder="e.g. Sustainable Apparel"
                />

                {error && (
                  <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                <div className="flex gap-3 mt-1">
                  {brands.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setShowCreate(false)}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    loading={isPending}
                    className="flex-1"
                  >
                    Create workspace
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
