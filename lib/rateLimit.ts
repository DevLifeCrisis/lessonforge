/**
 * Rate limiter with Upstash Redis (primary) and in-memory fallback.
 * Falls back to local Map when UPSTASH_REDIS_REST_URL is not configured.
 */

import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

// ── Types ───────────────────────────────────────────────

export interface RateLimitConfig {
  /** Max requests allowed per window */
  limit: number
  /** Window duration in milliseconds */
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetAt: number
}

// ── In-memory fallback ──────────────────────────────────

interface RateEntry {
  count: number
  windowStart: number
}

const memStore = new Map<string, RateEntry>()

function memoryRateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now()
  const entry = memStore.get(identifier)

  if (!entry || now - entry.windowStart > config.windowMs) {
    memStore.set(identifier, { count: 1, windowStart: now })
    return { allowed: true, remaining: config.limit - 1, resetAt: now + config.windowMs }
  }

  if (entry.count >= config.limit) {
    return { allowed: false, remaining: 0, resetAt: entry.windowStart + config.windowMs }
  }

  entry.count += 1
  return { allowed: true, remaining: config.limit - entry.count, resetAt: entry.windowStart + config.windowMs }
}

// ── Upstash-backed limiter cache ────────────────────────

const upstashLimiters = new Map<string, Ratelimit>()

function getUpstashLimiter(prefix: string, config: RateLimitConfig): Ratelimit {
  const key = `${prefix}:${config.limit}:${config.windowMs}`
  let limiter = upstashLimiters.get(key)
  if (!limiter) {
    const windowSec = Math.max(1, Math.ceil(config.windowMs / 1000))
    limiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(config.limit, `${windowSec} s`),
      prefix: `rl:${prefix}`,
    })
    upstashLimiters.set(key, limiter)
  }
  return limiter
}

// ── Public API ──────────────────────────────────────────

const useUpstash = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)

export async function rateLimit(identifier: string, config: RateLimitConfig): Promise<RateLimitResult> {
  if (!useUpstash) {
    return memoryRateLimit(identifier, config)
  }

  try {
    const prefix = identifier.split(':')[0] || 'default'
    const limiter = getUpstashLimiter(prefix, config)
    const result = await limiter.limit(identifier)
    return {
      allowed: result.success,
      remaining: result.remaining,
      resetAt: result.reset,
    }
  } catch (err) {
    // Upstash failure → fall back to memory so the app doesn't break
    console.error('[rate-limit] Upstash error, falling back to memory:', err)
    return memoryRateLimit(identifier, config)
  }
}

/**
 * Extract a meaningful identifier from the request headers.
 * Falls back to a fixed string if no IP is available (e.g. local dev).
 */
export function getRequestIdentifier(req: Request, prefix: string): string {
  const forwarded = req.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown'
  return `${prefix}:${ip}`
}
