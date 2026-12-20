# CivicsRoom

A local-first US naturalization civics study workspace with oral, assisted and typed examination practice. CivicsRoom is an independent educational tool, unaffiliated with USCIS, and is not a substitute for official guidance.

![CivicsRoom overview showing exam entry and readiness metrics](docs/screenshots/overview.png)

## Explore the workspace

| Question Bank                                                              | Exam Room                                                        |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [Browse and search official questions](docs/screenshots/question-bank.png) | [Configure examination practice](docs/screenshots/exam-room.png) |
| ![Question Bank](docs/screenshots/question-bank.png)                       | ![Exam Room](docs/screenshots/exam-room.png)                     |

Screenshots show the local application with a fresh study profile. To recapture them, start the development server, install Playwright Chromium, then run `node scripts/capture-showcase.mjs`. Set `SHOWCASE_URL` if the server uses a different port.

## Run locally

Use Node.js 22 or newer and pnpm 10. Install with `pnpm install --frozen-lockfile`, then run `pnpm dev`. Vite starts on port 3000 or the next available port. Open the URL printed in the terminal.

```sh
python3 scripts/check_secrets.py
pnpm lint
pnpm typecheck
pnpm test
pnpm validate:bank
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser suite requires a production build for its offline test. Run `pnpm build` before it. Use `pnpm exec vite preview` to inspect the production build locally. Service workers require HTTPS or localhost.

## Study workflows

- Choose a version in the top bar or use Exam Eligibility to suggest one based on filing date and possible 65/20 consideration.
- In Exam Room choose oral, assisted or text practice. Confirm transcripts before submitting. Unmatched responses and unverified changing answers require review. The realistic mode withholds routine correctness feedback until the result.
- Search and bookmark official questions in Question Bank. Practice Studio supports focused sessions and examiner-selected classroom questions.
- Review Queue uses a deterministic schedule. Performance and Overview use records stored on the device.
- Settings offers themes, text size, interface language, speech settings, backup import/export and local deletion.

The official question bank remains in English. Spanish interface translations cover core navigation and controls; some explanatory text remains English. A study-language preference does not establish eligibility for a real interview in that language.

## Sources and ingestion

The archived USCIS publications are in `data/official`. `data/normalized/questions.json` contains 100 entries for 2008 and 128 for 2025, including the 20 starred entries per version. `sources.json` records URLs, retrieval dates and SHA-256 hashes for the original downloads and sanitized archives. HTML archives omit website scripts and attributes. `registry.json` contains national changing answers copied from the archived USCIS updates page. Local officeholders require jurisdiction-specific verification.

```sh
python3 scripts/ingest.py             # Rebuild from archived sources
python3 scripts/ingest.py --refresh   # Retrieve sources and rebuild
```

Refreshing requires `pdftotext` from Poppler. Review changes to source documents, question wording, answers, counts and registry before committing. The parser validates numbering and starred counts and stops if they change. The weekly source-check workflow reports changed hashes for review. Source refreshes never automatically approve new answers.

Official references

- [2025 questions](https://www.uscis.gov/sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf)
- [2008 questions](https://www.uscis.gov/civics-questions-and-answers-2008-version)
- [Changing answers and filing dates](https://www.uscis.gov/citizenship/testupdates)
- [Policy Manual](https://www.uscis.gov/policymanual/HTML/PolicyManual-Volume12-PartE-Chapter2.html)
- [Study materials](https://www.uscis.gov/citizenship/learners/study-test)

## Architecture and scoring

`src/domain.ts` contains framework-independent question validation, seeded selection, assessment, eligibility, termination and scheduling. `src/store.ts` defines the versioned Dexie database. `src/speech.ts` wraps browser speech APIs. `src/main.tsx` provides the responsive interface, and the chart is loaded on demand. `workers/answer-updates` serves the reviewed registry and monitors source hashes.

The 2025 standard simulation stops at 12 correct or 9 incorrect. The 2008 and 65/20 simulations stop at 6 correct or 5 incorrect. Time is recorded without affecting the result. Answers are compared using normalized complete phrases and distinct answer requirements. Responses outside the curated wording require human review. Review decisions are recorded. Dynamic revisions are snapshotted at session start and expire after 30 days.

Mastery means three consecutive correct responses. Review intervals are 1, 3, 7, 14, 30 and 60 days; an incorrect response is due immediately. The readiness estimate weights coverage 40%, recorded accuracy 40% and mock pass rate 20%. It is an educational indicator, not a probability of passing the interview.

## Privacy and offline operation

Learning records and settings stay in IndexedDB. No account or paid service is required. Backups contain transcripts and should be stored securely. The app does not record audio. Browser speech recognition may send audio to a browser vendor’s service, and availability and offline support vary. Text entry remains available without microphone permission.

After the production app has loaded online and its service worker has installed, static assets and the question bank are cached for offline use. API responses are excluded from the service worker cache. Clearing site data removes local records and cached assets.

## Cloudflare deployment

The Wrangler configuration serves `dist` through a Worker and exposes `/api/registry` and `/api/source-status`. The registry contains reviewed, bundled revisions. The scheduled handler checks official sources daily at 08:00 UTC. For durable source history, create a KV namespace and add its ID to `wrangler.jsonc` using a `kv_namespaces` entry with binding `SOURCES`. Without that binding the status endpoint reports that monitoring storage is unconfigured.

Authenticate using `pnpm exec wrangler login` or set the environment variables in `.env.example` in your shell. Then run

```sh
pnpm build
pnpm exec wrangler deploy --dry-run
pnpm deploy
```

The GitHub Actions workflow supports deployment through a manually dispatched run with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. Configure the production environment and scoped token first. Registry revisions are distributed with deployments after source review. Check the source-status endpoint after the scheduled run. Use `pnpm exec wrangler versions list` and `pnpm exec wrangler rollback` to restore a previous deployment. A rollback cannot undo data already stored on users’ devices.

## Verification and limitations

The test suite covers bank counts, every question’s initial matching fixture, thresholds, duplicate submissions, eligibility boundaries, dynamic revision expiry, persistence, mobile navigation, microphone denial, accessibility scanning and production offline reload. Browser speech integration depends on the device and requires a real microphone check. Current automated accessibility coverage is partial. Classroom sessions and analytics are basic; full translation and a comprehensive WCAG 2.2 audit remain outstanding. Hosted deployment requires valid Cloudflare credentials.

## Contributing and security

See [Contributing](CONTRIBUTING.md), the [Code of Conduct](CODE_OF_CONDUCT.md) and the [Security Policy](.github/SECURITY.md).

See [Third-party notices](THIRD_PARTY_NOTICES.md) for component and study-material attribution.

## License & Custom Work

[![Hire me](https://img.shields.io/badge/Open%20to%20work-work%40withrana.com-brightgreen)](mailto:work@withrana.com) [![LinkedIn](https://img.shields.io/badge/LinkedIn-workwithrana-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/workwithrana)
[![Upwork](https://img.shields.io/badge/Upwork-Hire%20Me-14A800?style=flat&logo=upwork&logoColor=white)](https://www.upwork.com/freelancers/~01bbcf6edb91a8df5f)
[![Contra](https://img.shields.io/badge/Contra-Hire%20Me-000000?style=flat)](https://contra.com/ranajahanzaib/)

**License:** MIT, see [LICENSE](LICENSE). Free for personal, academic, and commercial use.

**Author:** Rana Jahanzaib

**Need this built for your stack?** Email me what you’re working on: work@withrana.com
