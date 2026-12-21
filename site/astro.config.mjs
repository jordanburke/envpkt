import starlight from "@astrojs/starlight"
import react from "@astrojs/react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "astro/config"

export default defineConfig({
  site: "https://envpkt.com",
  // Starlight 0.43 follows Astro's scoped-style strategy instead of forcing "where". Keep "where",
  // the lower-specificity selectors the site's styles were written against.
  scopedStyleStrategy: "where",
  integrations: [
    starlight({
      title: "envpacket / envpkt",
      description: "Credential lifecycle and fleet management for General Env and AI agents",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/jordanburke/envpkt" }],
      components: {
        SiteTitle: "./src/components/starlight/SiteTitle.astro",
      },
      sidebar: [
        {
          label: "Getting Started",
          items: [
            { slug: "getting-started/installation" },
            { slug: "getting-started/quick-start" },
            { slug: "getting-started/the-toml-file" },
          ],
        },
        {
          label: "CLI Reference",
          items: [
            { slug: "cli" },
            { slug: "cli/init" },
            { slug: "cli/keygen" },
            { slug: "cli/seal" },
            { slug: "cli/audit" },
            { slug: "cli/inspect" },
            { slug: "cli/resolve" },
            { slug: "cli/fleet" },
            { slug: "cli/exec" },
            { slug: "cli/secret" },
            { slug: "cli/env-crud" },
            { slug: "cli/env-scan" },
            { slug: "cli/env-check" },
            { slug: "cli/env-export" },
            { slug: "cli/env-dotenv" },
            { slug: "cli/env-github" },
            { slug: "cli/shell-hook" },
            { slug: "cli/headers" },
            { slug: "cli/mcp" },
          ],
        },
        {
          label: "Guides",
          items: [
            { slug: "guides/developer-workflow" },
            { slug: "guides/agent-ci-workflow" },
            { slug: "guides/catalog-system" },
            { slug: "guides/fleet-management" },
            { slug: "guides/environment-scanning" },
            { slug: "guides/ci-cd" },
            { slug: "guides/runtime-injection" },
          ],
        },
        {
          label: "Integrations",
          items: [
            { slug: "integrations/github-action" },
            { slug: "integrations/fnox" },
            { slug: "integrations/mcp-server" },
            { slug: "integrations/shell-hooks" },
          ],
        },
        {
          label: "Reference",
          items: [
            { slug: "reference/toml-schema" },
            { slug: "reference/library-api" },
            { slug: "reference/error-types" },
            { slug: "reference/exit-codes" },
          ],
        },
        {
          label: "Examples",
          items: [{ autogenerate: { directory: "examples" } }],
        },
      ],
    }),
    react(),
  ],
  vite: {
    // Vite 8 otherwise also reads the repo-root tsconfig.json, whose `extends: "ts-builds/tsconfig"`
    // does not resolve where only site/ is installed (the Cloudflare Pages build).
    tsconfig: "./tsconfig.json",
    plugins: [tailwindcss()],
    ssr: {
      noExternal: ["postcss", "nanoid"],
    },
  },
})
