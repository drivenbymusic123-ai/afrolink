# Afrolink

Afrolink is a responsive web app with an installable Progressive Web App (PWA) client. It runs in supported browsers on Android, iPhone/iPad, Windows and macOS. The app is not currently distributed as a signed APK, Windows installer, Mac app bundle or App Store release.

## Run the web app locally

1. Install Node.js 22+ and npm.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. For authentication and social data, create a Supabase project and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
5. Apply both SQL migrations in order: `202612310001_initial_schema.sql`, then `202612310002_browser_pairing.sql`.
6. In Supabase Auth settings, enable email/password sign-in and add `http://localhost:3000/**` as a local redirect URL.
7. Run `npm run dev`.

The landing page works without Supabase credentials. Sign-up, profiles, posts, searches, likes, comments, bookmarks and uploads require Supabase configuration and the migration.

## Install on devices

PWA installation requires the deployed site to use HTTPS. Open the Afrolink website online once, then:

- **Android:** Chrome menu → **Install app** / **Add to Home screen**.
- **iPhone/iPad:** Safari **Share** → **Add to Home Screen**.
- **Windows:** Edge or Chrome → **Install this site as an app**.
- **macOS:** Safari **File → Add to Dock**, or Chrome **Install page as app**.

Browsers may label these choices differently. The install button appears when the browser offers an install prompt. App-store/native packages and their signing credentials are not part of this project yet.

The service worker caches the app shell, static assets and pages visited while online. Social feeds, authentication and media still require the internet; the offline cache is not a full offline copy of the social network.

## Local Wi-Fi chat (internet not required)

This MVP uses a **computer as the room host**. Windows, macOS and Linux computers can host; Android, iPhone/iPad and other computers join from their browser on the same Wi-Fi or hotspot.

1. Install the project dependencies on the host while online: `npm install`.
2. Connect the host and guest devices to the same private Wi-Fi or hotspot. Guests do not need internet access.
3. In the project folder on the host, run `npm run lan-chat`.
4. The terminal prints a local address (for example `http://192.168.1.20:8787`) and a temporary room code. Allow Node.js through the host firewall on **private/local networks only** if prompted.
5. Guests open the local address in a browser and enter the room code. Members can create and join group rooms; the invite link can be copied from the chat page.

The host must keep the command running. Chat history and groups exist only in host memory and are erased when the process stops. The room is not end-to-end encrypted; use a trusted network, do not share sensitive information, and do not configure router port forwarding. Phone/tablet hosting and app-based LAN discovery are not implemented yet.

Optional LAN-host settings: `AFROLINK_LAN_PORT` changes the default port `8787`; `AFROLINK_LAN_CODE` sets a room code instead of generating one. Share the address and code only with intended members.

## Commands

- `npm run dev` — start the web app for development
- `npm run build` — production build
- `npm start` — serve the production build
- `npm run lint` — run ESLint
- `npm run lan-chat` — host an internet-independent local chat room
- `npm run capacitor:add:android` — create the Android wrapper project (once)
- `npm run capacitor:sync` — sync the configured hosted app URL into Android
- `npm run android:debug` — build a debug APK (requires Android SDK and Java 21)
- `npm run desktop:win` / `npm run desktop:mac` — package an Electron installer on the matching OS

## Environment

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | For online account/data features | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For online account/data features | Supabase publishable/anon key; safe in the browser with RLS enabled |
| `AFROLINK_APP_URL` | For native wrappers | Deployed HTTPS Afrolink website origin; defaults to the example `https://afrolink.vercel.app` |
| `AFROLINK_LAN_PORT` | No | Local chat host port; default `8787` |
| `AFROLINK_LAN_CODE` | No | Optional local chat room code; generated randomly when omitted |

Never put a Supabase service-role key in a `NEXT_PUBLIC_` variable or browser code.

## Implemented scope and next work

The web MVP includes email sign-up/login/password reset, profile editing and following, profile/post search, text/photo/video post publishing, chronological feeds, likes, comments, bookmarks, a device-persisted light/dark theme, PWA installation/offline shell, and local Wi-Fi group chat. The online marketplace button redirects to the separate KampusX Google Play listing; Afrolink has no shopping or payment processing.

Online Stories, personalized recommendations, trending, communities, private messaging, notifications, full privacy enforcement, admin/moderation tools, native store releases, phone-hosted LAN chat, and persistent/offline social feeds are not implemented. The database migration is an MVP foundation, not a security or launch certification. Review RLS policies, enable auth protections/rate limits, test migrations on a non-production project, and add abuse controls before launch. Neither local nor online messages are end-to-end encrypted.

## Publish Afrolink as a website

The project folder (`/root/afrolink`) contains the website source. It is a Next.js server-rendered app, so deploy it to a Node.js host; uploading the source directory to static-only hosting (for example, basic shared hosting that only serves HTML files) will not run the application.

### Deploy with Vercel without connecting GitHub

1. Create a Supabase project and run both migrations, in order, in its SQL Editor: `202612310001_initial_schema.sql`, then `202612310002_browser_pairing.sql`.
2. In the Supabase dashboard, copy the project URL and publishable/anon key. Do not use a service-role key in the website.
3. Install Node.js 22 or newer on your computer, open a terminal in the Afrolink folder, and run:

   ```sh
   npm install
   npx vercel login
   npx vercel
   ```

   Follow the prompts to create a Vercel project. This uploads the local project directly; a GitHub account is not required.
4. In the Vercel project dashboard, open **Settings → Environment Variables** and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for **Production** (and Preview if needed).
5. Deploy the production site from the project folder:

   ```sh
   npx vercel --prod
   ```

6. In Supabase **Authentication → URL Configuration**, set the deployed HTTPS site as the Site URL and add its auth callback/redirect URLs. Add `http://localhost:3000/**` for local development.
7. Open the deployed HTTPS address and test sign-up, login, posts and uploads. In Vercel **Settings → Domains**, add a domain you own and follow the displayed DNS instructions if you want a custom address.

Vercel account login, a Supabase project, and ownership of any custom domain are external requirements; never paste passwords or private keys into the source code. The app's public Supabase URL and anon/publishable key are browser configuration and must be protected by the database's Row Level Security policies.

### Other Node.js hosts

Use a host that supports Next.js 16 and Node.js 22+, configure the same two Supabase environment variables, run `npm run build`, and start the server with `npm start` (or use the host's Next.js deployment integration). Apply the production database migration and configure the Supabase production auth URLs before accepting users. Static-only hosting is not compatible with this server-rendered app.

## Installing and making native packages

Once Afrolink is deployed over HTTPS, people can install the existing PWA without an app-store package: Android Chrome → **Install app**, iPhone/iPad Safari → **Share → Add to Home Screen**, Windows Edge/Chrome → **Install this site as an app**, and macOS Safari → **File → Add to Dock**. This is the current cross-device install option; it is not an APK, Windows `.exe`, signed Mac app, or App Store release.

### Android (Capacitor)

`android/` is the Capacitor Android project (`com.afrolink.app`). It loads the hosted Next.js website rather than trying to export the SSR app as static files. Set `AFROLINK_APP_URL` to your deployed HTTPS origin in the terminal environment, install Android Studio with the Android SDK and Java 21, then run:

```sh
npm install
npm run capacitor:sync
npm run android:debug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Open `android/` in Android Studio to run it on a device/emulator. The first build needs the Android SDK and network access to fetch Gradle dependencies.

### Windows and macOS (Electron)

Electron packages a secure desktop shell that opens the hosted website; it does not bundle a standalone Next.js server. Set `AFROLINK_APP_URL` to your production HTTPS origin in the terminal environment and build on the matching OS:

```sh
# Windows, on Windows
npm run desktop:win

# macOS, on macOS
npm run desktop:mac
```

Installers are written to `release/`. The macOS `.dmg`/`.zip` and Windows NSIS `.exe` can be built unsigned for testing; operating systems may show security warnings. Code-signing and notarization are separate release requirements.

### GitHub Actions builds

Push this project to your GitHub repository, then run **Actions → Android APK** or **Desktop installers → Run workflow**. The workflows build Android debug APKs on Ubuntu and Windows/macOS installers on their respective hosted runners. They publish downloadable workflow artifacts; pushing a `v*` tag creates/updates a GitHub Release with the build files. Add a repository **variable** named `AFROLINK_APP_URL` pointing to your deployed HTTPS website to replace the example default.

Android debug builds need no signing secrets. To also produce a signed release APK, add these repository **secrets**: `ANDROID_KEYSTORE_BASE64` (base64-encoded release `.jks`/`.keystore` file), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`. The release key must be backed up securely; never commit it or print it in CI logs. Desktop artifacts build unsigned without secrets.

### SSR and pairing limitations

Capacitor and Electron are configured as hosted-site wrappers. They require internet access and a working deployed Next.js server; this project cannot be exported as a static-only app because it uses Next.js App Router/SSR behavior. With Capacitor's remote URL enabled, a lost connection shows the WebView's network error; `capacitor-web/index.html` is a bundled placeholder only if the remote URL is disabled, not an automatic offline fallback. Native auth, routes, media and server-side features continue to depend on the hosted app and Supabase.

The `/link` QR flow uses `supabase/migrations/202612310002_browser_pairing.sql`: it creates a five-minute one-time code, allows an authenticated user to approve it, and lets that user list/remove pairing records. The QR contains no Supabase access or refresh token. **This is device approval/registry, not a WhatsApp-style auth-session transfer:** each browser must sign in independently. Removing a pairing record does not remotely invalidate a separately created Supabase browser session; log out on that browser as well. Apply both migrations in order. No extra Supabase secret or environment variable is needed.

Before a public launch, use managed object storage and a video-processing pipeline for large uploads, review the database RLS/auth protections, and complete the unimplemented features and moderation work described above.
