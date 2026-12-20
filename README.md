# Time Keeper Store

A GitHub release browser inspired by [Komi Store](https://github.com/komi-store/komi-store). This independent implementation shares one React interface between a responsive website, an installable progressive web app and an Android WebView app.

## Website

With Node 24 and npm installed, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Run `npm run build` for a production build. Serve the contents of `dist/` at the root of an HTTPS origin. The production service worker precaches the interface and bundled catalog. Installation depends on browser support. No backend, API token or user account is needed.

## Tests

Run `npx playwright install chromium` and then `npm test`. To use an existing Chromium instead, run `CHROMIUM_PATH=/usr/bin/chromium npm test`. Tests build the site, launch a preview server and use controlled GitHub responses. They cover desktop and phone layouts, search, bookmarks, collections, release selection, download history and offline launch.

## Android

Use Linux with JDK 21, zip, Android SDK Platform 35 and Android Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK root. The build also recognizes this workspace's local SDK and JDK.

```sh
npm ci
npm run android
adb install -r android/build/TimeKeeperStore-debug.apk
```

The script compiles the web assets and Java activity, aligns the APK, signs it with a local debug key and verifies the signature. Use Android 8 or newer with an updated Android System WebView. The app serves bundled files locally and opens GitHub links in an external handler. The debug APK is for testing. Keep signing keys out of version control and use a dedicated release key for publication.

## Catalog and privacy

- The 20 entries in `src/catalog.json` contain editorial descriptions, repository names, star counts and release snapshots. Platform codes are A (Android), W (Windows), M (macOS) and L (Linux). Trending follows editorial order. New releases sorts the snapshots by date.
- Opening an app requests up to ten releases from GitHub, prioritizing stable builds. Search sends the query to the public GitHub repository search API after a short delay. GitHub rate limits apply. Unfiltered search results can include projects without installers. Release filenames are used to narrow the platform list.
- The bundled catalog stays available offline. New searches on GitHub and file downloads need a connection. Review project ownership and publisher checksums before installing any third-party file.
- Saved apps, collections, preferences and the last 100 download requests are stored locally. History tracks link clicks. The browser or OS handles download completion and installation.

## Artwork

The store icon is adapted from the supplied clock and hands artwork. The banners are original generated illustrations. App logos identify their respective projects and come from [selfh.st icons](https://github.com/selfhst/icons). See [notices](public/notices.txt) for credits and library licenses.
