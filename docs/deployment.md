# GitHub and Vercel deployment

SpaceFit builds to static files. The repository is prepared for GitHub and a Vercel Vite project; it does not require a backend, database service, login provider or private API key. Preparation does not create a hosted repository or deployment.

## Local preparation

Use the Node 22 major in `.nvmrc` (at least 22.12.0). Install from the committed lockfile and run the checks:

```sh
npm ci
npm run check
npm run format:check
```

`npm run check` includes all domain/DOM tests, a production build, walking/analytics/optimizer worker smoke tests, lazy-bundle checks and deployment checks. Individual post-build scripts expect `dist` to exist.

Run `npm run preview` for a local production preview. The Vite preview server does not reproduce Vercel response headers; verify deployed behavior separately.

## GitHub repository

If this directory is not already a Git repository, run:

```sh
git init -b main
git add .
git commit -m "Prepare SpaceFit for deployment"
```

Configure your own Git author identity if Git requests it. Create an empty GitHub repository with your chosen visibility, then follow its existing-repository instructions to add the remote and push `main`.

`.gitignore` excludes installed dependencies, generated output, coverage, environment files, Vercel linkage, logs and local agent/credential directories. `.env.example` is intentionally trackable. Review staged files before the first commit. No repository URL, account identity, license grant or production domain has been invented.

In this execution environment `.git` is a protected read-only mount. `git init -b main` was attempted and failed while creating hooks. Git initialization, staging and commits are therefore not complete. Run the commands above in a writable checkout.

## Vercel settings

Import the GitHub repository into Vercel. Use:

| Setting           | Value           |
| ----------------- | --------------- |
| Framework         | Vite            |
| Root directory    | Repository root |
| Node.js           | 22.x            |
| Install           | `npm ci`        |
| Build             | `npm run build` |
| Output            | `dist`          |
| Production branch | `main`          |

`vercel.json` supplies build settings and explicit rewrites for `/workspace`, `/projects` and descendants, `/library`, `/guide` and `/settings`. Existing static files are served directly. Missing assets are not swallowed by a global HTML fallback. Unknown direct URLs may receive Vercel's platform 404; navigation inside the app has its own not-found view.

Versioned assets receive an immutable cache policy. HTML and other unversioned resources revalidate. Content-type protection, frame restrictions, referrer policy and a content security policy are configured. The policy allows same-origin scripts/workers, blob workers, local export images, Unsplash imagery, and Google Fonts styles/fonts. Inline styles are needed by canvas/layout components; JavaScript eval is not allowed. These rules are reviewed in configuration tests, not claimed as a substitute for deployed-browser verification.

The configuration follows the official [Vite SPA guide](https://vercel.com/docs/frameworks/frontend/vite), [static configuration reference](https://vercel.com/docs/project-configuration/vercel-json) and [Node version guidance](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). Node is bounded to the tested 22 major so a broad engine range does not silently select a newer runtime.

## Domain and metadata

`VITE_SITE_URL` is optional public build-time configuration. Set it to your final HTTPS origin, without a path, query or fragment. This supports a custom domain without hard-coding a domain in source. If it is empty, Vercel's `VERCEL_PROJECT_PRODUCTION_URL` provides the production domain; see the [system-variable reference](https://vercel.com/docs/environment-variables/system-environment-variables).

- Production with an origin: absolute canonical/social image URLs, indexable landing metadata, `robots.txt` and a root-only sitemap.
- Vercel preview: non-indexable metadata and `Disallow: /`, even if a production origin is available; no sitemap is emitted.
- Local/default build without an origin: non-indexable metadata and no fabricated canonical URL or sitemap.

Changing the configured domain requires another build. The application updates route titles in the browser; project identifiers/names are excluded from document metadata. Application routes have noindex response headers and robot exclusions. This is still a client-rendered SPA, not a server-rendered or pre-rendered marketing site. Indexing rules are not authentication or storage protection.

SVG/ICO favicons, a 180 px Apple icon and a 1200 × 630 PNG social image are checked into `public`. They do not require image generation at build time. The landing page uses externally served Unsplash photographs and Google Fonts; those hosts are reflected in the response policy.

## Storage when moving domains

IndexedDB is scoped to browser profile and origin. A preview domain, the production `vercel.app` domain and a custom domain have separate projects. Export project JSON from the old origin, open the intended production domain and import it there. Test a reload to confirm storage on that origin. Imports create a new project and room IDs while retaining layout-local references, dimensions, prices and budgets.

There is no automatic migration between domains, cloud synchronization, account recovery or service-worker offline installation. Save errors preserve existing records; revision conflicts require reopening the latest project rather than silently overwriting another tab.

## Continuous integration

GitHub Actions uses the Node major file, a read-only repository token, disabled checkout credential persistence, npm caching, time limits and cancellation of superseded runs. It runs on pull requests and pushes to `main`. Select the `check` job as a required branch check if you want to prevent merging unvalidated changes. Vercel integration remains a separate deployment service.

The workflow also offers an optional manually dispatched Chrome job. It has not run in this environment or on GitHub yet. Dependabot is configured for monthly npm and GitHub Actions updates. Review dependency updates with the same tests and browser checks.

## Feature review and release fixes

| Area                    | Reviewed behavior / changes                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project workspace       | Creation, dimensions/units, templates, rename/copy/delete and revision-checked persistence remain covered; new room creation aligns with the 100-room backup limit                |
| Stored data             | Duplicate room identities, oversized padded names and unsafe revision numbers are rejected; synchronous serialization failures abort/reject saves without replacing previous data |
| 2D editor and furniture | Existing geometry/edit/history tests retained; shared catalog thumbnails keep the design library consistent with editor entries                                                   |
| Diagnostics and walking | SAT and A* regression tests retained; production walking worker exercised                                                                                                         |
| Optimization            | Worker cleanup now runs when posting input fails; emitted optimizer worker tested for ranked improvements and preserved price properties                                          |
| Analytics               | Posting failures release the worker; terminal jobs clear timers and ignore late callbacks; budget and persistence tests retained                                                  |
| 3D                      | Lazy module failures have a local fallback that keeps the editor draft mounted and allows a return to 2D before saving/reloading                                                  |
| Export/import           | Existing PDF structure, current-draft reports, JSON validation, import identity, storage and snapshot ordering tests retained                                                     |
| Public UI               | Removed fictional initials and stale future-feature copy; design library now filters the actual catalog, converts dimensions and handles empty results                            |
| Deployment              | Added metadata/domain handling, icons, social card, robots/sitemap generation, SPA rewrites, response policy and build checks                                                     |

## Verification status and outstanding release checks

The release automation checks source types, lint, behavior, output bundles, three production workers and deployment configuration/assets. Domain-configured production and preview builds are also exercised separately to check canonical/sitemap and non-indexable preview behavior. See the final recorded results below.

These checks cannot prove that a live Vercel deployment behaves correctly. Before treating a deployment as verified:

1. Run the optional Chrome harness where Chrome can start, then manually review pointer/touch placement, narrow layouts and 3D appearance. Check PNG/PDF downloads and JSON import in that browser. The harness writes screenshots/results to a temporary artifact directory and is unverified past startup here.
2. Open a deployed nested editor URL directly and refresh it. Verify worker startup, response policy and all download types. Confirm that a missing asset returns a missing resource rather than HTML.
3. Run `npm audit --omit=dev --audit-level=high` with registry access and address reported advisories as appropriate. This run could not retrieve advisory data; no claim of a clean audit is made.
4. Confirm the final canonical origin, social image and preview noindex behavior after domain configuration. Export/import a project when switching origins.

Chrome 148 was attempted again during preparation and exited with SIGTRAP after `crashpad ... setsockopt: Operation not permitted`. An earlier localhost server attempt returned `listen EPERM`. The browser workflow remains blocked by this execution environment. The npm audit request failed with `EAI_AGAIN registry.npmjs.org`. Git metadata is read-only. These limits were not bypassed and are not reported as passing checks.

### Recorded automated results

| Check                                     | Result                                                               |
| ----------------------------------------- | -------------------------------------------------------------------- |
| `npm run check`                           | Passed                                                               |
| Typecheck and ESLint                      | Passed                                                               |
| Vitest                                    | 171 tests across 38 files passed                                     |
| Production build                          | Passed; no large-chunk advisory                                      |
| Production worker smoke tests             | Walking, analytics and optimizer passed                              |
| Lazy bundle and size check                | Passed; largest JavaScript chunk 389.9 kB                            |
| Deployment configuration and assets       | Passed                                                               |
| Explicit-origin production metadata build | Passed; absolute canonical/social URLs and sitemap validated         |
| Explicit-origin preview metadata build    | Passed; non-indexable metadata/robots and sitemap omission validated |
| `npm run format:check`                    | Passed                                                               |
| Chrome workflows                          | Blocked by socket permissions; not passed                            |
| Dependency advisory audit                 | Blocked by npm registry DNS; not passed                              |
| Git initialization                        | Blocked by read-only `.git`; not completed                           |
| GitHub publication / Vercel deployment    | Not performed                                                        |

The final local `dist` was rebuilt without the metadata test origin. It deliberately has no canonical URL or sitemap and is non-indexable until a production origin is supplied by the deployment environment.
