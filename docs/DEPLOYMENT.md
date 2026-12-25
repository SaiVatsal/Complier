# Deployment and packaging

## Workstation service

Use Node.js 24 or 26 and npm. From the source root run `npm ci --ignore-scripts`, `npm run build`, `npm test` and `npm start`. Keep optional npm packages enabled for platform-specific esbuild and resvg dependencies. Open http://127.0.0.1:8787. Stop a foreground instance with Ctrl+C.

| Variable | Default | Purpose |
|---|---|---|
| HOST | 127.0.0.1 | Bind address. Other values require a token of at least 32 characters. |
| PORT | 8787 | HTTP listener |
| PUBLIC_ORIGIN | unset | Canonical public HTTPS origin with no path or trailing slash, used for Host and Origin checks |
| API_TOKEN | unset | Bearer token for every /api route. Use a strong unique secret. |
| OLLAMA_MODEL | unset | Ollama model tag. Without it AI requests fail explicitly. |
| OLLAMA_URL | http://127.0.0.1:11434 | Private Ollama server origin, used only by the backend |

To enable AI, provision Ollama and ensure `ollama list` includes the selected model. Set OLLAMA_MODEL before starting Node. A server change requires a restart. The model adapter uses /api/chat with streaming and thinking disabled. Keep Ollama on a private interface. Verify the end-to-end connection with `node test/ai-ui.mjs` and Google Chrome. The test expects a model that can solve a short arithmetic task.

## Containers and HTTPS

Build with Docker Engine and Compose v2. The following POSIX commands generate an ephemeral local token. Supply a managed secret for a persistent service.

```sh
export API_TOKEN="$(openssl rand -hex 32)"
docker compose config --quiet
docker compose up -d --build
curl -fsS http://127.0.0.1:8787/health
curl -fsS -H "Authorization: Bearer $API_TOKEN" http://127.0.0.1:8787/api/status
docker compose down
```

The non-root runtime has a read-only filesystem, dropped capabilities and process, CPU and memory limits. The mapped port is restricted to host loopback. The optional model must be reachable from the container's network. A service bound only to host loopback may need a private gateway or a separately provisioned model container. Set OLLAMA_URL accordingly. Never make the model port public.

For controlled remote access, terminate TLS at a reverse proxy, pass through the original Host and Authorization headers, set PUBLIC_ORIGIN to the external HTTPS origin and deny direct access to the upstream port. Set a request limit of 96 KiB and allow about 100 seconds for generation. Apply per-user access controls and quotas at the proxy. The app sees the proxy peer's IP and does not trust X-Forwarded-For. Read [security](SECURITY.md) before external access. Route both frontend and API through one origin. Put the token in Settings for AI use.

For standalone static hosting, serve the contents of dist/ over HTTPS at the origin root. Serve .wasm as application/wasm, .js as text/javascript, .css as text/css and .woff2 as font/woff2. Preserve the CSP in index.html. Add frame-ancestors 'none' in a response header or X-Frame-Options DENY. Deploy assets atomically and revalidate on each version. A static host alone provides offline examples and client execution. Proxy /api to enable the AI server. Opening index.html over file:// is unsupported.

## Windows x64

Run `npm run windows` on Windows after npm installation. electron-builder downloads Electron and the NSIS tools on first use. This generates release/win-unpacked/Complierz.exe, Complierz-Portable-1.0.0-x64.exe, and Complierz-Setup-1.0.0-x64.exe. The unpacked executable needs the files next to it. The portable package self-extracts. The installer is per user. Run `node desktop/smoke.mjs` to exercise the unpacked app.

The supplied configuration has win.signExecutable disabled. For an official release enable signing, configure your certificate and timestamp service through a secured build environment, sign the embedded app and final packages, and validate publisher identity with SignTool. Test install, update and uninstall under a clean user account. No publishing endpoint is configured.

## Android

Use JDK 17, Android SDK platform 36, build tools 35.0.0 and platform-tools. Point JAVA_HOME and ANDROID_HOME to those installations. The included Gradle 8.13 wrapper uses a pinned distribution checksum. First run `npm run build` from the root.

```powershell
android\gradlew.bat -p android :app:assembleDebug :app:bundleRelease :app:lintDebug
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
adb shell am start -n dev.complierz.app/.MainActivity
```

For Linux use `bash android/gradlew -p android` with the same task names. The debug APK supports WebView inspection. On a dedicated test emulator, after the application starts and the generator is visible, the test uses the following PowerShell commands. Connect only that emulator or specify its serial with adb -s.

```powershell
$appProcess = (adb shell pidof dev.complierz.app).Trim()
adb forward tcp:9268 localabstract:webview_devtools_remote_$appProcess
node test/android.mjs
adb forward --remove tcp:9268
```

Unsigned release output is at android/app/build/outputs/bundle/release/app-release.aab. For a store release, set all of COMPLIERZ_KEYSTORE (absolute path or relative to android/), COMPLIERZ_STORE_PASSWORD, COMPLIERZ_KEY_ALIAS and COMPLIERZ_KEY_PASSWORD from a private secret store. Then run :app:assembleRelease and :app:bundleRelease, verify the APK with apksigner and the signed AAB with jarsigner, and validate the bundle with bundletool. Use your own application ID before first publication and increment versionCode for updates. Do not distribute the debug certificate or embed secrets in the web assets.

## CI, monitoring and rollback

The verify workflow builds, tests, audits, runs browser checks, builds the container and probes its health. The packaging workflow runs on version tags or manual dispatch and uploads unsigned Windows apps plus a debug APK and unsigned bundle. It does not publish to stores. Keep workflow permissions read-only and review pin updates. Preserve the last verified release and checksums. Monitor HTTP health, 429/5xx counts, execution latency and model health without logging source. Roll back by restoring the entire previous dist and server release or container image together. Android store rollbacks require a replacement build with an increased version code.
