# Dependency and license inventory

[dependencies.tsv](dependencies.tsv) lists 359 resolved npm lockfile entries including optional platform packages and build tools. Columns include package, version, declared license, install path and registry URL. Regenerate with `node scripts/inventory.mjs`. Exact integrity hashes are recorded in package-lock.json. The build collects shipped package licenses and notices in dist/THIRD-PARTY.txt. Preserve that file in redistributed web and native builds.

| Component | Version | License or notice |
|---|---|---|
| QuickJS Emscripten core and embedded build | 0.32.0 | MIT, plus the QuickJS license in licenses/ |
| Sucrase | 3.35.1 | MIT |
| @antonz/python-wasi | 3.12.0 | Apache-2.0 packaging, CPython license in licenses/ |
| @antonz/lua-wasi | 5.4.6 | MIT packaging and Lua MIT license in licenses/ |
| @bjorn3/browser_wasi_shim | 0.4.2 | MIT or Apache-2.0 |
| CodeMirror 6 and Lezer | See lockfile | MIT |
| Lucide | 1.96.0 | ISC and included icon notices |
| Inter and JetBrains Mono via Fontsource | 5.3.2 and 5.3.1 | SIL Open Font License 1.1 |
| Electron | 45.8.2 | MIT, Chromium and bundled component notices distributed with the desktop runtime |
| electron-builder | 26.18.0 | MIT, uses NSIS and 7-Zip during Windows packaging |
| esbuild and resvg-js | 0.28.2 and 2.6.2 | MIT and MPL-2.0, build tools |
| playwright-core | 1.66.0 | Apache-2.0, test tool |
| Gradle wrapper and Android Gradle plugin | 8.13 and 8.13.2 | Apache-2.0, build tools |
| Android SDK and system WebView | SDK 36, device-dependent WebView | Separately installed platform components under their respective terms |

Node, Chrome, Android SDK, JDK, Ollama, model weights and Docker are separate installations. Review their terms and your chosen model license before distribution. No model weights or signing identities are included. The supplied project is private and does not assign a new open-source license to the author's code.

The npm overrides pin patched releases of semver, minimatch and tar for the packaging toolchain. Recheck compatibility, package builds and advisories before updating. A registry audit does not scan interpreter binaries or establish that a release has no vulnerabilities.
