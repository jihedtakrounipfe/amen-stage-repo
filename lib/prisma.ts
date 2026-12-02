import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function isValidDatabaseUrl(url: string | undefined): boolean {
  if (!url) return false
  return url.startsWith('mysql://')
}

function createPrismaClient() {
  // Validate DATABASE_URL before creating client
  // This prevents Prisma from throwing validation errors during build
  if (!isValidDatabaseUrl(process.env.DATABASE_URL)) {
    throw new Error('DATABASE_URL is not set or invalid. It must start with mysql://')
  }
  
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })
}

// Lazy initialization - only create client when actually needed
// This prevents Prisma from trying to connect during build
let _prisma: PrismaClient | undefined = undefined

function getPrismaClient(): PrismaClient {
  if (_prisma) {
    return _prisma
  }
  
  if (globalForPrisma.prisma) {
    _prisma = globalForPrisma.prisma
    return _prisma
  }
  
  _prisma = createPrismaClient()
  
  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = _prisma
  }
  
  return _prisma
}

// Create a mock object that throws when accessed
function createMockPrisma() {
  return new Proxy({} as any, {
    get(_target, prop) {
      if (prop === 'then' || prop === Symbol.toStringTag || prop === 'constructor' || prop === Symbol.toPrimitive) {
        return undefined
      }
      // Return a function that throws when called
      return () => {
        throw new Error('DATABASE_URL is not configured. Please set DATABASE_URL environment variable with a valid MySQL connection string (starting with mysql://)')
      }
    },
  })
}

// Export a proxy that lazily initializes PrismaClient only when accessed
// This prevents instantiation during build
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    // Skip special properties that might be checked during build
    if (prop === 'then' || prop === Symbol.toStringTag || prop === 'constructor' || prop === Symbol.toPrimitive) {
      return undefined
    }
    
    // Check if DATABASE_URL is valid before trying to create client
    if (!isValidDatabaseUrl(process.env.DATABASE_URL)) {
      // Return a mock that throws when methods are called
      const mock = createMockPrisma()
      const value = (mock as any)[prop]
      if (typeof value === 'function') {
        return value.bind(mock)
      }
      return value
    }
    
    try {
      const client = getPrismaClient()
      const value = (client as any)[prop]
      
      // If it's a function, bind it to the client
      if (typeof value === 'function') {
        return value.bind(client)
      }
      
      // If it's an object (like a model), return it directly
      return value
    } catch (error) {
      // If Prisma fails to initialize, return a mock that throws
      const mock = createMockPrisma()
      const value = (mock as any)[prop]
      if (typeof value === 'function') {
        return value.bind(mock)
      }
      return value
    }
  },
})

