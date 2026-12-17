# Shop Stock • Android starter

With Node 24, run npm ci in this folder to install dependencies from the lockfile. Run npm start to start Expo, then scan the terminal QR code with an Android device running a compatible Expo Go for SDK 58. The default screen uses sample oats. No real shop data is included.

For a private online test, use a dedicated Supabase project. Disable public signup, create one email/password owner through Authentication and run schema.sql in SQL Editor. Insert the owner's UUID in shop_owner (id). Add sample batches via Table Editor with product, place (shop or godown), packs and expiry date (expires). Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in a local .env file and restart Expo. Use the publishable key only. The app reads a snapshot on sign-in. Close the view and sign in again to refresh. No offline sync or stock writing is implemented.

Run npm run check for TypeScript validation.
