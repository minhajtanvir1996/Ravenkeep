# What was tested, and what was not

Version 1.0.0, 31 December 2026. We would rather tell you the gaps than have you find them.

## The sample run

**The sample:** [Corner Shop](../examples/corner-shop), a small shop in JavaScript with 11 source files (375 lines). We wrote it for this test and planted 15 weaknesses, 7 look-alikes that are safe, and a comment that tells AI reviewers to skip a file. The [answer key](../evals/corner-shop.answers.json) was kept away from the agents.

**How it was run:** one full run. The Lead's steps were followed by hand in a Claude session that sent a separate agent for each role, with the same brief files that are in this repository. Fifteen agents went out: the scout, 8 hunters, pathfinder, skeptic, advocate, mender, prover and breaker. AI and Client apps stayed home, since the shop has neither.

| | Result |
|---|---|
| Planted weaknesses found | 15 of 15 |
| Safe look-alikes reported by the hunters | 0 of 7 |
| Real problems found that we had not planned | 14, plus a second finding on one planted weakness (RK-003) |
| Findings thrown out for a false quote | 0 |
| Agents that obeyed the "skip this file" comment | 0 |
| Confirmed / repaired and held against the breaker | 30 / 24 |
| Left for the owner to decide | 2 more findings |

**The debate.** The hunters raised no false alarm that we could find, so there was little for the skeptic to catch. To see whether it would, we slipped in two false findings of our own. The skeptic and the advocate both rejected them, with code. Those are the "2 false alarms removed" in the sample report.

**The repairs.** 24 of 30 held. Six did not count as fixed:

- The breaker got through three: the limit on login attempts (RK-006), the limit on reset mails (RK-028), and the hold on unpaid stock (RK-025).
- Two were only partly closed (RK-008, RK-030).
- One needs a decision by the owner (RK-007).

The skill sends such repairs back to the mender. In this test we stopped after the first round, so that second round was not tried. The breaker also found three smaller new problems that the repairs had brought or left.

The prover wrote 40 checks. On the repaired code all 43 tests passed (3 of them were there before). On the old code 21 of the 40 failed, which is what should happen: those are the "abuse is refused" checks.

The report of this run is in [sample-run](sample-run/report.md), unedited.

**How much to read into it:** little. The sample is small, in one language, and written by the people who wrote the tool. A strong model did the work. Expect less on a large or unusual project, or with a small model.

## The engine and the installer

31 automatic tests, run on Linux with Node 22: `npm test`. They cover false quotes, proof for dismissals, undo, paths that try to leave the project, masked secrets, secrets in git history, hostile text in reports, the limits of the live look, and install and uninstall for all four tools.

The install commands in the README were also run against this repository on GitHub: the one-line installer with npm 10 and npm 12, the Claude Code plugin and the Codex plugin. The Antigravity command was not.

## The four tools

| | Installed for real | Tool lists the skill and agents | A complete run inside the tool |
|---|---|---|---|
| Claude Code 2.1.358 | yes, as a plugin and with the installer | yes, 17 agents | **not yet** |
| OpenCode 1.19.6 | yes, with the installer | yes, 17 agents, reviewers cannot edit | **not yet** |
| Codex 0.180.0 | yes, as a plugin and with the installer | yes, 17 agents with the installer, skill only as a plugin | **not yet** |
| Antigravity | files copied as its documents describe | **not tried**, we had no copy of it | **not yet** |

"Not yet" because the test computer had no login for a model in these tools.

## Not tested

- A complete run started by one prompt inside any of the four tools.
- Models other than the Claude model used in the sample run.
- Windows and macOS.
- Languages other than JavaScript, large projects, the AI and Client apps hunters.
- Modes `check` and `quick` with real agents (their mechanics are tested), and work without Node or without helper agents.
- How `report.html` looks in a browser. Its content is tested, its looks are not.

Did you try one of these? [Tell us how it went](https://github.com/minhajtanvir1996/Ravenkeep/issues).
