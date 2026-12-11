import NextAuth from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { CredentialsSignin } from 'next-auth'
import { clearFailures, clientIp, isLocked, recordFailure, type ThrottleHooks } from './login-throttle'
import { hashIdentifier, logSecurityEvent, type SecurityEventInput } from './security-events'
import { redact, safeErrorSummary } from './log-redaction'

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12
const SESSION_UPDATE_AGE_SECONDS = 60 * 60
const AUTHZ_REFRESH_SECONDS = 5 * 60

function passwordFingerprint(password: string | null | undefined) {
  return hashIdentifier(password || '-', 'resource')
}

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
      const ip = clientIp(request as Request)
      const throttle = [
        { kind: 'email' as const, value: rawEmail },
        { kind: 'ip' as const, value: ip },
      ]
      const audit = (fields: Omit<SecurityEventInput, 'route' | 'ip' | 'account' | 'provider'>) =>
        logSecurityEvent({ ...fields, route: request as Request, ip, account: rawEmail, provider: 'credentials' })
      const throttleHooks: ThrottleHooks = {
        onLocked: (kind, failures) =>
          audit({ event: 'auth.login_throttled', outcome: 'blocked', reason: `lock_applied_${kind}`, count: failures }),
      }
      const fail = async (reason: string) => {
        audit({ event: 'auth.login_failure', outcome: 'failure', reason })
        if (!(await recordFailure(throttle, throttleHooks))) {
          audit({ event: 'auth.login_throttled', outcome: 'blocked', level: 'error', reason: 'throttle_write_failed' })
          throw new TooManyAttempts()
        }
        return null
      }
      try {
        if (await isLocked(throttle)) {
          audit({ event: 'auth.login_throttled', outcome: 'blocked', reason: 'locked' })
          throw new TooManyAttempts()
        }
      } catch (error) {
        if (error instanceof TooManyAttempts) throw error
        audit({ event: 'auth.login_throttled', outcome: 'blocked', level: 'error', reason: 'lockout_unavailable' })
        throw new TooManyAttempts()
      }
      try {
        if (!credentials?.email || !credentials?.password) {
          audit({ event: 'auth.login_failure', outcome: 'failure', reason: 'missing_credentials' })
          return null
        }

        const email = typeof credentials.email === 'string' ? credentials.email : ''
        const password = typeof credentials.password === 'string' ? credentials.password : ''

        if (!email || !password) {
          audit({ event: 'auth.login_failure', outcome: 'failure', reason: 'missing_credentials' })
          return null
        }

        const prisma = getPrisma()
        const user = await prisma.user.findUnique({
          where: { email },
        })

        if (!user) return await fail('unknown_account')
        if (!user.password) return await fail('no_local_password')

        const isPasswordValid = await bcrypt.compare(
          password,
          user.password
        )

        if (!isPasswordValid) return await fail('bad_password')
        await clearFailures(throttle.slice(0, 1))
        audit({ event: 'auth.login_success', outcome: 'success', userId: user.id, role: user.role })

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          image: user.image,
        }
      } catch (error) {
        if (error instanceof TooManyAttempts) throw error
        audit({ event: 'auth.login_failure', outcome: 'failure', level: 'error', reason: 'internal_error' })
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
      console.warn('PrismaAdapter initialization skipped:', safeErrorSummary(error))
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
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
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
      const refuse = (reason: string, level?: 'error') => {
        logSecurityEvent({ event: 'auth.login_failure', outcome: 'failure', level, reason, provider: 'google', account: email, route: '/api/auth/callback/google' })
        return '/login?error=GoogleNoAccount'
      }
      if (!email) return refuse('google_no_email')
      if (profile?.email_verified === false) return refuse('google_email_unverified')
      try {
        const existing = await getPrisma().user.findUnique({ where: { email }, select: { id: true } })
        return existing ? true : refuse('google_no_account')
      } catch {
        return refuse('internal_error', 'error')
      }
    },
    async jwt({ token, user }: { token: any; user?: any }) {
      if (user) {
        token.role = user.role
        token.id = user.id
        // Connexion Google : on reprend le compte de l'application (rôle, identifiant) par l'e-mail.
        if (!user.role && user.email) {
          try {
            const account = await getPrisma().user.findUnique({
              where: { email: String(user.email).toLowerCase() },
              select: { id: true, role: true, password: true },
            })
            if (account) {
              token.id = account.id
              token.role = account.role
              token.pwdFp = passwordFingerprint(account.password)
            }
          } catch {
            // Prisma/Edge indisponible : ne pas casser le middleware.
          }
        } else if (token.id) {
          try {
            const row = await getPrisma().user.findUnique({
              where: { id: String(token.id) },
              select: { role: true, password: true },
            })
            if (row) {
              token.role = row.role
              token.pwdFp = passwordFingerprint(row.password)
            }
          } catch {
            // Prisma/Edge indisponible : ne pas casser le middleware.
          }
        }
        token.authzCheckedAt = Math.floor(Date.now() / 1000)
      } else if (token?.id) {
        const now = Math.floor(Date.now() / 1000)
        const last = typeof token.authzCheckedAt === 'number' ? token.authzCheckedAt : 0
        if (now - last >= AUTHZ_REFRESH_SECONDS) {
          try {
            const row = await getPrisma().user.findUnique({
              where: { id: String(token.id) },
              select: { role: true, password: true },
            })
            if (!row) return null
            const fp = passwordFingerprint(row.password)
            if (token.pwdFp && fp && token.pwdFp !== fp) return null
            token.role = row.role
            token.pwdFp = fp
            token.authzCheckedAt = now
          } catch {
            // Prisma/Edge indisponible : ignorer le refresh périodique.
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
  events: {
    async signIn({ user, account }: { user?: any; account?: any }) {
      // Les connexions par identifiants sont journalisées dans authorize (avec l'IP).
      if (!account?.provider || account.provider === 'credentials') return
      logSecurityEvent({
        event: 'auth.login_success',
        outcome: 'success',
        provider: account.provider,
        userId: user?.id,
        role: user?.role,
        route: `/api/auth/callback/${account.provider}`,
      })
    },
    async signOut(message: any) {
      const token = message?.token
      logSecurityEvent({
        event: 'auth.logout',
        outcome: 'success',
        userId: typeof token?.id === 'string' ? token.id : undefined,
        role: typeof token?.role === 'string' ? token.role : undefined,
        route: '/api/auth/signout',
      })
    },
  },
  logger: {
    error(error: Error) {
      const type = (error as { type?: string })?.type
      if (type === 'CredentialsSignin') return
      console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', logger: 'auth', type, ...(redact(error) as object) }))
    },
    warn(code: string) {
      console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'warn', logger: 'auth', code }))
    },
    debug(message: string, metadata?: unknown) {
      if (process.env.NODE_ENV !== 'development') return
      console.debug(JSON.stringify({ ts: new Date().toISOString(), level: 'debug', logger: 'auth', message: redact(message), metadata: redact(metadata) }))
    },
  },
  debug: process.env.NODE_ENV === 'development',
})

