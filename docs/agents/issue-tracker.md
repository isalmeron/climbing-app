# Issue tracker: Notion

Issues and specs for this repo live as rows in the **Issues** database of the
**Climbing App Starting point** project in the climbing teamspace. Use the Notion
MCP tools for every operation — there is no `gh`-style CLI here.

## Target

- Project (the only permitted parent for everything this repo creates):
  **Climbing App Starting point** —
  https://app.notion.com/p/c58aca7adc68832080f601dbac4c6278
- Database: **Issues**, a child of that project:
  https://app.notion.com/p/a1bdd9e9d16d4ba0a100d10c75e184d8
  - Database id: `a1bdd9e9d16d4ba0a100d10c75e184d8`
  - Data source id: `a9d97991-9883-42db-9149-4b23a1638b96` (use it for queries)
- Statuses: `Not started` → `In progress` → `Done`
- **Epic**: a **relation** to the **Epics** database (data source
  `40eaca7a-dc68-80ec-9aef-000b8b4dd219`), not a text property. Every new issue
  gets an Epic. Known epics (canonical page URLs — pass these in the `Epic`
  property as a URL array when creating issues):
  - **Admin** — admin-performed work: coach invites, exercise curation, user
    management. https://app.notion.com/40eaca7adc6880309030fc5b4f827810
  - **Coach** — coach-facing product work.
    https://app.notion.com/40eaca7adc688031a3a8d4e61f508cf8
  - **Deployment** — infra and go-live.
    https://app.notion.com/40eaca7adc688071a3efd741752ac374
  - **Athlete** — work for the athlete role.
    https://app.notion.com/p/445aca7adc6880b2a5beca98f08c42a8
    History note: the former text epic `Exercises` was converted into the
    **Admin** relation epic (its issues were migrated). Don't recreate it.
    Creating an issue with `"Epic": "Admin"` (a plain string) fails validation —
    always use the URL array form.

## Conventions

- **Create an issue**: `notion_create_pages` with `command:
  "create_pages_in_database"` and `parent: { "database_id":
  "a1bdd9e9d16d4ba0a100d10c75e184d8" }`. Do not use
  `create_pages_in_data_source` and do not pass a page as parent: both put the
  new page in the user's private space, not in the project. Page title = issue
  title, page body = the spec/description in markdown.
- **Verify after every create**: query the data source for the new title. If the
  row is not there, the page is in the wrong place. Tell the user which pages to
  archive before you create anything else.
- **Epics**: the Epics database is also a child of the project. Create an epic
  with the Epics database id as `parent.database_id` (get it with
  `notion_fetch` on data source `40eaca7a-dc68-80ec-9aef-000b8b4dd219`), never
  with the data source as parent.
- **Read an issue**: `notion_fetch` with the page URL or id.
- **List / query**: `notion_query_data_sources` (read-only SQLite SQL), e.g.
  open issues `WHERE status != 'Done'`, or issues matching a tag.
- **Comment**: `notion_create_comment` on the issue page.
- **Apply / change status**: `notion_update_page` (properties).
- **Close**: append a closing comment, then set status to `Done`. Do not trash
  issues — `Done` is the terminal state.
- **Blocking**: a `Blocked by: <issue url>` line at the top of the body. An
  issue is startable when every listed blocker is `Done`. The database has no
  native dependency property.

## When a skill says "publish to the issue tracker"

Create a row in the **Issues** database.

## When a skill says "fetch the relevant ticket"

`notion_fetch` the page the user names or links.
