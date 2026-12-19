import { FormatRegistry, type Static, Type } from "@sinclair/typebox"

// Register format validators for TypeBox runtime checking
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const URI_RE = /^https?:\/\/.+/

if (!FormatRegistry.Has("date")) {
  FormatRegistry.Set("date", (v) => DATE_RE.test(v))
}
if (!FormatRegistry.Has("uri")) {
  FormatRegistry.Set("uri", (v) => URI_RE.test(v))
}

// --- Reusable enums ---

export const ConsumerType = Type.Union(
  [Type.Literal("agent"), Type.Literal("service"), Type.Literal("developer"), Type.Literal("ci")],
  { description: "Classification of the agent's consumer type" },
)
export type ConsumerType = Static<typeof ConsumerType>

// --- Identity ---

export const IdentitySchema = Type.Object(
  {
    name: Type.String({ description: "Display name" }),
    consumer: Type.Optional(ConsumerType),
    description: Type.Optional(Type.String({ description: "Description or role" })),
    capabilities: Type.Optional(
      Type.Array(Type.String(), { description: "List of capabilities this identity provides" }),
    ),
    expires: Type.Optional(Type.String({ format: "date", description: "Credential expiration date (YYYY-MM-DD)" })),
    services: Type.Optional(Type.Array(Type.String(), { description: "Service dependencies" })),
    key_file: Type.Optional(Type.String({ description: "Path to age identity file (relative to config directory)" })),
    recipient: Type.Optional(Type.String({ description: "Age public key for encryption" })),
    secrets: Type.Optional(Type.Array(Type.String(), { description: "Secret keys needed from the catalog" })),
  },
  { description: "Identity and capabilities of the principal using this envpkt" },
)
export type Identity = Static<typeof IdentitySchema>
/** @deprecated Use `Identity` instead */
export type AgentIdentity = Identity
/** @deprecated Use `IdentitySchema` instead */
export const AgentIdentitySchema = IdentitySchema

// --- Namespace ---

export const NamespaceSchema = Type.Object(
  {
    prefix: Type.String({
      description: "Namespace prefix applied to all injected env/secret names (e.g. 'ACME' -> ACME__API_KEY)",
    }),
    separator: Type.Optional(
      Type.String({
        default: "__",
        description:
          "Separator between prefix and key. Default '__' (shell-safe). Note: '.' and ':' are not valid in shell identifiers.",
      }),
    ),
  },
  { description: "Optional namespace/package prefix for injected environment variable names" },
)
export type Namespace = Static<typeof NamespaceSchema>

// --- MCP Header Binding ---

export const McpHeaderSchema = Type.Object(
  {
    server: Type.String({ minLength: 1, description: "MCP server name, as keyed in .mcp.json" }),
    header: Type.Optional(
      Type.String({ default: "Authorization", minLength: 1, description: "HTTP header name to send the secret in" }),
    ),
    scheme: Type.Optional(
      Type.String({
        default: "Bearer",
        description: "Prefix placed before the value (e.g. 'Bearer'). Empty string sends the raw value.",
      }),
    ),
  },
  { description: "Send this secret as an HTTP header to an MCP server" },
)
export type McpHeader = Static<typeof McpHeaderSchema>

// --- Secret Metadata ---

export const SecretMetaSchema = Type.Object(
  {
    // Tier 1: scan-first
    service: Type.Optional(Type.String({ description: "Service or system this secret authenticates to" })),
    expires: Type.Optional(Type.String({ format: "date", description: "Date the secret expires (YYYY-MM-DD)" })),
    rotation_url: Type.Optional(
      Type.String({ format: "uri", description: "URL or reference for secret rotation procedure" }),
    ),
    // Tier 2: context
    purpose: Type.Optional(Type.String({ description: "Why this secret exists and what it enables" })),
    comment: Type.Optional(Type.String({ description: "Free-form annotation or note" })),
    capabilities: Type.Optional(
      Type.Array(Type.String(), { description: "What operations this secret grants (e.g. read, write, admin)" }),
    ),
    created: Type.Optional(
      Type.String({ format: "date", description: "Date the secret was provisioned (YYYY-MM-DD)" }),
    ),
    last_rotated_at: Type.Optional(
      Type.String({
        format: "date",
        description: "Date the secret value was most recently rotated (YYYY-MM-DD). Used by audit for staleness.",
      }),
    ),
    // Tier 3: operational
    rotates: Type.Optional(Type.String({ description: "Rotation schedule (e.g. '90d', 'quarterly')" })),
    rate_limit: Type.Optional(Type.String({ description: "Rate limit or quota info (e.g. '1000/min')" })),
    model_hint: Type.Optional(Type.String({ description: "Suggested model or tier for this credential" })),
    source: Type.Optional(Type.String({ description: "Where the secret value originates (e.g. 'vault', 'ci')" })),
    // Sealed value (age-encrypted, safe to commit)
    encrypted_value: Type.Optional(
      Type.String({ description: "Age-encrypted secret value (armored ciphertext, safe to commit)" }),
    ),
    // Alias: reuse another entry's resolved value under this canonical name.
    // Format: "secret.<KEY>". Mutually exclusive with encrypted_value.
    from_key: Type.Optional(
      Type.String({
        description:
          "Reference another entry (format: 'secret.<KEY>') whose resolved value this alias reuses. Mutually exclusive with encrypted_value.",
      }),
    ),
    // Tier 4: enforcement/extensibility
    required: Type.Optional(Type.Boolean({ description: "Whether this secret is required for operation" })),
    external: Type.Optional(
      Type.Boolean({
        description:
          "Value is managed outside envpkt (e.g. a Cloudflare/Vault secret). The entry registers the name for inventory and dev/prod parity only: seal never touches it, and audit reports it as 'external' rather than 'missing'.",
      }),
    ),
    tags: Type.Optional(
      Type.Record(Type.String(), Type.String(), { description: "Key-value tags for grouping and filtering" }),
    ),
    namespace: Type.Optional(
      Type.String({
        description:
          "Override the file-level namespace for this entry's injected name. Empty string opts out of any prefix.",
      }),
    ),
    mcp: Type.Optional(
      Type.Array(McpHeaderSchema, {
        description: "MCP servers this secret authenticates to. Read by `envpkt headers` (Claude Code headersHelper).",
      }),
    ),
  },
  { description: "Metadata about a single secret" },
)
export type SecretMeta = Static<typeof SecretMetaSchema>

// --- Lifecycle Config ---

export const LifecycleConfigSchema = Type.Object(
  {
    stale_warning_days: Type.Optional(
      Type.Number({ default: 90, description: "Days since creation to consider a secret stale" }),
    ),
    require_expiration: Type.Optional(Type.Boolean({ default: false, description: "Require expires on all secrets" })),
    require_service: Type.Optional(Type.Boolean({ default: false, description: "Require service on all secrets" })),
  },
  { description: "Policy configuration for credential lifecycle management" },
)
export type LifecycleConfig = Static<typeof LifecycleConfigSchema>

// --- Callback Config ---

export const CallbackConfigSchema = Type.Object(
  {
    on_expiring: Type.Optional(Type.String({ description: "Command or webhook to invoke when secrets are expiring" })),
    on_expired: Type.Optional(Type.String({ description: "Command or webhook to invoke when secrets have expired" })),
    on_audit_fail: Type.Optional(Type.String({ description: "Command or webhook on audit failure" })),
  },
  { description: "Automation callbacks for lifecycle events" },
)
export type CallbackConfig = Static<typeof CallbackConfigSchema>

// --- Tools Config ---

export const ToolsConfigSchema = Type.Record(Type.String(), Type.Unknown(), {
  description: "Tool integration configuration — open namespace for third-party extensions",
})
export type ToolsConfig = Static<typeof ToolsConfigSchema>

// --- Env Metadata (plaintext defaults, committed) ---

export const EnvMetaSchema = Type.Object(
  {
    value: Type.Optional(
      Type.String({
        description: "Default value for this environment variable. Optional when from_key is set; required otherwise.",
      }),
    ),
    from_key: Type.Optional(
      Type.String({
        description:
          "Reference another entry (format: 'env.<KEY>') whose resolved value this alias reuses. Mutually exclusive with value.",
      }),
    ),
    purpose: Type.Optional(Type.String({ description: "Why this env var exists" })),
    comment: Type.Optional(Type.String({ description: "Free-form annotation or note" })),
    tags: Type.Optional(
      Type.Record(Type.String(), Type.String(), { description: "Key-value tags for grouping and filtering" }),
    ),
    namespace: Type.Optional(
      Type.String({
        description:
          "Override the file-level namespace for this entry's injected name. Empty string opts out of any prefix.",
      }),
    ),
  },
  { description: "Metadata for a plaintext environment default (non-secret)" },
)
export type EnvMeta = Static<typeof EnvMetaSchema>

// --- Top-level EnvpktConfig ---

export const EnvpktConfigSchema = Type.Object(
  {
    version: Type.Number({ description: "Schema version number", default: 1 }),
    catalog: Type.Optional(
      Type.String({ description: "Path to shared secret catalog (relative to this config file)" }),
    ),
    scope: Type.Optional(
      Type.Union([Type.Literal("shell"), Type.Literal("exec")], {
        description:
          "Whether `env export` emits this package's secrets for ambient/shell loading (`shell`) " +
          "or withholds them so they are only available via `envpkt exec` (`exec`). Default `exec`. " +
          "Never affects `envpkt exec`, which always injects everything.",
      }),
    ),
    namespace: Type.Optional(NamespaceSchema),
    identity: Type.Optional(IdentitySchema),
    secret: Type.Optional(
      Type.Record(Type.String(), SecretMetaSchema, {
        description: "Per-secret metadata keyed by secret name",
      }),
    ),
    env: Type.Optional(
      Type.Record(Type.String(), EnvMetaSchema, {
        description: "Plaintext environment defaults keyed by variable name",
      }),
    ),
    lifecycle: Type.Optional(LifecycleConfigSchema),
    callbacks: Type.Optional(CallbackConfigSchema),
    tools: Type.Optional(ToolsConfigSchema),
  },
  {
    $id: "envpkt",
    title: "envpkt configuration",
    description: "Credential lifecycle and fleet management configuration for AI agents",
  },
)
export type EnvpktConfig = Static<typeof EnvpktConfigSchema>
