# Contributing

Contributions to CivicsRoom are welcome. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development

Use Node.js 22 or newer and pnpm 10. Install dependencies with `pnpm install --frozen-lockfile`, then start the app with `pnpm dev`.

Before opening a pull request, run

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm validate:bank
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser tests require the production build. Include tests for changes to examination rules, assessment, persistence or interface behavior.

## Study content

Question wording and accepted answers come from USCIS publications. See the [source documentation](README.md#sources-and-ingestion) before changing the question bank. Review source changes and their hashes when submitting a content update.

## Pull requests

Describe the problem, the change and the checks performed. Include screenshots for interface changes when useful. Report vulnerabilities privately through the [security policy](.github/SECURITY.md).
