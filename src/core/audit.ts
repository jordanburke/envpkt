import { $, Cond, Do, List, Map, Option, Set } from "functype"

import { makeEnvNamer } from "./namespace.js"
import type { EnvpktConfig } from "./schema.js"
import type {
  AliasTable,
  AuditResult,
  EnvAuditResult,
  EnvDriftStatus,
  HealthStatus,
  SecretHealth,
  SecretStatus,
} from "./types.js"

const MS_PER_DAY = 86_400_000
const WARN_BEFORE_DAYS = 30

const daysBetween = (from: Date, to: Date): number => Math.floor((to.getTime() - from.getTime()) / MS_PER_DAY)

const parseDate = (dateStr: string): Option<Date> => {
  const d = new Date(`${dateStr}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? Option<Date>(undefined) : Option(d)
}

/** The only operations audit needs on the fnox key set — satisfied by both functype's Set and the built-in. */
type KeyLookup = { readonly size: number; readonly has: (key: string) => boolean }

const classifySecret = (
  key: string,
  meta: NonNullable<EnvpktConfig["secret"]>[string],
  fnoxKeys: KeyLookup,
  staleWarningDays: number,
  requireExpiration: boolean,
  requireService: boolean,
  today: Date,
): SecretHealth => {
  const created = Option(meta.created).flatMap(parseDate)
  const expires = Option(meta.expires).flatMap(parseDate)
  const lastRotated = Option(meta.last_rotated_at).flatMap(parseDate)
  const rotationUrl = Option(meta.rotation_url)
  const purpose = Option(meta.purpose)
  const service = Option(meta.service)

  const daysRemaining = expires.map((exp) => daysBetween(today, exp))

  // Staleness is measured from last_rotated_at when present, else falls back to created.
  const staleFromRotation = lastRotated.isSome()
  const staleReference: Option<Date> = staleFromRotation ? lastRotated : created
  const daysSinceRotation = staleReference.map((d) => daysBetween(d, today))

  const isExpired = daysRemaining.fold(
    () => false,
    (d) => d < 0,
  )
  const isExpiringSoon = daysRemaining.fold(
    () => false,
    (d) => d >= 0 && d <= WARN_BEFORE_DAYS,
  )
  const isStale = daysSinceRotation.fold(
    () => false,
    (d) => d > staleWarningDays,
  )
  const hasSealed = !!meta.encrypted_value
  // external: value lives outside envpkt (CF/Vault/etc). It is never "missing" —
  // absence of a sealed/fnox value is expected — but expiry/staleness still apply.
  const isExternal = meta.external === true
  const isMissing = !isExternal && fnoxKeys.size > 0 && !fnoxKeys.has(key) && !hasSealed

  const isMissingMetadata = (requireExpiration && expires.isNone()) || (requireService && service.isNone())

  const issues: ReadonlyArray<string> = [
    ...(isExpired ? ["Secret has expired"] : []),
    ...(isExpiringSoon
      ? [
          `Expires in ${daysRemaining.fold(
            () => "?",
            (d) => String(d),
          )} days`,
        ]
      : []),
    ...(isStale
      ? [
          `Secret is stale (${staleFromRotation ? "last rotated" : "created"} ${daysSinceRotation.fold(
            () => "?",
            (d) => String(d),
          )} days ago)`,
        ]
      : []),
    ...(isMissing ? ["Key not found in fnox"] : []),
    ...expires.fold<ReadonlyArray<string>>(
      () => (requireExpiration ? ["Missing required expiration date"] : []),
      () => [],
    ),
    ...service.fold<ReadonlyArray<string>>(
      () => (requireService ? ["Missing required service"] : []),
      () => [],
    ),
  ]

  const status: SecretStatus = Cond.of<SecretStatus>()
    .when(isExpired, "expired")
    .elseWhen(isMissing, "missing")
    .elseWhen(isMissingMetadata, "missing_metadata")
    .elseWhen(isExpiringSoon, "expiring_soon")
    .elseWhen(isStale, "stale")
    .elseWhen(isExternal, "external")
    .else("healthy")

  return {
    key,
    service,
    status,
    days_remaining: daysRemaining,
    rotation_url: rotationUrl,
    purpose,
    created: Option(meta.created),
    expires: Option(meta.expires),
    last_rotated_at: Option(meta.last_rotated_at),
    issues: List(issues),
    alias_of: Option<string>(undefined),
  }
}

/**
 * Build a SecretHealth row for an alias entry. Status is inherited from the
 * target; metadata (purpose, tags) comes from the alias entry itself where
 * set, otherwise falls through to the target so operators see context.
 */
const classifyAlias = (
  key: string,
  meta: NonNullable<EnvpktConfig["secret"]>[string],
  targetHealth: SecretHealth,
  targetRef: string,
): SecretHealth => ({
  key,
  service: targetHealth.service,
  status: targetHealth.status,
  days_remaining: targetHealth.days_remaining,
  rotation_url: targetHealth.rotation_url,
  purpose: Option(meta.purpose).fold<Option<string>>(
    () => targetHealth.purpose,
    (v) => Option(v),
  ),
  created: targetHealth.created,
  expires: targetHealth.expires,
  last_rotated_at: targetHealth.last_rotated_at,
  issues: List<string>([]),
  alias_of: Option(targetRef),
})

export const computeAudit = (
  config: EnvpktConfig,
  fnoxKeys?: ReadonlySet<string>,
  today?: Date,
  aliasTable?: AliasTable,
): AuditResult => {
  const now = today ?? new Date()
  const lifecycle = config.lifecycle ?? {}
  const staleWarningDays = lifecycle.stale_warning_days ?? 90
  const requireExpiration = lifecycle.require_expiration ?? false
  const requireService = lifecycle.require_service ?? false

  const keys: KeyLookup = fnoxKeys ?? Set.empty<string>()
  const secretEntries = config.secret ?? {}

  // Non-alias entries: classify normally
  const nonAliasEntries = Object.entries(secretEntries).filter(([, meta]) => meta.from_key === undefined)
  const aliasEntries = Object.entries(secretEntries).filter(([, meta]) => meta.from_key !== undefined)

  const nonAliasHealth = nonAliasEntries.map(([key, meta]) =>
    classifySecret(key, meta, keys, staleWarningDays, requireExpiration, requireService, now),
  )
  const healthByKey = Map<string, SecretHealth>(nonAliasHealth.map((h) => [h.key, h] as const))

  // Alias entries: inherit status from target.
  // Prefer the pre-validated aliasTable when provided (e.g. from bootSafe),
  // but fall back to parsing meta.from_key directly so audit works standalone
  // without requiring callers to plumb the alias table through.
  const parseTargetKey = (from_key: string): Option<string> => {
    const match = from_key.match(/^secret\.(.+)$/)
    return Option(match?.[1])
  }

  const aliasHealth = aliasEntries.map(([key, meta]) => {
    const tableEntry = aliasTable?.entries.get(`secret.${key}`)
    const targetKey: Option<string> = Option(tableEntry?.targetKey).fold(
      () => Option(meta.from_key).flatMap(parseTargetKey),
      (k) => Option(k),
    )
    const targetHealth = targetKey.flatMap((k) => healthByKey.get(k))
    const targetRef = Option(meta.from_key)
      .fold<Option<string>>(
        () => targetKey.map((k) => `secret.${k}`),
        (v) => Option(v),
      )
      .getOrElse(() => "")

    return targetHealth.fold<SecretHealth>(
      () => ({
        key,
        service: Option(meta.service),
        status: "missing" as SecretStatus,
        days_remaining: Option<number>(undefined),
        rotation_url: Option(meta.rotation_url),
        purpose: Option(meta.purpose),
        created: Option(meta.created),
        expires: Option(meta.expires),
        last_rotated_at: Option(meta.last_rotated_at),
        issues: List<string>(["Alias target not resolvable"]),
        alias_of: Option(targetRef),
      }),
      (health) => classifyAlias(key, meta, health, targetRef),
    )
  })

  const secrets = List([...nonAliasHealth, ...aliasHealth])

  // Count orphaned: non-alias secret entries that don't have a corresponding fnox key.
  // Only count when fnox keys are available. External entries are excluded — their
  // value lives outside envpkt/fnox by design, so absence from fnox is expected.
  const orphaned =
    keys.size > 0 ? nonAliasEntries.filter(([k, meta]) => !keys.has(k) && meta.external !== true).length : 0

  const total = secrets.size
  const expired = secrets.count((s) => s.status === "expired")
  const missing = secrets.count((s) => s.status === "missing")
  const missing_metadata = secrets.count((s) => s.status === "missing_metadata")
  const expiring_soon = secrets.count((s) => s.status === "expiring_soon")
  const stale = secrets.count((s) => s.status === "stale")
  const external = secrets.count((s) => s.status === "external")
  const healthy = secrets.count((s) => s.status === "healthy")
  const aliases = aliasHealth.length

  const status: HealthStatus = Cond.of<HealthStatus>()
    .when(expired > 0 || missing > 0, "critical")
    .elseWhen(expiring_soon > 0 || stale > 0 || missing_metadata > 0, "degraded")
    .else("healthy")

  return {
    status,
    secrets,
    total,
    healthy,
    expiring_soon,
    expired,
    stale,
    missing,
    missing_metadata,
    external,
    orphaned,
    aliases,
    identity: config.identity,
  }
}

/** EnvAuditResult as plain JSON data: `alias_of` is the reference string or null, not an Option */
export const envAuditToJson = (result: EnvAuditResult): Record<string, unknown> => ({
  ...result,
  entries: result.entries.map((entry) => ({
    ...entry,
    alias_of: entry.alias_of.fold<string | null>(
      () => null,
      (ref) => ref,
    ),
  })),
})

export const computeEnvAudit = (
  config: EnvpktConfig,
  // eslint-disable-next-line functype/prefer-option -- process.env uses string | undefined natively
  env: Readonly<Record<string, string | undefined>> = process.env,
): EnvAuditResult => {
  const envEntries = config.env ?? {}

  // The live environment holds wire names (e.g. ACME__LOG_LEVEL), so drift is
  // measured against the namespaced name, not the logical key.
  const namer = makeEnvNamer(config)
  const envWire = (key: string): string => namer(key, envEntries[key]?.namespace)

  const resolveEffectiveDefault = (entry: NonNullable<EnvpktConfig["env"]>[string]): string => {
    const viaAlias = Do(function* (): Generator<Option<unknown>, string, never> {
      const fk = yield* $(Option(entry.from_key))
      const targetKey = yield* $(Option(fk.match(/^env\.(.+)$/)?.[1]))
      const targetEntry = yield* $(Option(envEntries[targetKey]))
      return yield* $(Option(targetEntry.value))
    }) as Option<string>
    return viaAlias.getOrElse(() => entry.value ?? "")
  }

  const entries = Object.entries(envEntries).map(([key, entry]) => {
    const currentValue = env[envWire(key)]
    const effectiveDefault = resolveEffectiveDefault(entry)

    const status: EnvDriftStatus = Cond.of<EnvDriftStatus>()
      .when(currentValue === undefined, "missing")
      .elseWhen(currentValue !== effectiveDefault, "overridden")
      .else("default")

    return {
      key,
      defaultValue: effectiveDefault,
      currentValue,
      status,
      purpose: entry.purpose,
      alias_of: Option(entry.from_key),
    }
  })

  return {
    entries,
    total: entries.length,
    defaults_applied: entries.filter((e) => e.status === "default").length,
    overridden: entries.filter((e) => e.status === "overridden").length,
    missing: entries.filter((e) => e.status === "missing").length,
  }
}
