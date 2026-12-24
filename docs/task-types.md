# The task types

| Type | Default model | Effort named | What it covers | Example keywords |
| --- | --- | --- | --- | --- |
| lookup | haiku | low | Find a file, doc, link or status that already exists | a prompt that starts with what's open, where is, find the link, what is the status of |
| recap | sonnet | medium | Sum up a meeting, call transcript, thread or week | recap, summarize, transcript, what did the customer say |
| draft | sonnet | medium | Write a post, message, email, update, release note or one-pager | draft, slack post, message to, email, release notes, status update |
| research | sonnet | medium | Gather facts on competitors, the market, customer calls, usage data or the code | research, competitors, market scan, code read, usage data, metrics |
| review | opus | medium | Judge written work: stress-test a PRD, spec, deck or changelog, check quotes or facts | review, stress test, check the PRD, fact-check |
| decision | opus | medium | Make or shape a call: strategy, priorities, roadmap, A or B, trade-offs | strategy, prioritize, prioritize the roadmap, A or B, should we |
| build | inherit | none | Make or change something that runs: a prototype, code, a fix, a script | prototype, build, fix, code, script |

`inherit` leaves the launch as it is, so the subagent runs on its agent's own model or yours.

Research stays on Sonnet, which fits one scoped question. For a study across many sources, set `research_model` to `opus` ([options](options.md)).

Review and decision named high effort until 0.1.2. Two small tests on Opus 5.6 found no loss at medium, in less time. On one-page documents (three reviews with planted defects and two decisions, two runs each), both levels found everything. On a long PRD and sets of 6 to 7 files (three reviews and two decisions, four runs each), medium found 174 of 180 planted defects and high found 167. Both found every decision fact and made the right call every time.

When a prompt has words from more than one type, these win in turn:

1. **The opening verb:** "research the roadmap of a competitor" is research, "summarize the customer call" is a recap, "refactor the metrics module" is a build. One exception: "build or buy" is a decision.
2. **Review words anywhere:** "find the doc and review it for gaps" is a review.
3. **A lookup question in a short, one-clause prompt** (10 words at most) that names something kept somewhere: "where is the strategy deck" is a lookup, "where is the gap in our strategy" is not. In a "where is" or "find" question, at most two words, with no apostrophe, may stand between "the" (or "a", "my", "our") and the kept thing: "where is the Q3 strategy deck" is a lookup, "where is the Q3 product strategy deck" is not, and goes on to rule 4. A short lookup that also judges is a review: "where is the deck wrong".
4. **Then this order:** decision, research, recap, draft, build. So "should we cut the beta, given the usage data?" is a decision.
