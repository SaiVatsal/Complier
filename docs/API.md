# HTTP API

The default base URL is `http://127.0.0.1:8787`. API requests use JSON. Set `Authorization: Bearer <token>` when API_TOKEN is configured. Health and frontend assets remain public. Requests with an Origin header must come from a recognized app origin or the configured web origin.

| Route | Request | Success |
|---|---|---|
| GET /health | None | `{"status":"ok"}` indicates a live HTTP process |
| GET /api/status | None | `{"model":null,"languages":["javascript","python","typescript","lua"]}` or the configured model name |
| POST /api/generate | language, prompt, optional engine | code, engine and model for AI |
| POST /api/run | language, code, optional stdin | ok, stdout, stderr and elapsed ms |

Choose an exact lowercase language ID from the status response. The engine defaults to `offline`. Set it to `ai` to use Ollama. The status endpoint reports configuration and does not probe the model.

## Example request sequence

```sh
curl http://127.0.0.1:8787/api/generate \
  -H 'Content-Type: application/json' \
  -d '{"language":"python","prompt":"Get the factorial of 6","engine":"offline"}'
curl http://127.0.0.1:8787/api/run \
  -H 'Content-Type: application/json' \
  -d '{"language":"python","code":"print(int(input()) * 2)","stdin":"21\n"}'
```

An example run response is `{"ok":true,"stdout":"42\n","stderr":"","ms":230}`. Time varies. Review generated source before sending it to /api/run. The regular app runs source on the device, so it uses only the generation endpoint in AI mode.

## Constraints and errors

Use application/json on POST. Requests are capped at 96 KiB. Prompt, code and stdin are limited to 2,000, 16,384 and 8,192 UTF-16 code units respectively. No embedded null characters. Required strings must contain non-whitespace. Each peer gets 60 API calls per 60 seconds per process. The three active slots are shared by runs and generations.

Errors have the shape `{"error":"message"}`. Program failures, syntax errors and deadline expiry return HTTP 200 with ok false and a diagnostic in stderr.

| Status | Meaning |
|---|---|
| 400 | Bad JSON, unsupported language, invalid field or size |
| 401 | Missing or incorrect bearer token |
| 403 | Host or origin denied |
| 404 | Unknown route, method or asset |
| 413 / 415 | Body too large or wrong media type |
| 422 | Unrecognized or out-of-range offline request |
| 429 | Request quota exhausted |
| 500 | Internal service failure |
| 502 | Model timeout, invalid response or upstream failure |
| 503 | AI unconfigured or execution slots full |

CORS preflight allows GET, POST, OPTIONS, Content-Type and Authorization. Redirects are disabled for model calls.
