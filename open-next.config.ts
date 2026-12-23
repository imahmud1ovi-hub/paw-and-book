import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Keep zero external Cloudflare bindings (no R2/KV needed; dynamic pages query Supabase directly)
export default defineCloudflareConfig({});
