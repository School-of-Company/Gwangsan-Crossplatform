# CLAUDE.md

시민화폐 광산 (Gwangsan Citizen Currency) — cross-platform React Native (Expo) app for local currency trading in Gwangsan-gu, Gwangju.

## Commands

```bash
npm start / npm run ios / npm run android   # dev
npm run lint / npm run format               # lint
npm test                                    # Jest unit tests
npx jest src/path/to/file.test.ts           # single file
npm run e2e:build:ios && npm run e2e:test:ios   # E2E
```

## Architecture

FSD-inspired layers: `app/` → `view/` → `widget/` → `entity/` → `shared/`

```
shared/
  api/    lib/    store/    ui/    types/    consts/
```

Routing: Expo Router (file-based). Root → `/onboarding`.
State: Zustand (UI) + React Query (server, 5 min cache) + AsyncStorage (tokens).
API: `src/shared/lib/axios.ts` (Bearer token, 401 refresh, 5s timeout, Sentry).
Realtime: `src/shared/lib/socket.ts` (Socket.io singleton).
Styling: NativeWind — `className` prop, never `StyleSheet`.
Alias: `~/` → `src/` (`@/` is banned by lint). Other slices are imported only through their `index.ts`.

## Environment

```
API_URL=https://api.gwangsan.io.kr/api
EXPO_PUBLIC_SENTRY_DSN / SENTRY_ORG / SENTRY_PROJECT / SENTRY_AUTH_TOKEN
```

## CI/CD

`ci.yml` lint+tsc+test on PR → `main`/`develop`.
`test-ios.yml` — Detox E2E (PR → `main` only, or `/run-e2e` comment on any PR).
`cd.yml` — EAS cloud builds + store submit (iOS·Android matrix), runs only after `ci.yml` succeeds on a `main` push.
`school-of-release.yml` — on the `develop` → `main` PR, fills the title/notes with `app.json`'s `expo.version`; on merge,
creates the `vX.Y.Z` tag and GitHub Release. Fails without a release if the version was not raised (does not stop `cd.yml`).
`pr-template-check.yml` — fails the PR if the body is missing a filled-in `## 💡 PR 요약`
section (bots exempted). Exception: `develop` → `main` PRs are skipped entirely — neither
title nor body is checked.

## PR Description

Every PR body (written by a human, Claude Code, or any other tool) MUST follow
`.github/pull_request_template.md` (`## 💡 PR 요약`, `## 📋 작업 내용`, `## 🤝 리뷰 시 참고사항`
— only PR 요약 is required, the other two may be deleted if unused). This is enforced by
`pr-template-check.yml`, not just a suggestion. When creating a PR here, use the `/write-pr`
command, or otherwise build the `gh pr create --body` content from that template — never a
free-form structure.
