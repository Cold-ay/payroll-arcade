# Payroll Arcade static Worker

Cloudflare Workers Builds uses the `payroll-arcade` Worker. Set its **Root directory** to `worker`, leave **Build command** empty and keep **Deploy command** as `npx wrangler deploy`. The production branch is `main`.

The [Worker configuration](wrangler.toml) publishes only `../dist`. Keep the dashboard at its existing origin so earlier local saves remain accessible. The backup dialog explains that cloud backup is available on the main site and that the two sites store separate records. This Worker has no database binding.

The repository root [Wrangler configuration](../wrangler.toml) belongs to the main Pages site and its backup function. The [pier](../pier/wrangler.toml) has its own Pages project. Keep their build settings separate.

Run a Worker deployment check without uploading files from the repository root with `npx wrangler deploy --config worker/wrangler.toml --dry-run`. Verify the assets resolve to `dist` and the output lists no bindings. After a push, check the **Workers Builds** job as well as both **Cloudflare Pages** jobs.
