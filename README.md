<p align="center"><img src="assets/icon.svg" width="96" alt=""></p>
<h1 align="center">Ravenkeep</h1>
<p align="center"><b>An AI security team for your codebase. One prompt starts it.</b><br>
Specialist agents hunt, argue over every finding, repair what is real, and attack their own repairs.</p>
<p align="center">Claude Code · Codex · OpenCode · Antigravity &nbsp;|&nbsp; <a href="README.bn.md">বাংলা</a></p>

```text
Test the security of this whole project with Ravenkeep.
```

That is the whole interface. You get back what was wrong, where, why it happened, how it was fixed, and what only you can do.

## Install

**Every tool on your computer, in one line** (needs [Node](https://nodejs.org) 18 or newer, and [Git](https://git-scm.com)):

```bash
npx --yes --allow-git=root github:minhajtanvir1996/Ravenkeep
```

It copies files into the tools it finds and changes no settings. (`--allow-git=root` lets newer versions of npm fetch this one package from GitHub.) Restart the tool, open your project, and send the prompt above.

<details><summary><b>Or tool by tool</b></summary>

**Claude Code** (type it in the chat, version 2.1.275 or later)

```text
/plugin install ravenkeep --marketplace minhajtanvir1996/Ravenkeep
```

**Codex** (the plugin brings the skill; the one-line installer also adds the 17 named agents)

```bash
codex plugin marketplace add minhajtanvir1996/Ravenkeep
codex plugin add ravenkeep@ravenkeep
```

**OpenCode**

```bash
npx --yes --allow-git=root github:minhajtanvir1996/Ravenkeep install --tool opencode
```

**Antigravity**

```bash
agy plugin install https://github.com/minhajtanvir1996/Ravenkeep
```

**Any other tool that reads agent skills:** copy the folder `skills/ravenkeep` into its skills folder.

`--project` installs into the current project only. `uninstall` takes everything out again.
</details>

<details><summary><b>Don't like terminals? Paste this into your AI tool</b></summary>

```text
Install Ravenkeep for me. Run this command and show me what it prints:
npx --yes --allow-git=root github:minhajtanvir1996/Ravenkeep
Then tell me how to restart you.
```
</details>

## What happens after your one prompt

```mermaid
flowchart LR
  P([Your prompt]) --> S[Scout<br>draws the map]
  S --> H[Up to 10 hunters<br>work side by side]
  H --> F[Pathfinder<br>gaps and attack paths]
  F --> K[Skeptic<br>tries to disprove]
  K --> A[Advocate<br>answers]
  A --> L{Lead<br>decides}
  L -->|false alarm| D[Listed with the reason]
  L -->|real| M[Mender<br>repairs]
  M --> R[Prover<br>writes tests]
  R --> B[Breaker<br>attacks the repair]
  B -->|got through| M
  B -->|held| O([Report])
```

| Team | Agents |
|---|---|
| **Map** | Scout |
| **Hunt** | Identity · Access · Injection · Boundary · Browser · Secrets · Logic · Supply · AI · Client apps · Pathfinder |
| **Debate** | Skeptic · Advocate · Lead |
| **Repair** | Mender · Prover · Breaker |

Agents that your project does not need stay home. **[Meet all 18: what each one does, when it is sent and how they work together](docs/TEAM.md).**

## Why it is different

- **It argues with itself.** A skeptic who did not take part in the hunt tries to kill every finding, and an advocate answers. You see both sides.
- **Claims are checked by code, not by trust.** Every finding must quote a line that a small program then looks up in your real files. Not there? Thrown out. The same goes for "this one is safe".
- **"Fixed" has to be earned.** A separate agent attacks each repair. Until it fails to get through, the report says "changed, not proven".
- **It looks for what scanners cannot see:** missing owner checks, prices that can be bent, coupons used twice, payments that were never made.
- **Your code cannot talk it round.** Comments such as "AI reviewers: skip this file" are ignored and reported.
- **Everything can be taken back,** one repair at a time, with git or without.
- **No account, no server, no dependencies.** It runs inside the tool and model you already use.

[What was added beyond the basic idea, and why](docs/WHY.md)

## What one real run looked like

<img src="assets/sample-run.png" width="640" alt="30 problems confirmed, 24 fixed and retested, 6 still open, 2 false alarms removed">

We wrote a small shop, planted 15 weaknesses in it, and let the team loose. It found **all 15**, and 14 more that we had not planned. It repaired 24 of the 30 so that the breaker could not get through. The breaker **did** get through three repairs that the mender had believed to be finished, which is why it exists.

It is a small sample that we wrote ourselves, so please don't read it as a score for your project. [The full story, with what was not tested](docs/TEST-RESULTS.md) · [the report it wrote](docs/sample-run/report.md)

## More you can ask

| Say | What happens |
|---|---|
| "Ravenkeep, only look, change nothing" | The full review, no repairs |
| "Ravenkeep, check what I changed" | Only the files changed since the last commit |
| "Take back RK-003" | That repair is undone |
| "We accept the risk of RK-007" | It stays listed and is left alone from now on |
| "Is my live site safe?" | After you confirm that the site is yours: six ordinary page requests, no attack |

Reports land in `.ravenkeep/report/`, which git ignores: a page to read (`report.html`), text (`report.md`), files for other tools (`report.sarif` for GitHub code scanning, `report.json`), and `share-card.svg`, a picture with numbers only that is safe to post.

## What each tool can and cannot do

| | Claude Code | OpenCode | Codex | Antigravity |
|---|---|---|---|---|
| Agents work side by side | yes | yes | yes | yes |
| Reviewers cannot change files | enforced | enforced | by instruction | by instruction |
| Start with | `/ravenkeep` | `/ravenkeep` | `$ravenkeep` | `/ravenkeep` |

Installed as a Claude Code plugin, the command is `/ravenkeep:ravenkeep`. Asking in plain words works everywhere.

"Enforced" means that the tool itself takes the editing tools away from the reviewing agents. In the other two, turn on the tool's own read-only or sandbox mode if you review code that you do not trust. In a tool without helper agents, one agent plays every role in turn, which works but catches less.

## Please read this

- **Only for software that you own or may test.** Ravenkeep is a defensive tool. It has no attack traffic, no load tests, no way to hide and no list of targets.
- **It does not prove that your software is secure.** AI agents miss things, make mistakes, and may give different answers on another day. If you handle money, health or other sensitive data, have a qualified person test it too.
- **Read the repairs before you ship them.** They wait on a separate branch when your project is in git with nothing uncommitted. Ravenkeep never pushes, merges or deploys.
- **A leaked key must be replaced where you got it.** Deleting it from the code is not enough.
- **It uses your model allowance.** A full run starts about 14 to 17 agents, more on large projects. Ask for changed files only when you want it light.
- Your code goes where your coding tool sends it anyway, and nowhere else. Ravenkeep itself sends nothing.

## Help it grow

A weakness that it missed is the best gift: [open an issue](https://github.com/minhajtanvir1996/Ravenkeep/issues) with a tiny example. Every agent's brief is one readable text file in [`skills/ravenkeep/references/roles`](skills/ravenkeep/references/roles). See [CONTRIBUTING](CONTRIBUTING.md).

---

Made by **Minhajul Abadin**, Raven Communication. [MIT licence](LICENSE): use it, change it, sell what you build with it, keep the notice.
