# Local API benchmark

2026-12-25T09:21:20.005Z · win32 · 10.0.26300 · x64 · v26.13.1 · 13th Gen Intel(R) Core(TM) i7-13620H

Each sample covers two sequential loopback HTTP requests. Offline generation produced a ten-term Fibonacci program, followed by a fresh execution worker. Every sample had to return the exact ten numbers. One warm-up per language was excluded. The table shows milliseconds for 20 sequential samples per language, rounded to one decimal place. Percentiles use nearest rank.

| Language | Minimum | Median | p95 | Maximum |
|---|---:|---:|---:|---:|
| JavaScript | 149.5 | 171.7 | 197.3 | 263.2 |
| Python | 478.5 | 538.7 | 705.5 | 871.0 |
| TypeScript | 317.2 | 484.5 | 654.6 | 716.8 |
| Lua | 114.9 | 125.3 | 239.9 | 243.2 |

Run `npm run bench` to regenerate. Results are specific to this workstation and its current load. The benchmark excludes AI inference, external network latency, rendering and sustained concurrent load. It does not establish a production latency target.
