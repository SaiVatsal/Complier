# Complierz implementation plan
**Goal** Deliver a verified multi-platform prompt-to-program workbench.
**Architecture** Share a single editor, generator catalog and WebAssembly runner. The Node HTTP service exposes the same operations plus an optional Ollama model. Each execution has fresh worker state.
**Stack** Node, esbuild, CodeMirror, QuickJS, WASI, Electron, Gradle and Android Java.

1. Write a failing JS prompt test in test/engine.test.mjs. Implement engine/generate.mjs, engine/run.mjs and the server worker. Verify Fibonacci for 10 terms using node --test, then check live local Gemma generation and run the generated code.
2. Add per-language tests for TS, Python and Lua, syntax failures, standard input and resource limits. Add the additional runtimes and measure cold starts. Verify node --test again.
3. Exercise /api/generate and /api/run using fetch against a temporary server. Check auth, malformed input, origin and rate controls. Build a keyboard-accessible editor with explicit execution, examples, local history and settings. Bundle with npm run build. Use Playwright at desktop and phone sizes to verify generation, output and recovery.
4. Package dist in desktop and android. Build the Windows installer, standalone EXE, APK and AAB. Exercise the EXE and an isolated emulator, validate bundle and signatures.
5. Write Docker, CI and installation, architecture, API, compatibility, security, deployment and license notes. Run the full test suite, dependency checks, benchmarks and artifact verification. Preserve results, hashes and outstanding limitations.
