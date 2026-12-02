import { handlers } from '@/lib/auth'

// Force dynamic rendering to prevent build-time data collection
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export const { GET, POST } = handlers

