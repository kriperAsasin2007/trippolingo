# Trippolingo

Nx monorepo (Bun) with a Next.js App Router app in `apps/web`.

## Local development

### 1. Environment

```sh
cp apps/web/.env.example apps/web/.env.local
```

Fill in `BETTER_AUTH_SECRET` (`openssl rand -base64 32`). Google sign-in is optional: set both
`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, with the authorized redirect URI
`http://localhost:3000/api/auth/callback/google`. Env vars are validated with zod at startup
(`apps/web/src/env`); empty values count as missing and the app refuses to start.

### 2. Database (Postgres 19 in Docker, port 5442)

```sh
bun db:up         # start Postgres (docker compose)
bun db:migrate    # apply migrations in apps/web/drizzle
bun db:seed       # optional: dev data from apps/web/scripts/seed/data
bun db:studio     # browse data with Drizzle Studio
bun db:down       # stop Postgres
```

Changing the schema:

1. Edit `apps/web/src/server/db/schema/app.ts` (app tables). The Better Auth tables in
   `schema/auth.ts` are generated: after changing auth options run `bun auth:generate`.
2. `bun db:generate` to create a migration, review the SQL, then `bun db:migrate`.

Use `drizzle-kit push` only for throwaway local experiments.

### 3. Run

```sh
bun nx dev @org/web
bun nx run-many -t lint build
```

## Where auth lives

| Piece                                                                            | File                                          |
| -------------------------------------------------------------------------------- | --------------------------------------------- |
| Better Auth config (email/password, Google, rate limiting, user-create hook)     | `apps/web/src/server/auth.ts`                 |
| Auth HTTP handler                                                                | `apps/web/src/app/api/auth/[...all]/route.ts` |
| Browser client                                                                   | `apps/web/src/lib/auth-client.ts`             |
| Optimistic redirects (cookie check only, UX not security)                        | `apps/web/src/proxy.ts`                       |
| Session reads: `getSession`, `requirePageSession`, `authedAction`, `authedRoute` | `apps/web/src/server/dal.ts`                  |
| Client handling of `UNAUTHENTICATED` results                                     | `apps/web/src/lib/handle-auth-failure.ts`     |
| Example Server Action                                                            | `apps/web/src/server/actions/preferences.ts`  |

Rules:

- Pages and layouts call `requirePageSession()`; Server Actions are wrapped in `authedAction(schema, fn)`;
  route handlers in `authedRoute(handler)`.
- The user id always comes from the session, never from client input. Every action input is validated with zod.
- Server Actions return `ActionResult` (`{ ok: true, data }` or `{ ok: false, code }`) instead of throwing.
- Every `/api` route needs a session unless its prefix is listed in `PUBLIC_API_PREFIXES`
  (`apps/web/src/lib/auth-constants.ts`).

---

## Nx workspace

<a alt="Nx logo" href="https://nx.dev" target="_blank" rel="noreferrer"><img src="https://raw.githubusercontent.com/nrwl/nx/master/images/nx-logo.png" width="45"></a>

✨ Your new, shiny [Nx workspace](https://nx.dev) is ready ✨.

[Learn more about this workspace setup and its capabilities](https://nx.dev/docs/technologies/typescript/introduction?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) or run `npx nx graph` to visually explore what was created. Now, let's get you up to speed!

🚀 If you haven't connected to Nx Cloud yet, [complete your setup here](https://cloud.nx.app/get-started). Get faster builds with remote caching, distributed task execution, and self-healing CI. [See how your workspace can benefit](#nx-cloud).

## Generate a library

```sh
npx nx g @nx/js:lib packages/pkg1 --publishable --importPath=@my-org/pkg1
```

## Run tasks

To build the library use:

```sh
npx nx run pkg1:build
```

To run any task with Nx use:

```sh
npx nx run <project-name>:<target>
```

These targets are either [inferred automatically](https://nx.dev/docs/concepts/inferred-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) or defined in the `project.json` or `package.json` files.

[More about running tasks in the docs &raquo;](https://nx.dev/docs/features/run-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Versioning and releasing

To version and release the library use

```
npx nx release
```

Pass `--dry-run` to see what would happen without actually releasing the library.

[Learn more about Nx release &raquo;](https://nx.dev/docs/features/manage-releases?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Keep TypeScript project references up to date

Nx automatically updates TypeScript [project references](https://www.typescriptlang.org/docs/handbook/project-references.html) in `tsconfig.json` files to ensure they remain accurate based on your project dependencies (`import` or `require` statements). This sync is automatically done when running tasks such as `build` or `typecheck`, which require updated references to function correctly.

To manually trigger the process to sync the project graph dependencies information to the TypeScript project references, run the following command:

```sh
npx nx sync
```

You can enforce that the TypeScript project references are always in the correct state when running in CI by adding a step to your CI job configuration that runs the following command:

```sh
npx nx sync:check
```

[Learn more about nx sync](https://nx.dev/reference/nx-commands#sync)

## Nx Cloud

Nx Cloud ensures a [fast and scalable CI](https://nx.dev/nx-cloud?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects) pipeline. It includes features such as:

- [Remote caching](https://nx.dev/docs/features/ci-features/remote-cache?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Task distribution across multiple machines](https://nx.dev/docs/features/ci-features/distribute-task-execution?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Automated e2e test splitting](https://nx.dev/docs/features/ci-features/split-e2e-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)
- [Task flakiness detection and rerunning](https://nx.dev/docs/features/ci-features/flaky-tasks?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

### Set up CI (non-Github Actions CI)

**Note:** This is only required if your CI provider is not GitHub Actions.

Use the following command to configure a CI workflow for your workspace:

```sh
npx nx g ci-workflow
```

[Learn more about Nx on CI](https://nx.dev/docs/features/ci-features?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## Install Nx Console

Nx Console is an editor extension that enriches your developer experience. It lets you run tasks, generate code, and improves code autocompletion in your IDE. It is available for VSCode and IntelliJ.

[Install Nx Console &raquo;](https://nx.dev/docs/getting-started/editor-setup?utm_source=nx_project&utm_medium=readme&utm_campaign=nx_projects)

## 🔗 Learn More

- [Nx Documentation](https://nx.dev/docs)
- [Crafting Your Workspace Tutorial](https://nx.dev/docs/getting-started/tutorials/crafting-your-workspace)
- [Module Boundaries](https://nx.dev/docs/features/enforce-module-boundaries)
- [Releasing Packages](https://nx.dev/docs/features/manage-releases)
- [Nx Plugins](https://nx.dev/docs/concepts/nx-plugins)
- [Nx Cloud](https://nx.dev/nx-cloud)

## 💬 Community

Join the Nx community:

- [Discord](https://go.nx.dev/community)
- [X (Twitter)](https://twitter.com/nxdevtools)
- [LinkedIn](https://www.linkedin.com/company/nrwl)
- [YouTube](https://www.youtube.com/@nxdevtools)
- [Blog](https://nx.dev/blog)
