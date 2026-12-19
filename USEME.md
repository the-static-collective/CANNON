# USEME — discover a neighborhood

From this checkout, with Node.js and Git already installed, run:

```sh
node scripts/teachme.cjs ~/static CANNON
```

The argument is the directory containing your local repository checkouts, named as on GitHub. You may start from any participating repository, or supply several names. The command reads committed TEACHME.json at each local HEAD, follows declared neighbors (maximum 32 repositories), and emits a JSON atlas to stdout. It does not fetch, install, execute neighbor code, change canon, or write project files.

## TEACHME v1 standard

Each repository owns a root TEACHME.json with schema `static.teachme/v1`, repository (full owner/name), purpose, useme (relative documentation path), capabilities and neighbors. Each capability declares id, summary, inputs, outputs, effects, source (relative path), and state (candidate or implemented). Each neighbor declares repository and relation. Relative paths refer to blobs at the same commit. Unknown fields and invalid paths are refused. This pilot only traverses the-static-collective names; an external owner namespace needs a future explicit extension.

A TEACHME descriptor describes what the repository claims at that revision. It is not an execution permit, proof of readiness, canon selection, or signature. Readiness is not tested by discovery. The atlas records commit and SHA-256 of the descriptor, and reports missing references, missing checkouts, missing descriptors and unresolved reads. Local origin config is checked for consistency, not proof of ownership.

README introduces. USEME explains how. TEACHME advertises the machine-readable interface. None is an independent behavioral witness. Consumers derive contextual help from that source instead of manually maintaining a global list. New instruments can publish the same small file; no continuous scan, network crawler or scheduled workflow is required.

## First neighbors

- Static Workbench: Human Terminal, Living Lexicon, and executable README examples.
- Static OS: portable Human Terminal and local habitat.
- metaCARP: prospective composition consumer; absence of its descriptor is an unresolved observation.

The pilot descriptors live on feature branches until incorporated into the relevant histories. A checkout must select the relevant revision to expose its descriptor. This is separate from CANON FIELD's signed selection.

## Verification

`node --test tests/teachme.test.cjs` uses temporary local Git repositories, with no network. Pure traversal checks were exercised during implementation; the full local-Git test needs execution in a Node environment.

## Source-first discovery law

Inspect the committed source tree even when TEACHME.json or README.md is absent. The atlas now reports source-file, test/fixture, and manifest candidates with exact blob IDs; documentation is not executable evidence. A capability declaration remains a claim, including `state: implemented`. `capabilityEvidence` separately records source presence and explicitly reports `behaviorVerified: false` until a real test or reproducible receipt establishes behavior. Source-file classification is heuristic; it is not proof of a callable interface. The inventory is bounded (100 entries per category, 2 MiB tree-read limit); failures and truncation remain visible. Only local HEAD is examined by this CLI; retained nondefault refs require explicit archaeological inspection. Prefer actual functions, entry points, tests and exact-commit receipts to project summaries. Never let an outdated README hide a working instrument or promote a nonexistent one.
