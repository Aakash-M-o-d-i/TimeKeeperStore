# Time Keeper Store

A GitHub release browser inspired by [Komi Store](https://github.com/komi-store/komi-store). This independent implementation shares one React interface between a responsive website, an installable progressive web app and an Android WebView app.

[Download website ZIP](https://github.com/Aakash-M-o-d-i/TimeKeeperStore/raw/refs/heads/main/downloads/TimeKeeperStore-web.zip) · [Android debug APK](https://github.com/Aakash-M-o-d-i/TimeKeeperStore/raw/refs/heads/main/downloads/TimeKeeperStore-debug.apk)

![Time Keeper Store landing page](docs/landing.webp)

## Website

With Node 24 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

The web app opens on an English landing page. Visitors can explore without an account. To run the production site, use `npm run build` followed by `npm start` and open `http://localhost:3000`. The website ZIP already includes the built `dist/` and the Node server. After extraction run `npm ci --omit=dev` and `npm start`.

### Accounts

Run the server on Node 24 with persistent storage. Email accounts use salted scrypt password hashes. Seven-day sessions use HttpOnly cookies and server-side expiry. Email ownership verification and password recovery are not included. Libraries are kept in separate local storage entries for guests and each account on the device. Anyone with access to the same browser profile can inspect local data. Changing devices does not sync the library.

Copy `.env.example` to `.env` to configure the server. For deployment, put the Node server behind HTTPS and set `APP_ORIGIN` to the full public origin including the scheme. Keep the SQLite file on a persistent private volume outside `dist/`. Serve the UI and `/api/auth` from the same origin. Static hosting alone supports guest browsing. The standalone Android WebView opens the guest catalog and does not connect to the website’s account server.

### Enable Google sign-in

1. Configure the consent screen and create a **Web application** OAuth client in [Google Cloud](https://console.cloud.google.com/auth/clients).
2. Add authorized JavaScript origins for your deployment and local testing, such as `http://localhost:3000` or `http://localhost:5173`. Include the port and omit paths.
3. Set `GOOGLE_CLIENT_ID` to the public client ID in the server environment or `.env`. Restart the server. The project uses Google Identity Services and verifies the signed ID token on the server. No client secret is used.

Google login creates an account on first use. Password accounts are never linked automatically by matching email. Until a client ID is configured, registration and login work by email only.

## Tests

Run `npx playwright install chromium` and then `npm test`. To use an existing Chromium instead, run `CHROMIUM_PATH=/usr/bin/chromium npm test`. Tests exercise the account service, build the site, launch a temporary server with in-memory SQLite and use controlled GitHub responses. The Google identity verifier is mocked during automated tests. They cover desktop and phone layouts, search, bookmarks, collections, release selection, download history and offline launch.

## Android

Use Linux with JDK 21, zip, Android SDK Platform 35 and Android Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK root. The build also recognizes this workspace's local SDK and JDK.

```sh
npm ci
npm run android
adb install -r android/build/TimeKeeperStore-debug.apk
```

The script compiles the web assets and Java activity, aligns the APK, signs it with a local debug key and verifies the signature. Use Android 8 or newer with an updated Android System WebView. The app serves bundled files locally and opens GitHub links in an external handler. The debug APK is for testing. Keep signing keys out of version control and use a dedicated release key for publication.

## Catalog and privacy

- The 25 entries in `src/catalog.json` contain editorial descriptions, repository names, star counts and release snapshots. Platform codes are A (Android), W (Windows), M (macOS) and L (Linux). Explore supplements these entries with the public [Komi Store feed](https://github.com/komi-store/komi-store-backend-data). Top Charts merges its platform feeds and sorts by trending score, release date or stars. When the feeds are unavailable the local Trending chart uses average downloads per day since release.
- Opening an app requests up to ten releases from GitHub, prioritizing stable builds. Search sends the query to the public GitHub repository search API after a short delay. GitHub rate limits apply. Unfiltered search results can include projects without installers. Release filenames are used to narrow the platform list.
- The bundled catalog stays available offline. New searches on GitHub and file downloads need a connection. Review project ownership and publisher checksums before installing any third-party file.
- Favorites, hidden and recently viewed entries, collections, preferences and the last 100 download requests are stored locally. History tracks link clicks. The browser or OS handles download completion and installation. Library → Updates compares requested versions to the latest stable release. The website cannot inspect installed software, install updates silently or sync a GitHub account.

## Artwork

The store icon is adapted from the supplied clock and hands artwork. The landing page illustration and Mount Fuji masthead are original generated artwork. The Manga and Classic themes adapt the native Komi Store interface at [efda530](https://github.com/komi-store/komi-store/tree/efda530) to React. See the [Apache 2.0 license](public/komi-license.txt). App logos identify their respective projects and come from [selfh.st icons](https://github.com/selfhst/icons) and project repositories. See [notices](public/notices.txt) for credits and library licenses.
