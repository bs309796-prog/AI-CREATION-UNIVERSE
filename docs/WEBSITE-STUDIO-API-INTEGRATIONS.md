# Website Studio — Database and API integration guide

Website Studio currently supports two browser-safe integration paths:

1. **Supabase** using a project URL and a publishable/legacy anon key.
2. **Public HTTPS REST APIs** using the generated `window.acuApiRequest(path, options)` helper.

The integration panel stores configuration in the website project and includes it in the exported site. Anything placed in browser-delivered HTML or JavaScript is public.

## Supabase setup

1. Create a Supabase project.
2. Copy its Project URL.
3. Copy the **publishable key** (or legacy **anon** key).
4. In Website Studio → Theme Settings → Database & API Integrations, enter those two values.
5. Create the tables your site needs.
6. Enable Row Level Security (RLS) on every table exposed to the browser.
7. Add policies that restrict each operation to the intended public/user scope.
8. In custom JavaScript, wait for initialization before using the client:

```js
await window.acuSupabaseReady;

const { data, error } = await window.acuSupabase
  .from("public_catalog")
  .select("*");

if (error) throw error;
console.log(data);
```

**Never enter a Supabase `service_role` key, database password, or private server key in Website Studio.** Publishable/anon keys are public by design; RLS policies are the security boundary.

## Public REST API setup

1. Configure an HTTPS API endpoint that is intended to be called from a browser.
2. Configure its CORS policy to allow the exact published website origin(s).
3. Enter the HTTPS base URL in Website Studio → Database & API Integrations.
4. Use the helper from custom JavaScript:

```js
const result = await window.acuApiRequest("/products", {
  method: "GET"
});
console.log(result);
```

The helper rejects requests that leave the configured HTTPS origin or escape the configured base path. The remote API still needs its own authentication, authorization, validation, and rate limiting.

## Private API credentials — keep them server-side

Do not put private API keys in:
- Website Studio integration fields;
- custom HTML, CSS, JavaScript or React source;
- browser local storage or exported ZIP files;
- public query strings or request headers authored into the website.

For an API that requires a private credential, deploy a small server-side Cloudflare Worker (or another trusted backend). Store the upstream credential as a Worker secret, for example:

```bash
wrangler secret put UPSTREAM_API_SECRET
```

Read it only inside the Worker as `env.UPSTREAM_API_SECRET`. The Worker should expose only the specific routes and HTTP methods your website needs, validate request bodies, apply rate limits, and return only the data the browser is allowed to see. Do not create a generic open proxy.

A minimal route pattern is:

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "https://YOUR-PUBLISHED-SITE.example",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname !== "/public/catalog" || request.method !== "GET") {
      return new Response("Not found", { status: 404 });
    }

    const upstream = await fetch("https://api.example.com/v1/catalog", {
      headers: { Authorization: `Bearer ${env.UPSTREAM_API_SECRET}` }
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") || "application/json",
        "Access-Control-Allow-Origin": "https://YOUR-PUBLISHED-SITE.example"
      }
    });
  }
};
```

Replace the example origin and endpoint, add explicit request validation and rate limits, and configure the Worker secret in Cloudflare's secure settings. The Website Studio REST base URL should point to that Worker. The secret remains on the server and is never delivered to the website visitor.

## Current limitations

- Website Studio does not store arbitrary private API secrets for each customer.
- It does not provide a generic server-side proxy or automatic RLS policy generator.
- Authentication for private user data must be implemented by the connected backend; do not present a public anon-key integration as a substitute for user login.
- The platform's full user account and identity system is tracked separately in Master Product Plan Phase G.


## AI-assisted editing of an existing website

Website Studio also supports iterative prompt-based edits through the **Update Existing Website with AI** action. Enter a specific change in the AI Website Generator prompt (for example, add an FAQ section, rewrite the Home page, or change the site's visual theme), then choose the update action rather than generating a new site.

The revision request sends only the editable website structure and excludes private project credentials, publishing identity, inbox state, custom code, and embedded local image data. The server validates and bounds the submitted structure, then asks the configured Website Studio provider to return a complete revised website schema. The editor retains the current Website ID, Owner Key, hosting/domain state, custom code, header/footer settings, and unchanged image assets when applying the response. Large projects that exceed the bounded revision payload receive a clear message rather than silently truncating the project.

This AI editing capability uses the same configured Website Studio provider, daily quota, request-size protection, and Preview write-isolation guard as initial generation. It does not imply that a real provider key or Preview database has been configured or runtime-verified.

## Website login and registration sections

Website Studio supports dedicated Login and Registration sections. Add either section from the Section Manager or ask AI to include them. The exported/published form uses the configured Supabase JavaScript client:

- Login calls Supabase Auth `signInWithPassword`.
- Registration calls Supabase Auth `signUp` and includes password confirmation in the browser form.
- Passwords are sent directly to the configured Supabase project over its SDK; they are not stored in the Website Studio project, Owner Inbox, or platform D1 database.
- Configure the Supabase Project URL and public publishable/legacy anon key in Database & API Integrations, and enable/configure Email/Password authentication in the Supabase project.
- If the Supabase integration is missing, the exported auth form remains disabled and displays a setup message. The pre-publish quality check reports this as a configuration error.
- Configure the Supabase Auth Site URL and allowed redirect URLs for the final published domain. Enable appropriate email confirmation and account-security settings in Supabase.
- Protect application data with Supabase Row Level Security. A public anon/publishable key is not a substitute for authorization; never use a service-role key in Website Studio.

Website Studio does not create a private customer database or operate a generic identity provider for each generated website. Each site owner connects and controls their own Supabase Auth project.