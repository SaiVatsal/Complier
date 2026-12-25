# Automated test report

25 December 2026 · Windows x64 · Node.js 26.13.1 · npm 11.20.0 · JDK 17 · Gradle 8.13 · Android Gradle plugin 8.13.2

## Results

| Check | Result | Evidence |
|---|---|---|
| Node suite | 26 passed, 0 failed, 0 skipped | `npm test` covers all six offline templates in each language, buffered input, syntax errors, Promise callbacks, time and output limits, host isolation checks, model parsing, JSON limits, authorization, rate limits, invalid origin, and API composition. |
| Clean extraction | Pass | A fresh offline npm ci with install scripts disabled, production build and 26 tests succeeded from a separate extraction. The rebuilt assets matched the ten original files byte-for-byte. |
| Web production bundle | Pass | `npm run build` generated ten assets. Playwright ran installed Chrome at 1440×900, 390×844, 768×1024, 320×640 and 844×390. All four runtimes produced 720 for 6 factorial on desktop. Smaller sizes exercised JavaScript. History, settings, editor input, cancellation and output visibility were checked. |
| Live AI | Pass | Gemma 4 via Ollama, model tag gemma4:e2b. A prompt requested the sum of squares of 1 through 5. The browser received editable code, no automatic execution, then printed 55 after Run. One observed generation took 21.567 s. Model responses and latency can vary. |
| Windows packaged app | Pass | Playwright launched the unpacked Electron EXE in a fresh profile. JS printed ten Fibonacci terms. TypeScript, Python and Lua printed 720. The packaged ASAR matched all ten dist files. |
| Windows portable EXE | Pass | Launched the self-extracting package with an isolated profile. The runtime identified Electron 45.8.2. Python returned 720 and a live model request returned source that produced 55. The portable NSIS template disables its embedded CRC. Use the supplied SHA-256 checksum for file integrity. |
| Windows installer | Structural checks passed | Valid PE and NSIS CRC. 7-Zip verified 74 files in the extracted payload. SHA-256 matched the tested executable and app.asar. The installer was not installed or uninstalled on the host. |
| Android build | Pass | Debug APK and release AAB built with SDK 36 and build tools 35.0.0. Final lintDebug reported no issues. apksigner verified the APK debug signature. bundletool 1.18.3 validate exited 0. The AAB is unsigned. |
| Android device test | Pass | Installed APK on an Android 15 API 35 x86_64 emulator with WebView 124. Browser automation connected to the debug WebView and verified each language printed 2 3 5 7 for primes through 10. |
| Package consistency | Pass | ZIP CRC checks and byte-for-byte comparison of all ten web assets in the web ZIP, APK and AAB. |
| Dependency checks | Pass | npm ls --all succeeded. npm audit found zero known advisories after dependency overrides. This covers npm's advisory data and excludes embedded runtime security review. |
| Containers and CI | Configuration checked only | The Compose, Dependabot and two workflow files parsed as YAML. No Docker Engine or CLI was available. The workspace was not a connected GitHub repository. Neither Docker runtime behavior nor hosted Actions runs are claimed. |

## Reproduction

View the [desktop browser capture](workspace.png) and [Android emulator capture](android.png).

Use the commands in the [README](../README.md) and [deployment guide](../docs/DEPLOYMENT.md). For archive verification place the named outputs under release/ and run `python scripts/verify.py` with Python 3.11 or newer. This extracts the unsigned installer payload into .local/ for a separate `7z t .local/installer-payload.7z` check. Rebuild the source archive with `python scripts/source.py`. Workstation measurements are recorded in [PERFORMANCE.md](PERFORMANCE.md).

## Issues addressed during testing

The initial Lua loader used only the modern WASI namespace. The installed interpreter also needs the legacy import. Android WebView could not fetch interpreter files from the worker, so the main page now loads and transfers them. Tests caught queued Promise callbacks being discarded before completion. Execution now drains pending jobs under a cap. The editor prevents stale output after changes to standard input and opens the console after running from the expanded view. The final dependency pins replaced vulnerable packaging dependencies. See [known limitations](../docs/LIMITATIONS.md) for remaining release work.
