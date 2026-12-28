# MEMORA

MEMORA is a personal memory assistant. You speak or type an instruction, MEMORA shows what it understood, you confirm or correct it, and it keeps the memory and schedules a reminder.

This folder contains two apps:

| Folder | What it is |
| --- | --- |
| `mobile/` | Expo (React Native, TypeScript strict) Android-first app. Captures, understands, stores and notifies on the device. Works offline. |
| `backend/` | FastAPI service that stores captured memories and answers keyword searches over them. SQLite locally, PostgreSQL-ready. |

The portfolio website in the rest of this repository is unrelated and unchanged.

## What works in this milestone

- **Capture:** voice (on-device speech via `expo-speech-recognition`, requires a development build) and typed input.
- **Understanding:** offline rules extract the action, due time, category and hazard flag. Times are never guessed; when no exact time is given the reminder is marked "needs time".
- **Confirmation:** every capture is shown with editable action, time and category before it is saved.
- **Reminders:** Android notifications via `expo-notifications`, with Done and Snooze 10 min buttons. Reminders are re-synchronised every time the app starts.
- **Memory:** history with complete, snooze and delete; search that returns only stored memories.
- **Settings:** notification permission, voice availability, privacy notes, clear-all, and the safety disclaimer.

## Limits you should know

- MEMORA is a memory aid, not a safety system. Reminders can be late or missed when Android defers them. Keep direct supervision of cooking, heat, water, children and medication.
- Reboot recovery depends on Android and `expo-notifications` keeping scheduled notifications. MEMORA re-creates any missing ones on next launch, but this has not been tested on a rebooted device.
- Done/Snooze pressed while the app is closed are applied the next time the app opens.
- Voice needs a development build. Expo Go cannot load the speech engine; the app then falls back to typed capture.
- Mobile-to-backend sync is not wired yet. Memories are stored on the device in this version.

## Mobile app

Requirements: Node 22, Java 17+ and, for native builds, the Android SDK (`ANDROID_HOME`).

```bash
cd mobile
npm install --legacy-peer-deps   # see note below
npm test                          # Jest: interpretation, store, reminder planning, search
npm run typecheck                 # tsc --noEmit (strict)
npx eslint .                      # Expo lint rules
npx expo start                    # Metro dev server
```

Note on `--legacy-peer-deps`: `expo-router` and `@expo/metro-runtime` resolve `react-dom@19.3.1` while the SDK pins `react@19.3.0`. The peer conflict is cosmetic for this app, but it blocks plain `npm install` in this repository.

Native build (generated, not committed):

```bash
cd mobile
npx expo prebuild --platform android
cd android && ./gradlew :app:assembleDebug
```

Expo CLI commands that reach `api.expo.dev` or `reactnative.directory` need network access to those hosts.

## Backend

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
pytest
uvicorn app.main:create_app --factory --reload
```

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `MEMORA_DATABASE_URL` | `sqlite:///./memora.db` | SQLAlchemy URL. Use `postgresql+psycopg://...` in production. |
| `MEMORA_MAX_LIST_LIMIT` | `200` | Upper bound for list sizes. |

Copy `backend/.env.example` to `backend/.env` for local values. Do not commit real credentials.

### Endpoints

- `GET /health`
- `POST /v1/memories` — validated: text 1–2000 characters, timezone-aware datetimes, known category and source, no unknown fields.
- `GET /v1/memories?limit=50`
- `GET /v1/memories/search?q=...` — returns stored matches only.
- `DELETE /v1/memories/{id}`

Authentication is not implemented yet. Do not expose this service to the internet until it is added.

## Design

Dark charcoal surfaces with a single warm orange accent, following the approved reference interface. The brief's blue/violet accents were replaced by that reference's orange. Tokens live in `mobile/src/theme/tokens.ts`.
