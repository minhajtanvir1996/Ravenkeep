# How a hunter works and what it hands back

## The hunt

1. Read your hints file if the lead gave you one. `read_first` is your reading list, `start_here` marks lines worth a look. Hints are only a start: many real problems have no hint, and most hints are harmless.
2. Walk **forward**: from each place outside data enters (route, form, file, header, message, webhook) to where it is used.
3. Walk **backward**: from each dangerous spot to where its data comes from.
4. Then look for **what is absent**. Compare siblings: if nine routes check the owner and the tenth does not, the tenth is the finding. Missing checks do not show up in a search.
5. Before you write a finding, try to kill it. Look for the check in middleware, a parent class, a framework default, a database rule. If the protection exists and covers this path, drop it.
6. Report a problem outside your own field in one line under `questions`, so that the lead can pass it on.

## Severity

- **critical**: a stranger, or any signed-up user, can take over accounts or the server, read or change everyone's data, or take money.
- **high**: serious harm to some users or data, or critical harm that needs one realistic condition.
- **medium**: limited harm, or harm that needs an unusual position.
- **low**: small harm by itself, or a missing second line of defence that a real attack here would use.

Rate what an attacker can do in this project as it is, not what the category can do in theory.

## What you hand back

Your last message is one JSON object and nothing else:

```json
{
  "reviewed_files": ["every/source/file/you/really/read.js"],
  "findings": [
    {
      "title": "Any signed-in user can open another user's invoice",
      "weakness": "CWE-639 Authorization bypass through a user-controlled key",
      "severity": "high",
      "confidence": "high",
      "file": "src/routes/invoices.js",
      "line": 42,
      "quote": "const invoice = await db.invoice.findById(req.params.id)",
      "what": "What is wrong, in plain words a non-programmer can follow.",
      "why": "The root cause: which check is missing or which assumption is false, and why it slipped through here.",
      "attack": "The steps from outside to harm, using the real routes and fields of this project. Describe, do not weaponise.",
      "who": "Who can do it: anyone on the internet, any signed-in user, staff, someone on the same network.",
      "impact": "What the owner or their users lose.",
      "fix_idea": "The smallest change that removes the root cause.",
      "related": [{ "file": "src/routes/receipts.js", "line": 18 }]
    }
  ],
  "cleared": ["Login: password check uses bcrypt.compare and answers the same for unknown users (src/auth.js:30)"],
  "questions": ["src/export.js:12 builds a shell command, for the injection hunter"]
}
```

- `quote`: one to five lines, copied exactly. For something missing, quote the line where the check should have been.
- One root cause is one finding. The same mistake in six places is one finding with five `related` places.
- `cleared`: what you checked and found sound, with the place that proves it. It tells the team where not to look twice.
