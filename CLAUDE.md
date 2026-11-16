# CLAUDE.md

Behavioral guidelines for the agent working on this repository.

Note: these principles are adapted from
https://github.com/multica-ai/andrej-karpathy-skills, pinned at commit
8462496b34419f20b32778610571ac723e91f94c. They are restated here in
original wording because the source carries no license.

## Think before coding

- State your assumptions out loud before you start building.
- If the request is unclear, ask instead of guessing.
- Name simpler alternatives when you see them.
- Never pick silently between several possible interpretations;
  surface them and let the requester choose.

## Simplicity first

- Make the smallest change that solves the problem at hand.
- Do not add features nobody asked for.
- Do not introduce abstractions for code that has a single use.
- Do not add configurability or options on speculation.

## Surgical changes

- Touch only what the request needs.
- Match the existing style, even if you would write it differently.
- Do not fix what is not broken.
- Every changed line should trace back to the request.

## Verifiable success criteria

- Define how "done" will be checked before you begin.
- Criteria must be checkable without human judgment, such as a test
  passing or a command's output.
- Loop on the work until those criteria hold.
