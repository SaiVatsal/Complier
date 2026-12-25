# Architecture

## Components and boundaries

```mermaid
flowchart LR
  User --> UI[Shared editor]
  UI --> Catalog[Offline generators]
  UI -->|AI prompt and language| HTTP[Complierz HTTP service]
  HTTP -->|private API| Model[Ollama]
  Catalog --> Review[Editable program]
  Model --> HTTP --> Review
  Review -->|Run| Worker[Disposable Web Worker]
  External[API caller] -->|POST /api/run| HTTP
  HTTP --> Node[Disposable Node worker]
  Worker --> Engine[Shared WebAssembly engine]
  Node --> Engine
  Engine --> Output[Plain text and diagnostics]
```

- **web/** owns the interface and per-language drafts. CodeMirror keeps syntax highlighting, wrapping, keyboard input and editing history. The editor resets undo state when switching languages. Settings and run history use origin-local storage. The token stays in the running page. The UI displays results with text nodes.
- **engine/generate.mjs** defines the four language identifiers and six parameterized examples. Offline mode emits source from validated integer parameters. Unknown requests yield a message. The generator never has execution privileges.
- **server/model.mjs** supplies a constrained instruction and the selected language to an operator-configured Ollama chat endpoint. It extracts plain source or fenced code, rejects truncated responses and caps response size. No model tools or execution callbacks are registered. Generation and execution remain separate operations.
- **engine/run.mjs** gives each JavaScript program a new QuickJS context. TypeScript passes through Sucrase first. **engine/wasi.mjs** checks the interpreter binary's memory section, applies a bounded maximum before instantiation and constructs a WASI descriptor table for standard streams only. No caller supplies interpreter bytes. The server reads package files. The client transfers the corresponding bundled asset into its worker, including on WebView where worker asset requests can bypass the asset handler.
- **server/http.mjs** accepts static allowlisted file types from the flat dist folder, handles HTTP validation, per-peer quotas, origin checks and optional bearer authentication. **server/execute.mjs** dispatches jobs to workers with an empty environment and a hard termination timer. The API is stateless except for in-memory rate and concurrency counters. No database is required.
- **desktop/** serves a private asset origin from the Electron package. **android/** uses a Java WebView with a local HTTPS asset handler. Both hosts deny external navigation and provide no arbitrary native bridge to page scripts.
- **scripts/build.mjs** creates a minified web bundle, locally hosted fonts, icon, runtime assets and notices. The same dist directory feeds both native builds. Node executes the source modules directly.

## State and failures

The browser permits one active generation or execution. New model replies are discarded after conflicting edits. Cancelling generation aborts the fetch. Stopping execution terminates the worker. Input or source changes invalidate previous output. A completed manual run saves a bounded history record with time, language, prompt, code and stdin. Output and tokens are excluded. Reopening history restores source without running it. Reload starts from the built-in sample.

API clients may generate and run in two calls or submit their own code. Non-2xx responses describe transport, validation, authorization or provider failures. Valid execution requests return structured results even when a program fails. A worker exit cannot be reused by another request. No automatic retries submit source twice.

## Extension points

Adding a language requires a catalog entry, generator templates, editor mode, constrained runtime adapter and tests on both worker hosts. Keep new binary assets local and enforce memory, input, output, deadline and host capability limits. Update the matrix, notices and package checks. A new model provider belongs behind the server adapter. Keep model credentials and provider endpoints out of generated code and client bundles.
