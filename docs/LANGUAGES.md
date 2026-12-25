# Language compatibility

The same browser bundle runs on all clients. The HTTP API uses the same engine with a fresh Node worker. Checks cover executable examples, standard input and errors. A pass does not certify every language feature or library.

| Language and API ID | Front end and runtime | Web | Windows x64 | Android 15 | HTTP | Input and output |
|---|---|---|---|---|---|---|
| JavaScript · javascript | QuickJS 2025-09-13 via quickjs-emscripten 0.32 | Pass | Pass | Pass | Pass | readline(), console.log() |
| TypeScript · typescript | Sucrase 3.35 strips types, then QuickJS | Pass | Pass | Pass | Pass | readline(), console.log() |
| Python · python | CPython 3.12.0 in WebAssembly | Pass | Pass | Pass | Pass | input(), print() |
| Lua · lua | Lua 5.4.6 in WebAssembly | Pass | Pass | Pass | Pass | io.read(), print() |

The interpreters compile source into internal bytecode and run it in memory. The workbench does not produce native binaries from user programs. JavaScript and TypeScript accept plain scripts. Queued Promise jobs run after the main script, with a 10,000-job ceiling. There are no browser or Node APIs, module loaders, timers or asynchronous I/O. TypeScript diagnostics are syntax and runtime diagnostics. Type checking needs a separate tool.

Python and Lua use the libraries present in the pinned WASI builds. Use built-ins first. Installing packages, importing arbitrary native extensions, opening host paths, networking and spawning processes are unsupported. The Python runtime file is about 25 MiB and loads on demand. Lua can return generic diagnostics for trapped errors.

Offline examples include Fibonacci, primes up to a limit, factorial, ascending sort, inclusive range sum and Hello World. The offline parser uses keywords and integers. It can miss other qualifiers. It restricts Fibonacci to 1–79 terms, factorial to 0–18, and prime limits to 2–10,000. Use AI mode for other objectives or edit the code directly.
