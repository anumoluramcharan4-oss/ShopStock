# Shop Stock

A single-owner grocery inventory app for Android, built with Expo SDK 58, React Native, TypeScript and Supabase. The project includes a separate persistent demo. The [walkthrough](DEMO.md) takes five minutes.

## Fastest preview

Open `release/Shop-Stock-Demo.html` in Chrome on the demonstration computer. Choose **Enter demo as owner**. The file includes its scripts and fonts. Keep it in the same location and use the same browser profile. Private browsing or clearing site storage can discard changes. Android and browser demo stores are independent. Only use fictional data.

For Android, use a trusted local Wi-Fi network shared by the development machine and the phone. Install an Expo Go version compatible with SDK 58, then scan the QR in the Expo terminal. No public tunnel is required. The server must stay running. A guest network that isolates clients may block access.

```sh
# From this directory with Node 24
npm ci
# In a new checkout only, if .env does not exist
cp -n .env.example .env
EXPO_PUBLIC_MODE=demo npm run preview -- --port 8091
```

Alternatively, run `npm run web`. To rebuild the standalone file, run `EXPO_PUBLIC_MODE=demo npm run bundle`, followed by `npm run portable`. Only package demo exports. Run `node qa/package-demo.mjs "$(ipconfig getifaddr en0)"` on a Mac using en0 to also regenerate the LAN QR for port 8091. The source ZIP excludes generated outputs, credentials and node_modules.

## Private APK

Use an authorized Expo account and a private project with free build capacity. Confirm no charge before starting. From a clean checkout with dependencies installed, use `EXPO_PUBLIC_MODE=demo npx eas-cli build --platform android --profile preview`. Download the resulting internal APK only to approved devices. For local builds, install the Android SDK after reviewing its licence and configure a compatible JDK. Use `EXPO_PUBLIC_MODE=demo npx expo run:android --variant release` for local verification. Use proper signing before any distribution. The demo app ID ends in .demo. The production ID is in.brave.shopstock.

## Production setup

Follow [database setup](supabase/README.md) for the owner, migration and optional legacy import. Put only the project URL and publishable key in the local environment, set EXPO_PUBLIC_MODE=production, and restart or rebuild. For email recovery, configure the Supabase recovery email template to display the one-time code using `{{ .Token }}`. Verify email delivery and login before the trial. Public signup must stay disabled. No test credentials or sample rows are inserted by the production bootstrap. Do not upload customer data to a test project.

## Architecture and conventions

- App.tsx manages authentication, protected screens, five tabs, history, language, a quick-action sheet and serialized saves. Navigation uses a small typed state stack. No Expo Router migration was required. Shared inputs, searchable selectors, calendar and feedback are bilingual. Product and supplier entries remain in their original language.
- model.ts defines the record types. domain.ts handles stock, order receipts and reports. quotes.ts normalizes offers using decimal arithmetic. The same UI reads an isolated draft, then updates the dashboard after persistence succeeds. Batch costs and agreed rates use rupees. Quantities are whole units or thousandths of kg/L. Totals use Decimal and PostgreSQL numeric. Expiry dates are inclusive through the indicated day in India.
- Demo uses a single atomic SQLite snapshot on Android and browser local storage on web. Production uses Supabase Auth, Android SecureStore and two PostgreSQL RPCs. Full-shop commits use a locked version and request ID with ledger and receipt validation. An ambiguous network failure requires a refresh before re-entry. Review movements when reconciling a timeout. No production offline queue.
- Available inventory excludes expired lots, recorded disposals and pending orders. Low stock means positive sellable stock at or below the threshold. Profit uses recorded sales less batch cost and excludes tax, freight and overhead. Supplier delivery charges affect comparisons. Order lines store quantities and agreed product rates. Keep the original quotation for grades and delivery terms.
- Use More to sign out or change language. Only demo has reset. Mobile data is manual. Continue using the shop's current billing system and reconcile at closing.

## Verification and roadmap

See [QA evidence](QA.md). Before live use, verify hosted Auth and recovery, validate the APK on the owner's device, reconcile opening counts and have a Telugu speaker review store terminology. Next, add import tools and paginated records as history grows. Defer payments, GST billing, employee roles, barcode repacking, marketplace data, automated messages and offline sync.

The Expo starter licence is retained. Third-party packages retain their licences. Manrope and Noto Sans Telugu are bundled under SIL OFL. Feather icons are MIT licensed. See THIRD_PARTY.md for bundled artwork notices.
