# knip: false unused-export reports when `outDir` is not derivable

Repro for [webpro-nl/knip#1877](https://github.com/webpro-nl/knip/issues/1877) follow-up, on **knip 6.27.0**.

Knip resolves a workspace import to the built target and then source-maps `dist → src`.
That mapping is derived from the package's `tsconfig.json` (`outDir`). Where it cannot be
derived, resolution stops at `dist`: the import binds to `dist/index.js`, the source export
is left unreferenced, and knip reports it as unused.

## Run

Every case is a normal npm project, so it can be run on its own:

```sh
cd case-1-bundler-noemit
npm install
npm run build   # writes packages/shared/dist/
npm run knip
```

Or run all four at once, which installs and builds each of them:

```sh
node run.mjs
```

Plain npm, no yarn. Node 20+. The runner checks every case against its documented outcome
and exits non-zero if any of them disagrees.

## The fixture

All four cases are the same two-workspace monorepo:

- `packages/shared` exports `usedByApp` **and** `trulyUnused`, and declares a `source` condition:
  ```jsonc
  "exports": { ".": { "source": "./src/index.*", "default": "./dist/index.js" } }
  ```
- `packages/app` imports `usedByApp`.
- `packages/shared/dist/` is a gitignored build artifact, recreated by `run.mjs`.

Correct output is therefore **`trulyUnused` only**.

## Cases

| case | package config | sources | reported unused |
| --- | --- | --- | --- |
| `case-0-tsc-outdir` | `tsconfig.json` with `outDir` | TypeScript | ✅ `trulyUnused` |
| `case-1-bundler-noemit` | `tsconfig.json` with `noEmit`, no `outDir` | **TypeScript** | ❌ `usedByApp` + `trulyUnused` |
| `case-2-jsconfig` | `jsconfig.json` with `outDir` | JavaScript | ❌ `usedByApp` + `trulyUnused` |
| `case-3-no-config` | no compiler config | JavaScript | ❌ `usedByApp` + `trulyUnused` |

Case 0 and case 1 are both 100% TypeScript and differ only in whether `outDir` is declared,
so this is not about TypeScript vs JavaScript — it tracks `outDir`. Packages built with
tsup/vite/rollup/esbuild have no reason to declare it, since `tsc` is typecheck-only there.
Case 2 shows that `jsconfig.json` does not count, even though it declares `outDir`.

Deleting `dist/` also produces correct output in every case: resolution fails, and the
6.27.0 fallback picks the first conditional target that exists, which is the `source` one.
