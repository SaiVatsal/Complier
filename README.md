# Complierz

Complierz turns a short request into editable code. The web, Windows and Android apps run JavaScript, TypeScript, Python and Lua on the device. The Node service adds an optional Ollama connection and an HTTP execution API.

![Complierz desktop editor with a Fibonacci program and console output](reports/workspace.png)

## Try it

Open the portable Windows executable or install the debug APK from the release folder. For the web app, use Node.js 24 or 26 with npm and run these commands in the project root.

```sh
npm ci --ignore-scripts
npm run build
npm start
```

Open [the workbench](http://127.0.0.1:8787). The built-in Fibonacci example runs once on launch. Choose a language, select **Prime numbers**, change the limit to 20, and select **Generate code**. Review the editor and press **Run**. The console should show `2 3 5 7 11 13 17 19`. On a phone, use the Generator, Editor and Console tabs. Set standard input on the Input tab before running.

Use Ctrl+Enter in the prompt to generate or in the editor to run. History restores up to 20 distinct local runs including source, prompt and input. Save work you want to keep outside the app before clearing device data.

## Use a local AI model

Offline mode recognizes the six example families and numeric variations. For arbitrary prompts, install Ollama and use an available code-capable model. The following PowerShell example uses the model verified during development. Start Ollama if it is not already running. Pulling a model requires network access, disk space and acceptance of its terms.

```powershell
ollama list
# Only if this model is missing
ollama pull gemma4:e2b
$env:OLLAMA_MODEL = "gemma4:e2b"
npm start
```

Select **AI server** inside the prompt. Windows defaults to the local service. The web app defaults to its own origin. On Android set the HTTPS address of your deployed Complierz service in Settings. Enter the service token if required. The selected server receives the prompt and language. Inspect any generated program before running it. Model weights are separate.

## Build and verify

| Command from the root | Purpose |
|---|---|
| `npm test` | Run the engine, API and model adapter suite |
| `npm run test:ui` | Exercise the production web build using installed Google Chrome |
| `node test/ai-ui.mjs` | Exercise the browser and real Ollama model with OLLAMA_MODEL set |
| `npm run bench` | Reproduce the local HTTP benchmark |
| `npm run windows` | Build the portable EXE and per-user installer on Windows x64 |
| `node desktop/smoke.mjs` | Run the packaged Windows app with an isolated profile |
| `android\gradlew.bat -p android :app:lintDebug :app:assembleDebug :app:bundleRelease` | Build Android artifacts on Windows after the web build |

The source repository excludes generated builds, local caches and credentials. See [deployment](docs/DEPLOYMENT.md) for Android prerequisites, shell equivalents, signing, containers and service configuration.

## Reference

- [Architecture](docs/ARCHITECTURE.md) and [HTTP API](docs/API.md)
- [Language matrix](docs/LANGUAGES.md) and [limitations](docs/LIMITATIONS.md)
- [Security](docs/SECURITY.md) and [dependency licenses](docs/DEPENDENCIES.md)
- [Test report](reports/TESTS.md) and [performance](reports/PERFORMANCE.md)
