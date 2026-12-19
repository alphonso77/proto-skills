# __ADR__. Mobile client: Expo, run in Expo Go

status: accepted
date: __DATE__
deciders: project owner
supersedes: 
superseded-by: 

## Context

The prototype needs a native phone client that can be tried on a real device during
development without an Apple developer account, Xcode or native builds. A phone cannot use
the web app's dev proxy, and `localhost` on a phone means the phone itself.

## Options considered

1. **Expo (managed workflow) run in Expo Go** – scan a QR code; no Xcode or signing; limited to the native modules bundled in Expo Go.
2. **Bare React Native or an Expo development build** – any native module; needs Xcode and an Apple developer account to install on a device.
3. **PWA of the web app** – nearly free; not native; weaker platform feel.

## Decision

Option 1. `apps/mobile` is an Expo app in the npm workspace, importing types from
`packages/shared` and calling the same `/api/v1` routes. It reads an absolute API URL from
`EXPO_PUBLIC_API_URL`; `make mobile` fills it with the Mac's LAN address, and an ngrok tunnel
is the fallback when the phone is not on the same network.

## Consequences

- Good: a one-command test loop on a real phone; types shared with the API and web.
- Accepted cost: Expo Go must match the project's SDK (update it from the App Store); the first native module outside Expo Go means a development build and a superseding ADR.
- The API is unauthenticated, so an ngrok tunnel exposes it publicly while it runs; keep tunnels short-lived until auth exists.
- `apps/mobile` is typechecked and bundle-exported in CI; no store builds yet.
