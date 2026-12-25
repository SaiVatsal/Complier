# Security model

## Intended use

Run the workstation service on loopback for one trusted user, or behind an authenticated, TLS-terminating reverse proxy in a controlled environment. Treat prompts, generated source, application output and model responses as untrusted. The built-in launch sample is fixed. Generation cannot invoke a compiler or an external tool. A user explicitly runs edited and model-generated programs.

## Execution controls

| Control | Implementation |
|---|---|
| Runtime boundary | Guest JavaScript runs in QuickJS compiled to WebAssembly. Python and Lua use pinned WebAssembly interpreters and a JavaScript WASI shim. No shell invocation, native compiler command, host eval or user-supplied runtime binary. |
| Guest capabilities | QuickJS receives print, console.log and buffered readline. WASI receives a read-only input file, output and error streams, no inherited environment and no preopened directories. |
| Time | QuickJS interrupt after about 2 s. Worker termination after 4 s on the service or 6 s in the client. The client allows a separate 30 s to load a runtime file. |
| Memory | QuickJS heap limit 24 MiB with a 512 KiB interpreter stack. Python and Lua memory maxima limited to 1,536 pages, or 96 MiB. Server workers also request a 96 MiB old-space limit. |
| Output | QuickJS allows 32,768 UTF-16 code units on stdout and up to 4,096 for a caught error. WASI shares 32 KiB across stdout and stderr. Excess fails the run. |
| HTTP | Strict JSON limits, 128 connections, fixed per-peer quota, three active jobs, controlled origins, no trusted forwarded IP headers, token comparison with timingSafeEqual. Service binds to IPv4 loopback by default. |
| Model | Fixed server-side URL, redirect rejection, 90 s deadline, 128 KiB decoded response cap, 16,384-character program limit, no model tools. Clients support HTTPS servers and development loopback. |
| Client | CSP restricts script and worker sources to packaged assets with WebAssembly compilation enabled. Source and output are text. Electron uses context isolation, sandbox and disabled Node integration. WebView disables file and content access, cleartext traffic and release debugging. |

Memory bounds apply to guest memory and selected worker resources. They do not bound total process memory, decompression, JIT overhead or all host allocations. A worker shares a process with the host. An engine or interpreter defect can still break isolation or availability. The bundled interpreters have older upstream versions. No independent penetration test or multi-tenant certification has been performed.

For hostile public workloads, isolate the execution service in dedicated disposable OS sandboxes with egress denied, external CPU and memory quotas, a job queue and separate authenticated principals. Keep model access outside that execution boundary. Do not expose this build directly as an unrestricted public compiler. Never mount a Docker socket or privileged host paths into the service.

## Data handling

The client saves up to 20 manual run records on the device in local storage, including prompt, source and standard input. These records are unencrypted. Avoid secrets and clear History on shared devices. The access token is session-only. AI requests send the language and prompt to the selected server and the administrator's Ollama instance. A direct /api/run caller sends source and input to the backend. The service has no database or payload logging. Check your own proxy and model logs separately.

Origins are a browser control. Use a strong private token, TLS, firewall rules and trusted client distribution. The default loopback service has no token, so other local processes can access it. The Compose example requires a token. Rotate it after exposure, restart the service, and configure client settings again. End any Android debug sessions after testing. Use a signed release build with debugging off for distribution.

## Verification and maintenance

Run npm test, npm audit, Android lint and the native smoke tests after runtime upgrades. Inspect dependencies beyond registry advisories, including packaged WebAssembly, WebView and Electron. The memory guard rejects unrecognized interpreter layouts. Update pinned workflow actions and verify toolchain checksums before releases.

Design references include the [WebAssembly security model](https://webassembly.org/docs/security/) and [Electron security checklist](https://www.electronjs.org/docs/latest/tutorial/security).
