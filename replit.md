# CleanLabel

A mobile health app that uses AI to scan product ingredient labels, give personalized health scores, and build a health profile via AI conversation.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/mobile run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 at `/api` (port 8080)
- Mobile: Expo / React Native (Expo Router)
- AI: OpenAI gpt-5.1 (vision for ingredient analysis, chat for health profile)
- DB: PostgreSQL + Drizzle ORM (not yet used)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/src/routes/analyze.ts` — POST /api/analyze/photo (vision AI)
- `artifacts/api-server/src/routes/profile.ts` — POST /api/profile/chat (profile AI)
- `artifacts/mobile/app/(tabs)/index.tsx` — Scan screen (camera + gallery picker)
- `artifacts/mobile/app/(tabs)/history.tsx` — Scan history
- `artifacts/mobile/app/(tabs)/profile.tsx` — Health profile chat
- `artifacts/mobile/app/result.tsx` — Scan result with score ring
- `artifacts/mobile/context/ProfileContext.tsx` — UserProfile stored in AsyncStorage
- `artifacts/mobile/context/ScanContext.tsx` — Current scan result (in-memory)
- `artifacts/mobile/context/HistoryContext.tsx` — Scan history in AsyncStorage
- `artifacts/mobile/constants/colors.ts` — Design tokens (light + dark)
- `lib/api-spec/openapi.yaml` — Source of truth for API contract
- `lib/api-zod/src/generated/api.ts` — Generated Zod validators (do not edit)

## Architecture decisions

- Mobile uses `fetch` directly for `/api/analyze/photo` and `/api/profile/chat` since they're custom endpoints not in the standard CRUD pattern
- Profile is built via multi-turn AI conversation — the AI returns a `<profile>JSON</profile>` block when it has enough info, which the client parses and saves
- Ingredient analysis sends base64 image + optional user profile to OpenAI gpt-5.1 Vision; response is always JSON with score/rating/ingredients/flagged/summary
- `lib/api-zod/src/index.ts` exports only from `./generated/api` (Zod schemas only) to avoid TS2308 duplicate export conflict with the types barrel
- ScoreRing uses react-native-svg on native and falls back to a CSS border ring on web

## Product

- **Scan**: Take or upload a photo of an ingredient label → AI returns a 0–100 health score with ingredient breakdown
- **Personalized scoring**: Set up a health profile (conditions, avoidances, allergies, diet) and every scan is re-analyzed through your health lens
- **History**: All past scans saved locally on-device
- **Profile**: Conversational AI chat sets up your health profile in 3–5 exchanges

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `lib/api-zod/src/index.ts` must only re-export from `./generated/api`, not `./generated/types` — otherwise TS2308 duplicate export
- Always run `pnpm --filter @workspace/api-spec run codegen` after editing `lib/api-spec/openapi.yaml`
- Mobile calls `setBaseUrl` with `https://${process.env.EXPO_PUBLIC_DOMAIN}` in `_layout.tsx`
- API server uses `req.log` for logging (pino), never `console.log`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
