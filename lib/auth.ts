import NextAuth from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { CredentialsSignin } from 'next-auth'
import { clearFailures, clientIp, isLocked, recordFailure } from './login-throttle'

/** Trop d'essais : la page de connexion affiche un message dédié (code « locked »). */
class TooManyAttempts extends CredentialsSignin {
  code = 'locked'
}
import { UserRole } from '@prisma/client'

// Lazy import of prisma to prevent instantiation during build
function getPrisma() {
  return require('./prisma').prisma
}

// Build providers array conditionally
const providers = []

// Only add GoogleProvider if credentials are configured
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Google vérifie l'adresse : on rattache la connexion Google au compte existant de même e-mail.
      // La création de compte par Google est refusée plus bas (callback signIn).
      allowDangerousEmailAccountLinking: true,
    })
  )
}

// Always add CredentialsProvider
providers.push(
  CredentialsProvider({
    name: 'Credentials',
    credentials: {
      email: { label: 'Email', type: 'email' },
      password: { label: 'Password', type: 'password' },
    },
    async authorize(credentials, request) {
      // Hors du try : le blocage doit remonter tel quel jusqu'à la page de connexion.
      const rawEmail = typeof credentials?.email === 'string' ? credentials.email.trim().toLowerCase() : ''
      const throttle = [
        { kind: 'email' as const, value: rawEmail },
        { kind: 'ip' as const, value: clientIp(request as Request) },
      ]
      if (await isLocked(throttle)) throw new TooManyAttempts()
      try {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const email = typeof credentials.email === 'string' ? credentials.email : ''
        const password = typeof credentials.password === 'string' ? credentials.password : ''

        if (!email || !password) {
          return null
        }

        const prisma = getPrisma()
        const user = await prisma.user.findUnique({
          where: { email },
        })

        if (!user || !user.password) {
          await recordFailure(throttle)
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          password,
          user.password
        )

        if (!isPasswordValid) {
          await recordFailure(throttle)
          return null
        }
        await clearFailures(throttle.slice(0, 1))

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          image: user.image,
        }
      } catch (error) {
        console.error('Authorization error:', error)
        return null
      }
    },
  })
)

// Only use adapter if DATABASE_URL is available and we have OAuth providers
// Since we're using JWT strategy, adapter is optional and only needed for OAuth
// We'll make it conditional to avoid connection attempts during build
let adapter: any = undefined

// Only create adapter if DATABASE_URL is available and we have OAuth providers
// Since we're using JWT strategy, adapter is optional and only needed for OAuth
// We'll make it lazy to avoid connection attempts during build
const hasOAuth = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
if (process.env.DATABASE_URL && hasOAuth) {
  try {
    // Lazy load prisma only when adapter is needed
    const prisma = getPrisma()
    adapter = PrismaAdapter(prisma) as any
  } catch (error) {
    // Silently fail during build if Prisma is not available
    if (process.env.NODE_ENV !== 'production') {
      console.warn('PrismaAdapter initialization skipped:', error)
    }
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Adapter is optional when using JWT strategy
  // Only needed for OAuth providers that require database storage
  adapter,
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  // Plusieurs domaines publics pointent vers le même déploiement
  // (amenglobal.tn, tritonismotors.com, shop.tritonis.ca, admin.*) : l'URL doit être déduite de la requête.
  trustHost: true,
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers,
  session: {
    strategy: 'jwt',
  },
  // Cookie host-only (sans Domain fixe) : fonctionne sur www.tritonismotors.com,
  // shop.tritonis.ca, *.vercel.app, etc. — chacun sur son propre hôte.
  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === 'production'
          ? '__Secure-authjs.session-token'
          : 'authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  callbacks: {
    /**
     * Google sert seulement à se connecter : l'adresse Google doit appartenir à un compte déjà créé
     * (Utilisateurs). Aucune inscription par Google.
     */
    async signIn({ account, profile, user }: { account?: any; profile?: any; user?: any }) {
      if (account?.provider !== 'google') return true
      const email = String(profile?.email ?? user?.email ?? '').trim().toLowerCase()
      if (!email || profile?.email_verified === false) return '/login?error=GoogleNoAccount'
      try {
        const existing = await getPrisma().user.findUnique({ where: { email }, select: { id: true } })
        return existing ? true : '/login?error=GoogleNoAccount'
      } catch (error) {
        console.error('Google sign-in check failed:', error)
        return '/login?error=GoogleNoAccount'
      }
    },
    async jwt({ token, user }: { token: any; user?: any }) {
      if (user) {
        token.role = user.role
        token.id = user.id
        // Connexion Google : on reprend le compte de l'application (rôle, identifiant) par l'e-mail.
        if (!user.role && user.email) {
          const account = await getPrisma().user.findUnique({ where: { email: String(user.email).toLowerCase() }, select: { id: true, role: true } })
          if (account) {
            token.id = account.id
            token.role = account.role
          }
        }
      }
      return token
    },
    async session({ session, token }: { session: any; token: any }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as UserRole
      }
      return session
    },
  },
  debug: process.env.NODE_ENV === 'development',
})

// Export authOptions for backward compatibility
export const authOptions = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  trustHost: true,
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers,
  session: {
    strategy: 'jwt' as const,
  },
}

