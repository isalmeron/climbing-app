# A plan is made of blocks that repeat, and removing a block keeps its logs

A Training Plan is an ordered sequence of **Blocks**. A Block is a group of
sessions that repeats for a set number of consecutive weeks (default 4). The
coach defines the sessions once per block; the athlete sees one week per
repetition. There is no per-week variation inside a block: a different week is a
different block.

Removing a block or a session archives it. Its logs stay. The athlete's record
of what was done is never deleted by an edit to the plan.

## Why

Coaches think in repeating weeks, not in a list of individual weeks. A plan of
twelve identical weeks used to need twelve weeks of clicks and twelve identical
edits when one exercise changed. With blocks the coach writes the week once and
sets how long it lasts. Two blocks — a hard block followed by a shorter one —
give the common load-and-recover pattern without a per-week editor.

A log is a fact about the athlete, not about the plan. If the coach later
decides a block does not belong in the plan, the athlete still did those
sessions, and the coach still needs to see that in adherence and history.
Deleting the log would erase that fact. So the block is archived: it stops
being loggable, and its logs remain.

## Consequences

- A completion is per session, per week, per athlete. A log records the block
  and the week number inside that block.
- The week number is relative to the block, so reordering blocks does not move
  an athlete's logs.
- Shortening a block from 4 to 2 weeks when weeks 3 and 4 have logs keeps those
  logs. The editor warns before saving.
- Archived blocks do not appear on the athlete's current plan view. They appear
  with their logs in the coach's adherence view and in the athlete's history.
- An archived block cannot be restored. To bring the content back, the coach
  adds a new block.

## Considered Options

- **Copy the week N times** (independent week rows): rejected — editing one
  week does not update its copies, and the coach pays for every repetition.
- **One template week for the whole plan with a duration**: rejected — it
  cannot express a plan that changes part-way through.
- **Hard-deleting a block and its logs**: rejected — it deletes the record of
  what the athlete did.
- **An intensity label on blocks (hard / soft)**: deferred — the coach can
  name a block "Suave" in its title. Add the field only if the name is not
  enough.
