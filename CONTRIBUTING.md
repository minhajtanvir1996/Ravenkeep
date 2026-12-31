# Contributing

The best contribution is a weakness that Ravenkeep missed, or a false alarm that it raised, with the smallest example that shows it. Please use code that you may share, and never a real secret or a hole in someone else's live system.

- **Improve an agent:** edit its brief in `skills/ravenkeep/references/roles/`, then run `node tools/build.mjs`. Never edit the files in `agents/` or `platforms/`, because they are built.
- **Improve the engine:** `skills/ravenkeep/scripts/`. It has no dependencies and should stay that way.
- **Before you send it:** `npm test`. Add a test for what you changed.
- Write briefs in plain words, as questions a careful person would ask. Say what *not* to report as well.
- Say what you tested and with which tool and model. "Not tested" is a fine answer.
