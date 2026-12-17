# Shop Stock verification · 17 December 2026

## Passed on this Mac

- Node 24, Expo SDK 58.1.4, React Native 0.88.2. TypeScript, ESLint, Expo dependency check and all 20 Expo Doctor checks passed.
- 18 automated tests passed. Ten domain tests cover stock, FEFO, quantities, receipts, losses, shortages and dates. Seven quotation tests cover quality, MOQ, delivery, pricing and history. One PostgreSQL integration suite covers Supabase-style permissions, replay protection, reconciliation, stale writes, rollback, receipts, demo seed and legacy import.
- Expo exported the Android Hermes runtime bundle and a web build. The LAN server returned the Expo Go manifest and Android JavaScript bundle on port 8091. This does not validate Android installation.
- Chrome mobile emulation at 390 × 844 passed on the portable demo. Owner demo entry, oats shortage, transfer, ginger ₹100 comparison, partial receipt, reload at 45 packs with 5 outstanding, expiry, Telugu selection and persistence, English switch, product create/edit, purchase, date selection, overselling rejection, valid sale, CSV download, new quotation and history, monthly losses and logout were exercised. The CSV download filename was checked. Review exported rows before use.
- A separate 360 × 780 Chrome test ran the production UI with mocked Supabase authentication and intercepted RPC requests against the actual SQL in PGlite. Sign-in, a connection error on save, retry, a single committed version, reload and sign-out passed. This is not hosted Supabase verification.

## Still required before a real trial

- Verify email/password, recovery code, access revocation and session refresh against a private Supabase project. Review RPC permissions using a second account and inspect mobile network interruptions. No live credentials were supplied.
- Install a private Android build or open the LAN preview with a compatible Expo Go. Run the script in DEMO.md twice on the demonstration phone. Check Android back navigation, SQLite persistence, SecureStore, keyboard, dialler, CSV share sheet, Telugu glyphs and actual touch sizes. No attached device or emulator was tested. A signed APK was not built. Local SDK licence review and authorized build credentials remain outstanding for the respective build paths.
- npm audit reported six moderate transitive findings in CSS selector and glob tooling. The proposed automatic fixes downgrade Expo and react-native-svg across major versions. Avoid untrusted SVG/CSS imports. Review compatible patched releases before any production deployment.
- Demo login is simulated, supplier numbers are fictional, and the sample order estimates do not promise delivery or guaranteed savings. A real session uses server authorization. For the pilot, full-shop loads and commits suit a small catalogue. Revisit this as movement history grows.

## Reproduce

Run `npm run check`, `npm run lint`, `npm test`, `npx expo-doctor` and `npx expo install --check`. Browser automation uses a locally installed Google Chrome.

```sh
EXPO_PUBLIC_MODE=demo npm run bundle
npm run portable
URL="file://$PWD/release/Shop-Stock-Demo.html" npm run qa
```

For the isolated production-path test, run the following from the project directory. Only the QA hostname is intercepted. Use the dummy configuration as written.

```sh
EXPO_PUBLIC_MODE=production EXPO_PUBLIC_SUPABASE_URL=https://qa.invalid EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock npx expo export --platform web --output-dir /tmp/shop-online
python3 -m http.server 8079 --bind 127.0.0.1 --directory /tmp/shop-online
# In another terminal
node qa/online.mjs
```
