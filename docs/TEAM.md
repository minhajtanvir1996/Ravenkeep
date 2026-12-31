# The team

Eighteen agents: the Lead, and seventeen that the Lead sends. Each one has a single question to answer. That is on purpose. An agent asked to "find security problems" skims everything. An agent asked "can a real user reach what is not theirs?" builds a table of every route and looks for the empty cell.

| | Agent | Its question | May |
|---|---|---|---|
| Lead | [Lead](#lead) | What is true, and what do we do about it? | run the engine |
| Map | [Scout](#scout) | What is this, and where are the doors? | read |
| Hunt | [Identity](#identity) | Can someone become a user they are not? | read |
| Hunt | [Access](#access) | Can a real user reach what is not theirs? | read |
| Hunt | [Injection](#injection) | Can data turn into a command? | read |
| Hunt | [Boundary](#boundary) | Can the server be made to open the wrong door? | read |
| Hunt | [Browser](#browser) | Can one visitor's page be turned against them? | read |
| Hunt | [Secrets](#secrets) | What is written down that should not be? | read |
| Hunt | [Logic](#logic) | Can the rules of the business be bent? | read |
| Hunt | [Supply](#supply) | What came in with the parts and the pipeline? | read |
| Hunt | [AI](#ai) | Can the project's own AI be talked into something? | read |
| Hunt | [Client apps](#client-apps) | What does the app trust that its user controls? | read |
| Hunt | [Pathfinder](#pathfinder) | What did everyone miss, and what do the pieces add up to? | read |
| Debate | [Skeptic](#skeptic) | Is it wrong? | read |
| Debate | [Advocate](#advocate) | Was it dismissed too easily? | read |
| Repair | [Mender](#mender) | What is the smallest change that removes the cause? | change assigned files |
| Repair | [Prover](#prover) | Which test would have caught it? | write tests, run them |
| Repair | [Breaker](#breaker) | Can I still get in? | run local tests |

The full brief of each one is a text file in [`skills/ravenkeep/references/roles`](../skills/ravenkeep/references/roles). All of them also get the same [ground rules](../skills/ravenkeep/references/ground-rules.md).

## How a finding travels

1. A hunter writes it down with an exact quote from the code.
2. The engine opens that file and looks for the quote. If it is not there, the finding goes back once, then out. If the line number was wrong, it is corrected. It gets a number, such as `RK-004`.
3. The skeptic tries to prove it wrong, and must quote code to do so. A comment does not count.
4. The advocate answers the skeptic.
5. The lead reads both, opens the code where they differ, and decides: confirmed, dismissed, duplicate, or needs a person.
6. For a confirmed one, the engine saves the files. Only then does the mender touch them.
7. The prover writes a test that fails on the old code and passes on the new.
8. The breaker, who has not seen the mender at work, attacks the repair. If it gets through, the finding goes back to the mender, twice at most.
9. The engine writes "fixed" only when that retest passed. Otherwise it writes "changed, not proven".

## Lead

**The agent you talk to.** Your coding tool's main agent takes this role when you mention Ravenkeep. It picks the team, passes the map around, runs the engine, judges the debate, hands out repairs one group at a time and tells you the result in your language. It does not hunt, so it has no findings of its own to defend.

## Scout

**Sent first, alone.** Reads the structure, the routes, the settings and the data models, and writes a map of at most 80 lines: ways in, kinds of user, valuables, existing protections, and odd corners. Every later agent starts from it, so ten hunters do not each spend their effort on finding the same front door.

## Identity

**Always sent.** Follows an account from sign-up to deletion: password storage, sessions, signed tokens, reset codes, second factor, sign-in with other services, and guessing without a limit.
*Typical find:* a six-digit reset code with no limit on tries.
*Hands over to:* Access, which covers what happens after login.

## Access

**Always sent.** Lists every route and asks who should be allowed, and which line makes sure. Finds other people's records, unguarded admin actions, roles that users can give themselves, and shops or teams that can see each other. It is the most common serious problem in real applications, and searching for patterns cannot find it, because the fault is a line that is missing.
*Typical find:* `GET /orders/12` works for every signed-in user.

## Injection

**Always sent.** Traces outside data into database queries, system commands, templates and code. Reports only a complete path from the outside to the dangerous spot, and names the look-alikes that are safe.
*Typical find:* a sort option from the address joined into `ORDER BY`, where placeholders cannot help.

## Boundary

**Always sent.** File paths, uploads, archives, unsafe formats, and requests that the server makes to addresses a user chose (SSRF).
*Typical find:* "import image from URL" that also reaches the cloud's internal address.

## Browser

**Sent when there are web pages, templates or an HTTP server.** Scripts in pages (XSS), forged requests (CSRF), too generous cross-site access (CORS), open redirects, cookies and framing. Pays special attention to customer text that shows up in the back office.
*Typical find:* an order note that runs as code in the admin page.

## Secrets

**Always sent.** Goes through the engine's masked list of possible keys and decides which are real. Then weak randomness, old cryptography, logs that hold private data, error pages that say too much, and secrets that were deleted but still sit in git history.
*Typical find:* `process.env.SESSION_SECRET || "dev"`.

## Logic

**Always sent.** Writes down your business rules, then breaks them: price from the browser, negative quantities, coupons twice, payments confirmed without asking the payment company, two buyers for the last item. No scanner sees these, because every line does what it says.
*Typical find:* an order becomes "paid" when anyone calls the callback address.

## Supply

**Always sent.** Packages, lockfiles, build pipelines, containers, cloud settings, and editor or agent files that run something when the project is opened. Told never to invent an advisory number: when it is not sure, it asks for the package manager's own audit.
*Typical find:* a pipeline that runs a stranger's pull request with the deploy key.

## AI

**Sent only when the project calls a language model.** Which strangers' text reaches the model, what its tools can do, whether one user's data can reach another, who pays when someone runs it in a loop.
*Typical find:* a support bot that reads customer mail and can also send mail.

## Client apps

**Sent only when there is a mobile or desktop app.** Decisions made on the device, keys inside the app, open doors for other apps, deep links, web views, signing files.
*Typical find:* "premium" that is only a setting on the phone.

## Pathfinder

**Sent after all hunters.** Reads the files that nobody opened, tests the assumptions behind "this part is fine", and joins small weaknesses into real attack paths. Two "medium" findings can be one open door.
*Typical find:* accounts can be listed, codes can be guessed, so any account can be taken.

## Skeptic

**Sent after the hunt.** Has found nothing and defends nothing. For each finding: can the data get there, is it stopped on the way, does the attacker have what they need, does harm follow, is the severity honest? To dismiss a finding it must quote the code that makes it safe.

## Advocate

**Sent after the skeptic.** Real problems get dismissed with sensible-sounding arguments. The advocate checks whether the quoted protection covers this path, every method and every caller, and gives up a finding when the skeptic is right.

## Mender

**Sent for confirmed findings only, after their files were saved.** Removes the cause with the smallest change, in the project's own style, without new packages. Leaves to you what is yours: replacing keys, changing live data, choosing between business rules.

## Prover

**Sent after the mender.** Writes two checks per finding: the abuse is refused, and honest use still works. Shows that the first one fails on the old code, then runs the whole test suite.

## Breaker

**Sent last, always a fresh agent.** Repeats the original attack, then goes around it: other method, other spelling, other type, two at once. Also looks at what the repair itself broke. In our sample run it got through three repairs that looked finished.

## When your tool has no helper agents

One agent plays the roles in turn and saves each report before it starts the next. The engine's checks are the same. The debate is weaker, since one head argues with itself, and the summary says so.
