# Clockify: how it works (researched 2026-12-01)

This is the spec reference for our internal, single-company, Clockify-style app. It describes what
Clockify does, so we can decide what to copy. It does not describe what we will build.

Sources are limited to Clockify's help center, pricing page and API docs. Every claim carries a
source tag like [S6], and the full list is at the bottom. Where two official pages disagree, both
are quoted and the conflict is marked **(conflict)**. Where the help center says nothing, the text
says "not documented" instead of guessing.

Words used below:

- **Entry** means a time entry.
- **Admin** includes the workspace **Owner** unless the text says otherwise.
- **Team member** and **regular user** mean the same role. Clockify uses both names.

---

## 1. Data model and hierarchy

```
Organization (CAKE.com account)
 └─ Workspace                     settings, currency, roles, plan
     ├─ Users (full / limited)    role, groups, rates, capacity, week start, custom user fields
     ├─ User groups               used for project access, managers' teams, report filters
     ├─ Clients                   name, address, note, currency
     │   └─ Projects              color, public/private, billable default, rates, estimate, note, members
     │       └─ Tasks             assignees, estimate, rate, billable default, done/active
     ├─ Tags                      workspace-wide, any project
     ├─ Time entries              user, start, end, description, project, task, tags, billable, custom fields, type
     ├─ Expenses                  date, project/task, category, amount or units, receipt
     └─ Approval requests, time-off policies/requests, assignments, invoices, kiosks
```

- **Workspace.** This is the container for everything: people, projects, time logs and settings.
  One CAKE.com account can create or join several workspaces, and each workspace keeps its own data [S91].
  Only owners and admins can see workspace settings [S91]. (Our app has no workspaces, because it
  serves one company.)
- **Client.** A client groups projects. A client can have many projects, but a project belongs to
  at most one client, and a project may have no client at all [S36].
  - You **cannot put a client directly on an entry**. The entry gets its client through its project [S35].
  - Client fields: name, address, note, currency [S36].
  - Admins create clients by default. The setting "Who can create projects and clients" can widen
    this to "Admins and project managers" or "Anyone" [S35].
- **Project.** Projects are the main way to organize time [S35].
  - Fields: name, client, color, visibility (public/private), billable-by-default, billable rate,
    estimate/budget, note, members, tasks, custom-field defaults [S36][S37][S45].
  - Projects can be archived, restored and deleted. Deleting requires archiving first [S36].
- **Task.** A task is a sub-level inside one project, used for the *type of activity*. The
  description field holds the specific work item [S38].
  - Task fields: assignee (Anyone, or specific users/groups), estimate, rate, billable default [S38][S48].
  - If a task is assigned to specific users or groups, only they can track time on it [S38].
  - Tasks can be marked done. A done task is hidden from the picker, but its time stays in reports [S38].
  - Only admins and project managers can delete tasks. Entries on a deleted task keep their project
    but lose the task [S38].
- **Tag.** Tags are workspace-wide and work across all projects. An entry can have several tags [S35].
  - Everyone can create tags by default. This can be limited to admins. Only admins can edit or
    delete tags [S35].
  - Deleting a tag removes it from every entry. A tag must be archived before it can be deleted [S35].
- **Labels.** Admins can rename the Client / Project / Task labels [S35][S5].
- **Public vs private projects** [S37]:
  - **Public** (the default) means every workspace user can see the project, track time on it, and
    see all its entries in reports.
  - **Private** means only project members can select the project. Admins and project managers can
    always see it [S34].
  - The Free plan allows only public projects [S36][S85].
  - Only admins and project managers can change a project's visibility after it is created [S37].
- **How a user gets onto a project** [S37][S68]:
  - An admin, or a project manager of that project, opens the project's **Access** tab and clicks
    "+ Add members". They pick users or **groups**.
  - Access is immediate. There is no invite to accept. Only people already in the workspace can be added.
  - Adding a group gives access to everyone in the group. Removing a user from the group (or
    deleting the group) removes that access, unless the user also has individual access or belongs
    to another group with access [S68].
- **Multiple projects per user.** Yes. A user can be a member of any number of projects [S37].
  Project managers manage specific projects, and one project can have several managers [S37].
- **User groups.** Available on Basic and above. Admins and team managers can create them, but
  regular users cannot [S68]. Groups are used for:
  - project access,
  - defining a team manager's team [S2],
  - bulk reminders [S69],
  - report filters and grouping [S68].
- **Limited members.** These are kiosk-only users with a name but no email. They cannot log in to
  the web app [S33].

## 2. Roles and permissions

### Roles [S1][S2][S3][S4]

| Role | Plan | Scope |
|---|---|---|
| **Owner** | All | The person who created the workspace. There is exactly one. Only the owner can transfer ownership, delete the workspace, manage payment details, set up SSO, and remove another admin's role. |
| **Admin** | All | Everything else. There can be many admins. An admin can promote others to admin but cannot demote an admin. |
| **Project manager** | Any paid plan (per project on Basic; globally from the Team page on Standard+) | Manages only the projects they are assigned to. Whoever creates a project automatically becomes its manager [S36]. |
| **Team manager** | Standard+ | Manages a set of users and/or groups that the admin assigns on the Team page. |
| **Team member** (regular user) | All | The default role for anyone invited. |

- One user can hold both manager roles. In that case **the admin role overrides** any manager role,
  and a user with both PM and TM roles gets the permissions of both [S6].
- There is a catch for approvals: the "who can approve" setting lets *either* team managers *or*
  project managers approve, not both [S9]. This is single-level approval. Multi-level approval
  (section 4) allows two roles per level.
- **(conflict)** [S84] lists "Manager role" as a Standard feature. [S2] says the project manager
  role is on any paid plan.

### Permission matrix

The letters in the table mean:

- **Y** = yes, always.
- **cfg** = yes, but only if an admin turned it on in Workspace settings > Permissions.
- **N** = no.

| Action | Owner/Admin | Project manager | Team manager | Regular user |
|---|---|---|---|---|
| Track own time | Y, any project | Y, projects they can access | Y, projects they can access | Y, public projects plus private projects they belong to [S1] |
| See others' time | Y, everyone [S1] | Y, all time on their projects [S1][S66] | Y, their team members [S1] | cfg: all / public projects only / own only. Default is all [S66] |
| Add/edit/delete others' time | Y, everywhere [S1][S15] | **N** [S13] | cfg, for their team only [S1][S13] | N [S12] |
| Edit own time | Y | Y | Y | Y, unless locked, approved, or blocked by force timer [S4][S18] |
| Create projects/clients | Y | cfg | cfg ("Anyone") | cfg ("Anyone"). On the Free plan everyone can, and this can't be changed [S36][S85] |
| Edit a project (settings, access, tasks, estimate, note) | Y | Y, their projects [S2][S37] | N, unless also their PM | N. May edit task info unless disabled [S37] |
| Create tasks | Y | cfg (PMs can always edit tasks on their own projects [S37]) | cfg ("Anyone") | cfg ("Anyone") [S38] |
| Create tags | Y | cfg | cfg | cfg. **Default is anyone** [S35] |
| See rates/amounts | Y | cfg ("Who can see hourly rates and amounts" = Anyone) | cfg | cfg [S5][S46] |
| Set rates | Y, all levels [S46] | Y, on their projects, only if rates are visible to "Anyone" [S46][S48] | N [S2] | N [S4] |
| Change an entry's billable flag | Y | cfg | cfg | cfg ("Who can see and change billable status") [S5] |
| Reports | Y, all data | Y, their projects. Always sees Reports and Projects pages [S66] | Y, their team. Always sees Reports [S66] | Own data, or more depending on the visibility setting [S66] |
| Approve timesheets | Y [S6] | cfg ("Admins & project managers"): approve/reject only, **cannot edit** [S6][S9] | cfg ("Admins and team managers"): approve/reject/edit [S6] | N |
| Submit timesheet for someone else | Y [S8] | N | Y, their team [S8] | N |
| Approve time off | Y | N (unless named as approver in the policy) | Y, their team [S74] | Only if named as approver in the policy [S74] |
| Invoices | Y | cfg ("Who can manage invoices" names specific members) [S5][S54] | cfg | cfg |
| Workspace settings, invite users, assign roles, groups, user status | Y | N [S2] | N (but manages their team) [S2] | N [S4] |
| See audit log | Y (Enterprise) [S67] | not documented | not documented | not documented |

Notes on editing other people's time:

- **Where admins edit others' time** [S12][S15][S56]:
  - the **Detailed report** (inline edit, bulk edit, "Add time for others", reassign an entry to another user),
  - the **Timesheet** (the "Teammates" picker),
  - the **Calendar** (the "Teammates" picker),
  - the **Approvals** page, for pending requests only.
- On the Detailed report, admins can also add entries to **archived** projects [S56].
- Team managers (when enabled) edit their team's time in the Timesheet, Calendar, Approvals pending
  tab and Detailed report [S12][S20][S92].
  - **(conflict)** The Detailed report FAQ says "only workspace owners and admins" can edit others'
    entries there [S56]. The bulk-edit guide says team managers can bulk edit their team members'
    entries [S92].
- The setting **"Who can edit time and expenses for others"** has two options, "Admins only" or
  "Admins and team managers" [S5]. On the Free plan it is effectively "No one", so users edit only
  their own entries [S85].
- **Project managers can never edit other people's time** [S13][S9].
- Other visibility switches [S5][S66]:
  - "Regular users can see" (all / public projects / own),
  - "Users can access team dashboard",
  - "Who can see project status",
  - "Hide pages from regular users" (Projects, Team, Reports).
- A PM always sees all time on the projects they manage, even when time is hidden [S66].
- Admins can "Login As" another user for troubleshooting. This is on the Accounts page and needs
  Enterprise "Control accounts" [S5][S93].

## 3. Time tracking

### Ways to enter time

| Mode | How it works |
|---|---|
| **Timer** (Time Tracker page) | Type a description and optionally pick a project, task and tags, then click Start and Stop. Shortcuts: `n` start, `s` stop, `c` continue latest, `m` manual mode. While the timer runs, you can click its time to change the start time [S16]. |
| **Manual mode** | Enter start and end, or just a duration, plus a date. A duration like `2h` means start = now and end = now + 2h. The date can be past **or future** [S17]. The duration parser accepts `2h`, `2:45`, `2.75`, `123` (= 1h23m), `:30`, `.5` and more. In decimal format, a bare `1` means 1 hour; otherwise it means 1 minute [S17]. When you add several entries in a row, each one starts where the previous one ended [S17]. You cannot add a manual entry while a timer is running. Duplicate an older entry instead [S17]. |
| **Timesheet** (weekly grid) | An admin must enable it. Turning it on makes **Project a required field** for everyone [S19]. Rows are project/task, columns are days, and each cell holds a duration. Clicking a cell's "..." adds description, tags, billable and start/end [S19]. Other features: "Copy last week" (activities only, or activities plus time), and templates that are private to their creator, with conflict choices Add / Replace / Skip [S19]. **Deleting a row's time deletes all of that task's time for the week** [S19]. Changes save automatically [S12]. There is an optional "Hide time tracker" to force timesheet-only entry [S5]. |
| **Calendar** | Day or week view with time slots of 1 h, zoomable to 30, 15 or 5 min. Click or drag to create, drag to move, drag edges to resize, and split from here [S20]. It can show Google or Outlook (cloud) events read-only, start a timer from an event, or "Copy as time entry". External events stay private: managers can't see them [S20]. |
| **Kiosk** | A shared device (any browser) where employees clock in and out with a 4- or 6-digit PIN or a QR code. Optional photo capture, breaks, and project/task switching. Each kiosk has a default project. **Project is required when kiosk is enabled** [S21][S32]. Plans: Basic for kiosk and PIN, Standard for QR and customization, Pro for photo capture [S32][S84]. |
| **Auto tracker** (desktop) | Records apps, window titles and URLs **locally** for activities over the threshold (default 60 s, minimum 10 s). Data is deleted after 45 days. Activities never become entries until the user converts them, and only the user can see them [S27]. |
| Mobile / extension / integrations | Available but out of scope here [S93]. |

### Entry fields and rules

- **Fields** [S18][S94]:
  - user, start, end (or running), description, project, task, tags, billable, custom fields,
  - type: `REGULAR`, `BREAK`, `HOLIDAY`, `TIME_OFF`,
  - an `isLocked` flag (API).
- **Minimum to save:** nothing beyond the time. Project, task, tags and description are optional
  unless the admin marks them **required** [S16][S17].
- **Required fields** (paid plan) [S21][S70]:
  - Admins tick any of Project, Task, Tag, Description, plus visible custom fields.
  - Required means required for **everyone, including admins**.
  - A timer **can start but cannot stop** until the required fields are filled.
  - The Timesheet can't save a cell without them.
  - If Task is required, projects without tasks disappear from the picker.
  - Time-off entries may skip these rules [S76].
- **Billable flag** [S46][S38][S48][S5]:
  - New entries are billable by default when billable hours are active.
  - Projects (and tasks) can carry a default billable status that new entries inherit.
  - The Free plan has no billable toggle after the trial ends [S85].
- **Overnight entries:** an entry can span midnight. The UI shows a superscript `+N` days on the end time [S17].
- **Running timer** [S16][S94]:
  - The API has "Stop a currently running timer … for a user", which implies one running timer per
    user per workspace. The help center doesn't state this rule directly.
  - A "continue" (play) creates a **new** entry with the same description, project and tags. It does
    not reopen the old entry [S16].
  - When a kiosk is closed, clocked-in users can't clock out. An admin stops their timer from the
    user's Calendar [S32].
- **Editing:** click any field and it saves on change [S18].
  - The creator can edit "at any time unless it's approved or locked" [S18].
  - Editable fields: description, project, task, billable, tags, start/end, date.
- **Deleting:** from the "..." menu. There is a **20-second Undo** that restores everything,
  including GPS, custom fields and screenshots. Undo also works for bulk deletes [S18].
- **Duplicating:** "Duplicate" on an entry copies it as a new entry [S17][S94].
- **Favorites** (Basic+; admin toggle) [S24]:
  - Up to 5 per user per workspace, started with keys `1`–`5`.
  - A favorite is a snapshot: later edits to the source entry don't change it.
  - It can only start when no timer is running.
  - Separately, there are project/task favorites that pin items in the picker [S5].
- **Bulk edit** [S18][S92]:
  - Time Tracker page: per day, own entries only, all plans. "Add to existing" tags keeps the old tags.
  - Detailed report: any date range, paid plans. Admins can edit everyone; regular users only their own.
- **Split** (paid) [S23]:
  - Splits an entry at a time you choose. The entry must be longer than 2 min, and each part keeps
    project, tags and description.
  - Splitting a running entry ends the first part and keeps the second part running.
  - Split is unavailable under force timer.
  - Admins can split anyone's entries, team managers their team's (if enabled), users their own.
- **Breaks** (paid; admin toggle) [S31]:
  - Break mode creates `BREAK` entries, shown with a cup icon. They can have a default break project.
  - Only admins can convert an entry between regular and break.
- **Idle detection, Pomodoro, reminders** [S26]:
  - These live only in the desktop apps and the browser extension.
  - Idle detection is **local only, so admins can't see it**. After X minutes without input, the user
    chooses discard / discard and continue / keep.
  - Pomodoro intervals are configurable.
  - The "remind me to track time" option sets days, hours and an interval.
  - Auto start/stop runs on browser start or close (extension) and on lock, sleep or wake (Mac).
- **Force timer** (Pro) [S25]:
  - Applies to the whole workspace, **including admins**.
  - Users cannot add manual time, change a running timer's start, edit start/end/duration, duplicate,
    or split.
  - Users still can start a timer, edit description/project/tag/billable, and delete (unless
    locked or approved).
  - Admins (and team managers, if allowed) can still add or edit time via the **Detailed report**.
- **Overlapping entries:** allowed by default. **There is no setting that blocks overlaps** [S22].
  - Clockify's advice is to check the Calendar, stop timers, or turn on Force timer, which only
    makes overlaps less likely.
  - Overlaps show as side-by-side blocks in the Calendar. Admins fix them in the Detailed report [S22].
- **Time audit** (paid): a filter on the Detailed report that finds entries without a project or
  task, or with a "suspicious duration" such as under 60 s. You then fix them inline or in bulk [S30].
- **Time zones** [S89]:
  - The "Time data display" setting has two values. **Original time zone** shows entries as recorded,
    the same for every viewer. **Viewer time zone** converts them to the viewer's zone.
  - Workspaces created after 2026-09-15 default to Original. Older workspaces keep Viewer.
- **Duration format** [S28]:
  - Full `hh:mm:ss`, Compact `h:mm`, or Decimal `h.hh` (Decimal is paid).
  - Invoices and Projects always show decimal.
  - Compact rounds each entry up to the next minute [S29].

## 4. Approval flow

- **Plan:** Standard+ for time approval [S6]. Expense approval needs Expenses, which is Pro [S8][S53].
- **Enable:** Workspace settings > Time tracking > "Time approval" (off by default). Choose a period:
  **Weekly, Semi-monthly or Monthly** [S6][S5][S94].
  - Expense approval is a separate toggle under Finances with the same three periods. It requires
    Expense tracking to be on [S6].
  - The exact semi-monthly split days are not documented.
- **Who approves** ("Who can approve submitted timesheets" / "…expenses") [S6][S9]:
  - "Admins and team managers": team managers approve their team.
  - "Admins & project managers": project managers approve time submitted by members on their projects.
  - Admins can always approve everything.
  - Action rights differ by role: Admin = approve, reject, edit. Team manager = approve, reject,
    edit. Project manager = approve, reject only.
- **Multi-level approval** (beta, Standard+) [S7]:
  - Up to 2 roles per level: Admin / Team manager / Project manager.
  - Level 2 is optional, and it receives the request after Level 1 approves.
  - Only admins and Level 1 team managers can edit pending requests.
  - Admins can override at any level.
  - A Level 1 approver can withdraw their own approval until Level 2 acts.
  - Workflow changes apply only to requests submitted after the change.
- **Logging never waits for approval.** People track time normally all period. Approval happens
  afterwards, on the whole period [S8][S10].
- **Submit** [S8]:
  - The user clicks "Submit for approval" on the Time Tracker or Timesheet for a period.
  - Admins (any user) and team managers (their team) can **submit on someone's behalf**, one at a
    time or in bulk, from Approvals > Unsubmitted.
  - Users **can submit even if the dates are locked** [S8].
- **States** (API): `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN_SUBMISSION`, `WITHDRAWN_APPROVAL` [S94].

  | State | Who can still edit the entries |
  |---|---|
  | Unsubmitted | Owner, and anyone allowed to edit others |
  | **Pending** (orange check) | **Still editable** by the user. New entries in the period can be added to the request with "Submit changes"; otherwise the manager only sees the original submission. Admins and team managers can edit pending entries from the Approvals page; project managers cannot [S8][S9][S19]. |
  | **Rejected** | A note is required. The user gets an email, the entries become editable again, and the user fixes and resubmits [S6][S8][S9]. |
  | **Approved** (green check) | **Locked for everyone, admins included** [S13][S14][S19]. Rate changes no longer apply to these entries [S50]. They stay locked even if approval is switched off or the plan is downgraded [S10]. |
  | Withdrawn (submission) | The user can withdraw a *pending* request. Approved requests can't be withdrawn this way [S8]. |
  | Withdrawn (approval) | An approver opens Archive, clicks "Withdraw approval" and adds a note. The entries become editable again. The user and all admins get an email. A **permanent copy of the approved entries, including original rates,** is kept under "Withdrawn" [S6][S10]. |

- **Fixing an approved entry** [S10][S13][S14][S15]:
  - The only way is to withdraw the approval (the **whole period**), edit, then resubmit and approve again.
  - **(conflict)** About who may withdraw: [S10] lists team managers (own team) as able to
    "Withdraw/Edit Approved Time". [S15] says "only an Admin or Owner can withdraw the approval".
    [S7] lets Level 1 approvers withdraw their own approval.
- **Adding time after approval:** users can still add **new** entries to an approved period, if the
  dates aren't locked. Those entries need approval again, and the previously approved ones stay
  unchanged [S10].
- **Approvals page tabs** [S6][S10]:
  - **Pending**: approve, reject, "Approve all", bulk actions, edit.
  - **Unsubmitted**: "Remind to submit", "Show users without time", "Remind to log and submit", submit for others.
  - **Archive**: history of submitted, approved, rejected and withdrawn requests.
  - Bulk withdraw is Pro+. Inactive users aren't listed in Unsubmitted.
- **Notifications** [S6][S8][S90]:
  - On submit, the email goes to the user's manager (team manager, or the PM for project-based
    approval; the owner for time on unassigned projects). **Admins are not emailed** unless they also
    hold the manager role [S6][S90].
  - On approve or reject, the user is emailed. Rejection includes the note.
  - On withdraw, the user and all admins are emailed.
  - Admins can send managers "Remind to approve" [S6].
- **Reporting:** the Detailed report export can include submission date and time, approval date and
  time, "approval processed by" and approval status [S56]. The Weekly report can filter by approval
  status [S57].

## 5. Locking time entries

- **Plan:** Standard+ [S11]. The setting is Workspace settings > Time tracking > "Lock time and expenses" [S11].
- **Options** [S11][S94]:
  - Don't lock (the default),
  - **Fixed lock date** (entries before the date are locked),
  - **Automatically update lock date**, which the API exposes as `WEEKLY` / `MONTHLY` / `OLDER_THAN`
    N days, weeks or months.
- **Can't lock today or the future.** Use Force timer to stop manual entry for today [S11].
- **Who is affected** [S11]:

  | Role | Affected by lock? | Can edit locked entries? |
  |---|---|---|
  | Regular user | Yes | No |
  | Manager (PM / TM) | Yes | No |
  | Admin | No | Yes |
  | Owner | No | Yes |

- Locked means the user can't add, edit or delete entries (or expenses) dated before the lock date.
  The lock also covers expenses and receipts [S11][S53].
- Approval and lock are separate features. **Approval locks even admins**, while the date lock does
  not. Users can still submit timesheets for locked dates [S8].
- Tip from Clockify: for teams across time zones, lock on the 2nd of the month, not the 1st [S11].

## 6. Projects

- **Create:** name, client, color (with up to 8 saved custom colors), visibility, and an optional
  template. You can also quick-create from the project picker with `Ctrl+Enter` [S36].
- **Settings tab:** name, client, color, billable default, project billable rate, estimate, custom
  field defaults [S36][S46][S70].
- **Access tab:** members and groups, per-member billable and cost rates, and "Give / Revoke manager rights" [S37][S46].
- **Note tab:** Markdown, up to 16,384 characters. Everyone with project access can view it; admins
  and PMs can edit it [S45].
- **Estimates** [S39][S40][S43][S44]:
  - **Time estimate** (Basic+): either **Manual** (hours for the whole project) or **Task-based**
    (the sum of task estimates). You can also choose to include or exclude non-billable time [S41][S44].
  - **Budget estimate** (Pro): money instead of hours, again Manual or Task-based. Progress uses the
    billable amount, and can optionally include billable expenses [S40].
  - **Recurring reset:** the estimate resets every week, month or year on a chosen day and time.
    The status shows only the current cycle, and the setting applies retroactively to past periods [S40][S43].
  - Progress can go **past 100%** [S43]. Estimates **never block tracking**. The suggested "soft
    stop" is to archive the project [S43].
  - On a downgrade to Free, the estimate resets to "No estimate" [S43].
- **Progress / Status** [S39]:
  - The project list shows "15 (of 25h)". The Status tab shows tracked vs billable time, amount
    earned, and per-task breakdown.
  - Admins see the status of all projects, PMs of theirs, regular users of theirs unless hidden by
    "Who can see project status".
- **Alerts** (Pro) [S41][S43]:
  - A rule says "project or task reaches X% of its estimate".
  - Recipients are chosen as one role per rule (task assignees, PM, or admin); add more rules for more roles.
  - Alerts are checked at the 30-minute mark of every hour.
  - Each threshold fires once. It fires again only after the value drops below the threshold and
    crosses it again.
  - If several thresholds are crossed at once, only the highest one fires. Alerts are **not retroactive**.
  - Only project members (from the Access tab) receive alerts, and unverified emails get none.
- **Templates** (Basic+) [S42]:
  - Any project can be marked "Set as template". There is no limit on the number of templates.
  - A template copies rates, estimates, tasks, team and custom fields.
  - Later changes to the template don't affect projects already created from it.
  - A template can't be applied to an existing project.
  - Archiving a template project doesn't remove its template status.
- **Archive / delete** [S36]:
  - Archived projects disappear from the picker and the Projects list, but their time stays in reports.
  - On archive you can tick "mark all tasks as done".
  - Delete is only possible after archiving, and it **removes the project from entries but keeps the time**.
  - There is no merge. The workaround is to bulk-move entries in the Detailed report, then delete [S36].
- **Bulk edit projects** (paid): change visibility, access, client, color, billability, and add or
  overwrite tasks (up to 20 at once) [S36].
- **Forecasting** (Pro, admins only): a chart projecting completion from tracked time plus scheduled
  assignments against the estimate or budget [S83].
- **Export:** projects to CSV/Excel (paid), or the status page printed to PDF [S39][S43].

## 7. Rates and money

- **Enable:** Workspace settings > Finances > "Billable hours". It's a paid feature (Basic+).
  Without it, the rate fields and the `$` icon are hidden [S38][S46].
- **Billable rate levels.** From general to specific; the most specific rate that exists wins [S46]:
  1. **Workspace rate**, the fallback.
  2. **Member rate**, set per user on the Team page.
  3. **Project rate**, set in project settings. It overrides the member rate.
  4. **Task rate** (Standard+; must be enabled) [S48].
  5. **Project member rate**, set per user in the project's Access tab. This is the most specific.
  - **(conflict)** [S50] orders them as Workspace < Project < Team(member) < Task < Project member,
    which puts the member rate *above* the project rate. [S46]'s worked example says the project
    rate overrides the member rate.
- **No per-entry rate.** Clockify suggests a tag such as `#80perhour` as a workaround [S46].
- **Cost rates** (Pro) [S49]:
  - Same five levels: workspace, member, project, task, project member.
  - Cost applies to **every** entry, billable or not.
  - Profit = billable amount − cost. Negative profit is shown as negative.
- **Historic rates.** This is the key rule [S46][S47][S50][S95]:
  - Each entry **stores the rate in force when it was created**. Changing a rate does **not** change
    past entries by default.
  - When you change a rate you choose its effective range: today onward / a custom date / the first
    entry ever (all past and future). Applying it retroactively is a paid feature.
  - Toggling an entry's billable flag off and on makes it pick up the current applicable rate [S46].
  - **Approved entries keep their rate.** You must withdraw the approval first [S50]. (The
    workspace-rate dialog does show an optional "Include approved time entries for selected time
    range" checkbox [S34].)
  - Hovering the amount in the Detailed report shows the stored rate for that entry [S46].
- **Currencies** [S51][S52]:
  - The workspace has a default currency (USD at start) and can define more. This works on all plans.
  - Assigning a currency **per client** is Pro. Entries on that client's projects are priced in its
    currency; entries without a client use the default.
  - The two pages say different things about changing a client's currency:
    - Time entries: changing the client's currency **re-currencies all of its entries** [S52].
    - Expenses: existing expense records keep their old currency [S52].
  - Number format (e.g. `3.456,78`) and currency position are configurable [S5].
- **Rounding** (report-only; Standard+) [S29]:
  - The admin sets the rule: round up / to nearest / down, to an interval. Any user can toggle
    Rounding on or off in a report.
  - The rounding is applied to each entry first, then summed. Amounts are computed from the
    rounded time, and exports are rounded too.
  - Stored entries are **never changed**. Inline editing in the Detailed report is disabled while
    rounding is on.
- **Invoices round each entry to 2 decimals** before multiplying by the rate. So 20 min at $100 is
  $33.00 on an invoice but $33.33 in a report. Clockify's fix is to round to multiples of 6 minutes [S29][S54].
- **Profitability:** Summary and Detailed reports have "Show amount / cost / profit". CSV exports
  then include the rates and the profit amount [S49][S44]. The Assignments report compares scheduled
  vs tracked amount and cost [S62].

## 8. Expenses and invoicing

### Expenses (Pro) [S53]

- **Enable:** Finances > "Expense tracking".
- **Fields:** date, project/task (optional), **category**, amount *or* units, note, receipt.
  - Receipts can be png, gif, pdf, jpg or jpeg, up to 5 MB.
- **Categories:** name, optional unit name and unit price, billable flag.
  - With units, the amount = units × unit price.
  - An archived category can't be used for new expenses. A deleted category leaves its expenses uncategorized.
- **Defaults:** an expense inherits its billable status from the project/task and its currency from the client.
- **Who** [S53][S63]:
  - Users add and see their own expenses.
  - Team managers see and add for their team, and edit if "edit for others" is enabled.
  - PMs see expenses on their projects.
  - Admins see and edit everyone's.
- The date lock applies to expenses. Expense approval is separate (see section 4).
- **Expense report** (Pro): filters, mark invoiced or uninvoiced, export to PDF/CSV/Excel [S63].
- Expenses are hidden on lower plans after a downgrade, so export them first [S63].

### Invoicing (Standard+) [S54]

- **Enable:** Finances > "Invoicing". Also fill in the company address used for "Bill from" [S5].
- **Access:** admins by default, plus members listed under "Who can manage invoices".
- **Create:** pick a client, then edit currency (the client's), number (auto-sequenced), and issue and due dates.
- **Content:**
  - "Import time and expenses" pulls in **uninvoiced billable** time and expenses for chosen projects
    and dates. Display options: single line, one line per entry, or grouped by project, user or date.
  - Manual line items, two taxes, percentage discount, notes.
  - Item types (Service for time, Product for expenses; custom types on Pro).
- **Invoiced flag:** imported entries are marked **Invoiced**, which prevents billing them twice.
  - Removing a line item or deleting the invoice marks those entries uninvoiced again.
  - You can also mark entries invoiced or uninvoiced manually in the Detailed report.
- **Status:** Unsent → Sent → Partially paid / Paid. An unpaid Sent invoice past its due date becomes Overdue. Void is also a status.
  - "Record payment" keeps a payment history.
  - Paid, partially paid and void invoices can't be edited.
  - Moving an invoice back to Unsent deletes its recorded payments.
- **Recurring invoices: supported** (Standard+). Intervals are weekly, monthly or custom N days.
  Only newly created invoices can recur. Archiving the client stops the recurrence.
- **Overdue reminders:** a daily email plus in-app notifications.
- **Other:** settings for defaults, appearance (hide columns, RTL) and translations. Invoices can be
  sent by email as a PDF link protected by a 4-digit PIN, optionally with time and expense reports
  attached. PDF download.

## 9. Reports

| Report | What it shows | Plan |
|---|---|---|
| **Summary** | A bar chart by day (billable vs non-billable, or by project) plus a breakdown table grouped up to 3 levels (project, client, user, group, tag, date, …). Optional estimates column for admins [S55][S40]. | All |
| **Detailed** | One row per entry. Admins edit inline, bulk edit, add time for others, reassign the user, mark invoiced, run Time audit. The export can include approval timestamps [S56]. | All (editing others is paid) |
| **Weekly** | A timesheet-style grid by project or user, showing time or amount. "Show users without time" (owners, admins, TMs). Filter by approval status [S57]. | All |
| **Shared** | A live link, public (anyone with the link) or private (workspace members in a chosen group). Options: lock dates, "Always open as" for relative ranges. Viewers can change the date range (unless locked), sort and export, but can't regroup or edit. **Shows what the creator can currently see** [S58]. | Paid |
| **Scheduled** (email reports) | A shared report emailed daily, weekly or monthly. Only admins create them, and only for relative date ranges [S64]. | Pro |
| **Attendance** | Per user per day: start, end, break, work, capacity, time off, overtime, undertime. Overtime is computed by the daily, weekly or monthly period. Admins see all, TMs their team, users themselves [S61]. | Standard+ |
| **Assignments** | Scheduled vs tracked hours, amount, cost, profit. Counts published assignments only [S62]. | Pro |
| **Expense** (Detailed) | Expenses with filters, invoiced status, export [S63]. | Pro |
| Dashboard | Personal ("Only me") and Team views. The team activity table shows each person's running or latest entry [S65]. | All |
| Audit log | See section 10. | Enterprise |

- **Filters** [S59]:
  - date range, client, project, task, tag (Contains / Doesn't contain / Contains only), description,
    team (users and groups), status (billable, approval, invoiced, time off/holiday), currency, kiosk, custom fields.
  - Filters can find entries "without" a project, task, client or tag.
  - Reports can be saved with their filters.
- **Grouping:** project, client, user, description, group, tag, month, week, date [S59].
- **Exports** [S60][S85]:
  - PDF on all plans, up to 3,000 rows. CSV and Excel on Basic+.
  - The export follows the on-screen filters and grouping. Customizable columns, logo and name.
  - "Hide amount" exports without money. Large exports are emailed.
- **Free plan limit:** reports cover at most **31 days** per run [S59][S85].
- **Who sees what:** reports show only the data the viewer is allowed to see (section 2). Hidden
  rates also hide amounts [S5][S65][S66].
- Every user gets a weekly summary email of their own time. It can be turned off [S57].

## 10. Team features

- **Scheduling** (Pro; admin toggle "Project and team scheduling") [S80][S81][S82]:
  - **Projects view:** a timeline of projects and tasks with milestones.
  - **Team view:** each person's assignments and capacity, shown as "Full", "Xh open" or "Xh over".
    Time off appears on the timeline.
  - **Assignments:** user, project/task, date range, hours per day, note, billable, recurring.
    Assignments are drafts until **published**.
  - Who creates assignments is controlled by "Who can create and edit assignments" (Admins / +PMs / Anyone).
    Regular users and TMs can only create assignments for themselves [S81].
  - Optional scheduled billable and cost amounts per assignment [S5][S82].
- **Capacity:** daily work capacity and workdays are set per workspace as defaults and can be
  overridden per user. Capacity drives Attendance, reminders and scheduling [S5][S61].
- **Time off** (Standard+) [S72]–[S79]:
  - **Policies** apply to assignees and have these settings:
    - unit: days or hours,
    - half-day allowed,
    - requires approval (otherwise requests are auto-approved),
    - approver (team managers or specific users),
    - balance expiry: never, or with dates,
    - automatic accrual,
    - allow negative balance, with a limit,
    - reset negative balance,
    - auto-create time entries on a chosen project.
  - New workspaces start with "Sick leave" and "Vacation" [S72].
  - **Requests:**
    - A user picks a policy and dates. Weekends and holidays aren't counted [S78].
    - A request can be withdrawn while pending. **An approved request can't be withdrawn** by the
      user, but an approver can later reject a previously approved request [S74][S75].
    - Admins and TMs can request on someone's behalf. A default note "Request made by manager" is added.
    - Days come from the balance that expires soonest.
  - **Approvers:** owner, admins, team managers, or the user named in the policy [S74].
  - **Notifications:**
    - submitted → TM, admin and policy approver,
    - approved or rejected → requester,
    - weekly summary of team leave → TM.
    - Admins are emailed only if they are the designated approver or the user has no TM [S74].
  - **Balances:** Accrued / Used / Available, with full history and manual add or remove by admins.
    Pending and approved requests deduct; rejected and withdrawn requests give the time back [S73].
    - **(conflict)** [S72] says new days added "will not automatically clear a negative balance".
      The newer update note [S79] says balances are now unified (−5 + 10 = 5).
  - **Approved time off becomes entries** (`TIME_OFF`) on every day of the range. Only owners and
    admins can delete them. They count in report totals [S76].
  - **TOIL** (beta) converts overtime into a time-off balance at a configurable rate, with approval [S77].
- **Holidays** [S72][S76]:
  - Create them manually or **import public holidays** by country (with optional yearly auto-import).
  - Each holiday has assignees and "occurs annually".
  - Holidays can auto-create `HOLIDAY` entries, even on non-working days. Deleting the holiday keeps those entries.
- **Targets and reminders** (Standard+) [S69]:
  - Per user or group, daily, weekly or monthly. The target is either "their work capacity" or
    custom hours (defaults 8 / 40 / 160).
  - Users get an email when they track too little or too much. Managers and admins can get a summary.
  - No reminders are sent on time off or holidays. Users with unverified email get none.
- **User custom fields** (Pro) [S71]:
  - Types: text, number, link, switch, select, multi-select.
  - Limits: 50 created, 10 active.
  - Only owners and admins set the values. The fields can be included in Detailed report exports and filters.
- **Time entry custom fields** (Pro) [S70]:
  - Same types. Limits: 50 created, 5 visible per workspace, 10 per project.
  - "Who can edit" is Everyone or Admins.
  - Fields can be visible, or invisible (export/API only), and can have per-project defaults.
  - Deleting a field destroys its data. Editing a field doesn't touch old entries.
- **Audit log** (Enterprise) [S67][S93]:
  - **Off by default.** Admins turn it on and tick the categories to record: time entries, projects,
    tasks, clients, tags, expenses.
  - Recorded actions:
    - Time entries: created (timer / manual / kiosk / import), updated, deleted, restored.
    - Projects: created, updated, deleted. Tasks, clients and tags: the same.
    - Expenses: created, updated, deleted, restored.
    - Users: logins, profile updates, role changes.
    - "System" actions, including linked changes such as a project deletion updating its entries.
  - Each update stores the **previous and new value**.
  - Nothing is recorded before the log is enabled, so the first edit may lack the previous value.
  - Data is kept **1 year**. Report range is at most 30 days per run. Filters: author, action. CSV export.
  - The help center presents it as an **admin** tool. It does **not document** any manager or
    regular-user view.
  - It is also available via API ("Audit Log Report") [S94].

## 11. Workspace settings

This list follows Clockify's settings pages [S5]. Defaults are given only where the help center
states them.

| Page | Setting | Default / notes |
|---|---|---|
| General | Workspace name and logo | Logo shows on reports and invoices |
| | Week start | Default for new members, overridable per user. Default value not documented |
| | Workdays | Default for new members, overridable per user |
| | Daily work capacity | Default for new members, overridable per user. Example given: 8 h |
| | Overtime calculation period | Daily / Weekly / Monthly. Drives Attendance and TOIL [S61][S77] |
| | Default billable projects | Toggle |
| | Default public projects | Public by default [S37] |
| Time tracking | Timesheet view (+ Hide time tracker) | Enabling it makes Project required |
| | Breaks (+ default break project) | Off (paid) |
| | Time approval (Weekly / Semi-monthly / Monthly) | Off |
| | Duration format | Full / Compact / Decimal |
| | Customize labels | Client / Project / Task |
| | Time entry custom fields | Pro |
| | Time entry required fields | None required. Project is forced by timesheet or kiosk |
| | Round time in reports | Method and interval |
| | Time data display | Original (workspaces created after 2026-09-15) / Viewer |
| | Lock time and expenses | Don't lock |
| | Force timer | Off (Pro) |
| | Project and task favorites, Favorite entries | Toggles |
| Finances | Currencies, number format, currency format | USD to start [S46] |
| | Billable hours, workspace billable rate | Entries billable by default once on [S46] |
| | Cost rate, workspace cost rate | Pro |
| | Task rates, default task billability | Standard |
| | Expense tracking, Expense approval | Pro |
| | Invoicing, company address | Standard |
| Time planning | Time off (+ TOIL), Project and team scheduling, show scheduled amounts | Off |
| User activity | Activity monitoring, GPS tracking, screenshots (every 5 min), audit log (+ categories) | Off. Pro / Enterprise |
| Kiosk | Kiosk, project/task switching, require login to launch, clock-in auth (PIN4 / PIN6 / QR), photo capture | Off |
| Security | Data region, subdomain, login methods, SSO (OAuth2 / SAML2), SCIM | Enterprise (data region: Pro) |
| Accounts | User custom fields, account directory, "Login As" | Pro / Enterprise |
| Permissions | Who can see hourly rates and amounts | Admins / Anyone |
| | Who can see and change billable status | Admins / Anyone |
| | Who can create projects and clients | **Admins** (Free plan: Anyone, fixed) [S36] |
| | Who can create tasks | Admins / +PMs / Anyone. **(conflict)** [S38] says both "anyone" and "Admins (Default)" |
| | Who can create tags | Anyone by default [S35] |
| | Regular users can see | All / public projects / own |
| | Users can access team dashboard | Toggle |
| | Who can see project status | Admins / Anyone |
| | Hide pages from regular users | Projects, Team, Reports |
| | Who can approve submitted timesheets / expenses | Admins + TMs, or Admins + PMs |
| | Who can edit time and expenses for others | Admins only / Admins and TMs |
| | Who can manage invoices | Admins + named members |
| | Who can create and edit assignments | Admins / +PMs / Anyone |
| | Who can launch kiosk | Admins / PMs and TMs [S32] |
| | Activity monitoring data access | Admins / +TMs |
| Integrations | Installed add-ons, marketplace | |
| Import/Export | CSV import (users, clients and projects, timesheets), templates, export all entries for a year | |

The API's settings object also exposes flags with no separate help page:

- `timeTrackingMode: DEFAULT | STOPWATCH_ONLY` (this is the force timer),
- `canManagerEditUsersTime`,
- `onlyAdminsSeeAllTimeEntries`,
- `multiFactorEnabled`,
- `lockTimeZone` [S94].

## 12. Integrations, API and webhooks

- **API:** REST at `https://api.clockify.me/api/v1/...`, authenticated with the `X-Api-Key` header.
  Each user generates personal keys in Profile > Advanced [S86][S94].
  - **API actions follow the same permissions as the UI** [S87].
  - Resources include users, workspace, clients, projects, tasks, tags, time entries (with "for
    another user", bulk edit, duplicate, stop running timer, mark invoiced), approvals, expenses,
    invoices, custom fields, groups, scheduling, time-off policies, balances and requests, holidays,
    shared reports, Summary/Detailed/Weekly/Attendance/Expense reports, audit-log reports, and
    "entity changes" [S87][S94].
- **Rate limits:** 30 requests per hour per workspace on Free [S88]. Paid plans differ by page:
  - **(conflict)** The help center says 50 req/s for any paid plan [S88].
  - The pricing page says 20 req/s for Basic, Standard and Pro, and 50 for Enterprise [S93].
- **Webhooks** (owners and admins) [S86][S88]:
  - Each webhook has a name, endpoint, one event, and a signing secret.
  - Limits: Free = 3 per workspace. Paid = 10 per user, up to 100 per workspace.
  - Retries: 12 s, 10 min, 30 min, 72 h. Only 2xx counts as success. Manual "Resend" is available.
  - There is an attempts log.
- **Webhook events** [S94]:
  - Time entries: `NEW_TIMER_STARTED`, `TIMER_STOPPED`, `NEW_TIME_ENTRY`, `TIME_ENTRY_UPDATED`,
    `TIME_ENTRY_DELETED`, `TIME_ENTRY_SPLIT`, `TIME_ENTRY_RESTORED`
  - Projects, tasks, clients, tags: `NEW_PROJECT`, `PROJECT_UPDATED`, `PROJECT_DELETED`, `NEW_TASK`,
    `TASK_UPDATED`, `TASK_DELETED`, `NEW_CLIENT`, `CLIENT_UPDATED`, `CLIENT_DELETED`, `NEW_TAG`,
    `TAG_UPDATED`, `TAG_DELETED`
  - Users: `USERS_INVITED_TO_WORKSPACE`, `USER_JOINED_WORKSPACE`, `USER_DELETED_FROM_WORKSPACE`,
    `USER_DEACTIVATED_ON_WORKSPACE`, `USER_ACTIVATED_ON_WORKSPACE`, `USER_EMAIL_CHANGED`,
    `USER_UPDATED`, `LIMITED_USERS_ADDED_TO_WORKSPACE`, `USER_GROUP_CREATED`, `USER_GROUP_UPDATED`,
    `USER_GROUP_DELETED`
  - Rates: `BILLABLE_RATE_UPDATED`, `COST_RATE_UPDATED`
  - Approval: `NEW_APPROVAL_REQUEST`, `APPROVAL_REQUEST_STATUS_UPDATED`
  - Time off: `TIME_OFF_REQUESTED`, `TIME_OFF_REQUEST_UPDATED`, `TIME_OFF_REQUEST_APPROVED`,
    `TIME_OFF_REQUEST_REJECTED`, `TIME_OFF_REQUEST_STARTED`, `TIME_OFF_REQUEST_WITHDRAWN`, `BALANCE_UPDATED`
  - Invoices and expenses: `NEW_INVOICE`, `INVOICE_UPDATED`, `EXPENSE_CREATED`, `EXPENSE_UPDATED`,
    `EXPENSE_DELETED`, `EXPENSE_RESTORED`
  - Scheduling: `ASSIGNMENT_CREATED`, `ASSIGNMENT_UPDATED`, `ASSIGNMENT_DELETED`, `ASSIGNMENT_PUBLISHED`
- **Integrations:** Google and Outlook calendar (read-only) [S20], QuickBooks (Standard) [S84],
  Zapier (e.g. timed auto start/stop) [S26], timers inside 80+ web apps such as Jira, Asana, Trello
  and ClickUp [S93], and a marketplace of add-ons [S5].

## 13. Plan tiers (as of 2026-12-01)

Prices are per seat per month, billed annually (monthly billing in brackets) [S84][S93]:

- Free $0
- Basic $3.99 ($4.99)
- Standard $5.49 ($6.99)
- Pro $7.99 ($9.99)
- Enterprise $11.99 ($14.99)
- Limited (kiosk-only) seats from $0.79 [S33]

Every active or invited user takes a seat. On a paid plan, every user is paid, so the free
allowance no longer applies [S85][S93].

| Feature | Free | Basic | Standard | Pro | Enterprise |
|---|---|---|---|---|---|
| Users | **up to 5** [S85][S93] | unlimited | unlimited | unlimited | unlimited |
| Timer, manual, timesheet, calendar, auto tracker, Pomodoro/idle, dashboard | ✓ | ✓ | ✓ | ✓ | ✓ |
| Report range | 31 days | any | any | any | any |
| Export | PDF | + CSV/Excel | ✓ | ✓ | ✓ |
| Private projects, hide time/pages | – | ✓ | ✓ | ✓ | ✓ |
| Billable rates (and the billable toggle), historic rates | – | ✓ | ✓ | ✓ | ✓ |
| Add/edit time for others, bulk edit, required fields, split, favorites, breaks, time audit, decimal format | – | ✓ | ✓ | ✓ | ✓ |
| Time estimate, project templates, shared reports, kiosk + PIN, limited members, groups, webhooks beyond 3 | – | ✓ | ✓ | ✓ | ✓ |
| Project manager role | – | ✓ (per project) | ✓ | ✓ | ✓ |
| Team manager role, **approval**, **lock timesheets**, time off, invoicing (+ recurring), targets & reminders, task rates, rounding, attendance, QuickBooks, kiosk QR | – | – | ✓ | ✓ | ✓ |
| Expenses (+ expense approval), cost rate & profit, budget, alerts, custom fields, user fields, scheduling, assignment report, forecasting, email reports, **force timer**, GPS, screenshots, activity monitoring, client currency, data region, kiosk photo | – | – | – | ✓ | ✓ |
| SSO, SCIM, custom subdomain, control accounts, **audit log** | – | – | – | – | ✓ |

Plan-placement conflicts found inside the help center:

- **Force timer:** the glossary says Enterprise [S95], but [S25], [S84] and [S93] say Pro.
- **Rounding:** the glossary says Basic [S95], but [S29] and [S84] say Standard.
- **Project manager:** [S84] lists it under Standard, but [S2] says any paid plan.

New workspaces start with a full-feature free trial and then fall back to Free [S85].

## 14. Notes for our app

How Clockify's behavior lines up with the decisions we have already made. Each bullet is marked
**Same**, **Differs**, **Gap** (Clockify does something we haven't decided) or **N/A**.

- **Single company, no workspaces.** **Differs**, by design. Clockify's workspace holds the
  settings, currency, roles and plan [S91]. For us, those become global settings.
- **Roles admin / project_manager / team_manager / user.** **Same** as Clockify's four roles,
  without the separate Owner [S1].
  - Clockify lets one person hold both manager roles at once, and admin overrides both [S6].
  - Clockify's owner-only powers (demoting admins, deleting the workspace) have no counterpart for us yet.
- **Regular users edit their own entries.** **Same** [S18].
  - Clockify adds three blockers: approved entries, the lock date, and force timer [S14].
- **Team managers view, edit, approve and reject their group's entries.** **Same** [S1][S6].
  - In Clockify, editing is a workspace setting ("Admins and team managers"), not always on [S5].
  - Clockify allows *either* TMs *or* PMs to approve, not both, unless multi-level approval is used [S9].
  - Clockify PMs can approve time on their projects but **can't edit anyone's time** [S9][S13].
    We haven't decided whether our PMs approve.
- **Admins may edit anyone's entries (optional).** **Same** [S15]. In Clockify this is always on for admins.
- **Entries save immediately and never wait for approval.** **Same** [S8][S10].
  - Clockify also lets users add new entries to an already approved period. Those entries need a
    new approval, and the old approval is untouched [S10]. We should decide the same case.
- **Approval per period.** **Same** idea [S6].
  - Clockify offers weekly, semi-monthly and monthly periods, set for the whole workspace [S6].
  - Pending entries stay editable [S8].
  - Rejecting requires a note [S6].
  - Users can withdraw a pending submission [S8].
- **Approved weeks are read-only for the member, but leader/admin can still edit (audit-logged).**
  **Differs.** In Clockify, approved entries are **locked for everyone, admins included**, until
  someone withdraws the whole period's approval [S13][S14][S10]. Withdrawing:
  - keeps a permanent copy of the approved entries with their rates [S10],
  - emails the user and all admins [S6].
  - Our approach needs a rule for what an edit after approval does to the approval status. Should
    it stay "approved", or should the period be flagged as changed after approval?
  - Approved entries keep their rate even when rates change [S50].
- **Overlapping entries allowed, with a UI warning and an audit flag.** Clockify also allows
  overlaps by default and has no setting to block them [S22].
  - **Gap:** Clockify shows **no warning and no flag**. Overlaps are only visible as side-by-side
    Calendar blocks [S22]. Our warning goes beyond Clockify.
- **One person on many projects, assigned by admin.** **Same** [S37].
  - Clockify has two more paths: PMs can add members to their own projects, and **groups** can be
    assigned to a project (access then follows group membership) [S37][S68].
  - Public projects need no assignment at all, and public is Clockify's default [S37].
- **Readable audit log: admins see all, team leaders see their members.** **Differs.**
  - Clockify's audit log is Enterprise-only and **off by default**. It records only what happens
    after it is enabled and keeps data for 1 year [S67].
  - It is documented as an admin feature, with **no manager view** [S67].
  - It stores before and after values per change [S67]. That is a good model for "readable".
- **Edge cases Clockify handles that we haven't decided** (all **Gap**):
  - A **lock date** separate from approval. It blocks users and managers but not admins, can't lock
    today or the future, and also covers expenses [S11].
  - **Historic rates:** every entry stores its rate, and rate changes apply from a chosen date [S46][S47].
  - **Required fields:** they also block *stopping* a timer [S21].
  - **Delete with undo** within 20 s [S18].
  - **Continue** creates a new entry [S16].
  - Approved and pending **status markers** per entry: green check and orange check [S19].
  - **Submit on behalf** of someone, and reminders to submit [S8][S10].
  - Who gets notified on submit, approve, reject and withdraw [S6].
  - **Time zone display:** original vs viewer zone [S89]. We store UTC, so this decides how we display it.
  - Report **rounding** is display-only. Invoices round per entry, which causes small mismatches [S29][S54].
- **Note on the other research file.** `open-source-alternatives.md` says Clockify's free tier has
  "unlimited users". The current help center and pricing page say the Free plan is **up to 5 active users** [S85][S93].

---

## Sources

All pages were read on 2026-12-01. Help center articles are under `https://clockify.me/help/`.

| ID | Page |
|---|---|
| S1 | [Understanding user roles & access permissions](https://clockify.me/help/administration/user-roles-and-permissions/who-can-do-what) |
| S2 | [Managers](https://clockify.me/help/administration/user-roles-and-permissions/manager-role) |
| S3 | [Admins & owners](https://clockify.me/help/administration/user-roles-and-permissions/admins) |
| S4 | [Regular users](https://clockify.me/help/administration/user-roles-and-permissions/regular-users) |
| S5 | [Workspace settings](https://clockify.me/help/getting-started/workspace-settings) |
| S6 | [Approve time & expenses](https://clockify.me/help/track-time-and-expenses/approval) |
| S7 | [Multi-level approval](https://clockify.me/help/track-time-and-expenses/multi-level-approval) |
| S8 | [Submit time & expenses for approval](https://clockify.me/help/track-time-and-expenses/submit-time-expenses-for-approval) |
| S9 | [Approve team's time entries](https://clockify.me/help/getting-started/approve-teams-time-entries) |
| S10 | [Manage member's time](https://clockify.me/help/track-time-and-expenses/manage-members-time) |
| S11 | [Lock timesheets](https://clockify.me/help/track-time-and-expenses/lock-timesheets) |
| S12 | [Add time for others](https://clockify.me/help/track-time-and-expenses/add-time-for-others) |
| S13 | [I can't edit team member's time](https://clockify.me/help/troubleshooting/optimize-tracking/cant-edit-team-time) |
| S14 | [I can't edit time entries on a detailed report](https://clockify.me/help/troubleshooting/permissions/cant-edit-time) |
| S15 | [Edit entries for Workspace members](https://clockify.me/help/getting-started/getting-started-as-admin-and-workspace-owner/edit-entries-for-workspace-members) |
| S16 | [Track time](https://clockify.me/help/track-time-and-expenses/creating-a-time-entry) |
| S17 | [Add time manually](https://clockify.me/help/track-time-and-expenses/adding-time-manually) |
| S18 | [Edit time entries](https://clockify.me/help/track-time-and-expenses/editing-time-entries) |
| S19 | [Timesheet](https://clockify.me/help/track-time-and-expenses/timesheet-view) |
| S20 | [Calendar](https://clockify.me/help/track-time-and-expenses/calendar-view) |
| S21 | [Required fields](https://clockify.me/help/track-time-and-expenses/required-fields) |
| S22 | [Overlapping time entries](https://clockify.me/help/troubleshooting/permissions/overlapping-entries) |
| S23 | [Split entry](https://clockify.me/help/track-time-and-expenses/split-time-entries) |
| S24 | [Mark time entry as favorite](https://clockify.me/help/track-time-and-expenses/favorite-time-entry) |
| S25 | [Force timer](https://clockify.me/help/track-time-and-expenses/force-timer) |
| S26 | [Pomodoro, idle detection, reminders](https://clockify.me/help/track-time-and-expenses/idle-detection-reminders) |
| S27 | [Auto tracker](https://clockify.me/help/track-time-and-expenses/auto-tracker) |
| S28 | [Duration format](https://clockify.me/help/track-time-and-expenses/duration-format) |
| S29 | [Time rounding](https://clockify.me/help/track-time-and-expenses/time-rounding) |
| S30 | [Time audit](https://clockify.me/help/track-time-and-expenses/time-audit) |
| S31 | [Track breaks](https://clockify.me/help/track-time-and-expenses/breaks-web) |
| S32 | [Set up and manage kiosk](https://clockify.me/help/track-time-and-expenses/track-time-on-kiosk) |
| S33 | [Limited members](https://clockify.me/help/track-time-and-expenses/limited-users) |
| S34 | [Billing tracked time](https://clockify.me/help/track-time-and-expenses/tracking-billable-time) |
| S35 | [Time categorization & tags](https://clockify.me/help/track-time-and-expenses/categorizing-time-entries) |
| S36 | [Create projects & clients](https://clockify.me/help/projects/creating-projects) |
| S37 | [Manage people on projects](https://clockify.me/help/projects/managing-people-on-projects) |
| S38 | [Use tasks](https://clockify.me/help/projects/working-with-tasks) |
| S39 | [Track progress & estimates](https://clockify.me/help/projects/tracking-project-progress) |
| S40 | [Track budget & estimates](https://clockify.me/help/projects/project-budget) |
| S41 | [Set up project alerts](https://clockify.me/help/projects/alerts) |
| S42 | [Create & manage project templates](https://clockify.me/help/projects/project-templates) |
| S43 | [Understanding project estimates, budgets, and alerts](https://clockify.me/help/troubleshooting/project-issues/understanding-project-estimates) |
| S44 | [Set up project rates & estimates](https://clockify.me/help/projects/tracking-project-profitability) |
| S45 | [Format project note](https://clockify.me/help/projects/formatting-project-note) |
| S46 | [Overview of hourly rates](https://clockify.me/help/reports/hourly-rates) |
| S47 | [Historical rates](https://clockify.me/help/reports/historic-rates) |
| S48 | [Task rates](https://clockify.me/help/reports/task-rates) |
| S49 | [Cost rate](https://clockify.me/help/reports/labor-cost) |
| S50 | [The rate change won't apply to time entries](https://clockify.me/help/troubleshooting/rate-issues/rate-change-wont-apply) |
| S51 | [Set up multiple currencies](https://clockify.me/help/track-time-and-expenses/multiple-currencies) |
| S52 | [Assign currency to client](https://clockify.me/help/track-time-and-expenses/assign-currency-to-client) |
| S53 | [Track expenses](https://clockify.me/help/track-time-and-expenses/expenses) |
| S54 | [Create & manage invoices](https://clockify.me/help/projects/invoicing) |
| S55 | [Summary report](https://clockify.me/help/reports/summary-report) |
| S56 | [Detailed report](https://clockify.me/help/reports/detailed-report) |
| S57 | [Weekly report](https://clockify.me/help/reports/weekly-report) |
| S58 | [Share reports](https://clockify.me/help/reports/sharing-reports) |
| S59 | [Filter reports](https://clockify.me/help/reports/filtering-reports) |
| S60 | [Export reports](https://clockify.me/help/reports/exporting-reports) |
| S61 | [Attendance report](https://clockify.me/help/reports/attendance-overtime) |
| S62 | [Assignments report](https://clockify.me/help/reports/assignments-report) |
| S63 | [Expense report](https://clockify.me/help/reports/expense-report) |
| S64 | [Schedule report](https://clockify.me/help/reports/scheduled-reports) |
| S65 | [Dashboard](https://clockify.me/help/reports/dashboard) |
| S66 | [Hide entries & pages](https://clockify.me/help/administration/hide-time) |
| S67 | [Audit log](https://clockify.me/help/administration/audit-log) |
| S68 | [Groups](https://clockify.me/help/administration/user-groups) |
| S69 | [Targets & reminders](https://clockify.me/help/administration/targets-reminders) |
| S70 | [Custom fields](https://clockify.me/help/track-time-and-expenses/custom-fields) |
| S71 | [User fields](https://clockify.me/help/track-time-and-expenses/user-fields) |
| S72 | [Create & manage time off policy](https://clockify.me/help/track-time-and-expenses/create-manage-time-off-policy) |
| S73 | [Accrue time off](https://clockify.me/help/track-time-and-expenses/accrue-time-off) |
| S74 | [Approve time off](https://clockify.me/help/track-time-and-expenses/approve-time-off) |
| S75 | [Request time off](https://clockify.me/help/track-time-and-expenses/request-time-off) |
| S76 | [Track holidays & time off](https://clockify.me/help/track-time-and-expenses/track-holidays-time-off) |
| S77 | [Convert overtime to time off (TOIL)](https://clockify.me/help/track-time-and-expenses/convert-overtime-to-time-off-toil) |
| S78 | [Manage non-working days](https://clockify.me/help/track-time-and-expenses/manage-non-working-days) |
| S79 | [Time Off feature update](https://clockify.me/help/track-time-and-expenses/time-off-feature-update-what-changed-and-what-you-need-to-check) |
| S80 | [Schedule projects](https://clockify.me/help/projects/scheduling) |
| S81 | [Schedule team assignments](https://clockify.me/help/projects/schedule-team-assignments) |
| S82 | [Manage scheduled projects](https://clockify.me/help/projects/manage-scheduled-projects) |
| S83 | [Forecast project completion](https://clockify.me/help/projects/forecasting) |
| S84 | [Subscription plans](https://clockify.me/help/administration/subscription-plans) |
| S85 | [Updates to Clockify Free Plan](https://clockify.me/help/administration/updates-to-clockify-free-plan) |
| S86 | [API & webhook settings](https://clockify.me/help/administration/api-webhook-settings) |
| S87 | [Clockify API overview](https://clockify.me/help/getting-started/clockify-api-overview) |
| S88 | [Webhook and API limitations](https://clockify.me/help/getting-started/webhook-and-api-limitations) |
| S89 | [Time zone settings](https://clockify.me/help/track-time-and-expenses/time-zone-settings) |
| S90 | [Notifications in Clockify](https://clockify.me/help/track-time-and-expenses/notifications-in-clockify) |
| S91 | [Workspace in Clockify](https://clockify.me/help/track-time-and-expenses/workspaces) |
| S92 | [Bulk edit time entries for your team](https://clockify.me/help/getting-started/bulk-edit-time-entries-for-your-team) |
| S93 | [Clockify pricing page](https://clockify.me/pricing) |
| S94 | [Clockify API documentation (OpenAPI v1)](https://docs.clockify.me/) |
| S95 | [Clockify glossary](https://clockify.me/help/getting-started/clockify-glossary) |

[S1]: https://clockify.me/help/administration/user-roles-and-permissions/who-can-do-what
[S2]: https://clockify.me/help/administration/user-roles-and-permissions/manager-role
[S3]: https://clockify.me/help/administration/user-roles-and-permissions/admins
[S4]: https://clockify.me/help/administration/user-roles-and-permissions/regular-users
[S5]: https://clockify.me/help/getting-started/workspace-settings
[S6]: https://clockify.me/help/track-time-and-expenses/approval
[S7]: https://clockify.me/help/track-time-and-expenses/multi-level-approval
[S8]: https://clockify.me/help/track-time-and-expenses/submit-time-expenses-for-approval
[S9]: https://clockify.me/help/getting-started/approve-teams-time-entries
[S10]: https://clockify.me/help/track-time-and-expenses/manage-members-time
[S11]: https://clockify.me/help/track-time-and-expenses/lock-timesheets
[S12]: https://clockify.me/help/track-time-and-expenses/add-time-for-others
[S13]: https://clockify.me/help/troubleshooting/optimize-tracking/cant-edit-team-time
[S14]: https://clockify.me/help/troubleshooting/permissions/cant-edit-time
[S15]: https://clockify.me/help/getting-started/getting-started-as-admin-and-workspace-owner/edit-entries-for-workspace-members
[S16]: https://clockify.me/help/track-time-and-expenses/creating-a-time-entry
[S17]: https://clockify.me/help/track-time-and-expenses/adding-time-manually
[S18]: https://clockify.me/help/track-time-and-expenses/editing-time-entries
[S19]: https://clockify.me/help/track-time-and-expenses/timesheet-view
[S20]: https://clockify.me/help/track-time-and-expenses/calendar-view
[S21]: https://clockify.me/help/track-time-and-expenses/required-fields
[S22]: https://clockify.me/help/troubleshooting/permissions/overlapping-entries
[S23]: https://clockify.me/help/track-time-and-expenses/split-time-entries
[S24]: https://clockify.me/help/track-time-and-expenses/favorite-time-entry
[S25]: https://clockify.me/help/track-time-and-expenses/force-timer
[S26]: https://clockify.me/help/track-time-and-expenses/idle-detection-reminders
[S27]: https://clockify.me/help/track-time-and-expenses/auto-tracker
[S28]: https://clockify.me/help/track-time-and-expenses/duration-format
[S29]: https://clockify.me/help/track-time-and-expenses/time-rounding
[S30]: https://clockify.me/help/track-time-and-expenses/time-audit
[S31]: https://clockify.me/help/track-time-and-expenses/breaks-web
[S32]: https://clockify.me/help/track-time-and-expenses/track-time-on-kiosk
[S33]: https://clockify.me/help/track-time-and-expenses/limited-users
[S34]: https://clockify.me/help/track-time-and-expenses/tracking-billable-time
[S35]: https://clockify.me/help/track-time-and-expenses/categorizing-time-entries
[S36]: https://clockify.me/help/projects/creating-projects
[S37]: https://clockify.me/help/projects/managing-people-on-projects
[S38]: https://clockify.me/help/projects/working-with-tasks
[S39]: https://clockify.me/help/projects/tracking-project-progress
[S40]: https://clockify.me/help/projects/project-budget
[S41]: https://clockify.me/help/projects/alerts
[S42]: https://clockify.me/help/projects/project-templates
[S43]: https://clockify.me/help/troubleshooting/project-issues/understanding-project-estimates
[S44]: https://clockify.me/help/projects/tracking-project-profitability
[S45]: https://clockify.me/help/projects/formatting-project-note
[S46]: https://clockify.me/help/reports/hourly-rates
[S47]: https://clockify.me/help/reports/historic-rates
[S48]: https://clockify.me/help/reports/task-rates
[S49]: https://clockify.me/help/reports/labor-cost
[S50]: https://clockify.me/help/troubleshooting/rate-issues/rate-change-wont-apply
[S51]: https://clockify.me/help/track-time-and-expenses/multiple-currencies
[S52]: https://clockify.me/help/track-time-and-expenses/assign-currency-to-client
[S53]: https://clockify.me/help/track-time-and-expenses/expenses
[S54]: https://clockify.me/help/projects/invoicing
[S55]: https://clockify.me/help/reports/summary-report
[S56]: https://clockify.me/help/reports/detailed-report
[S57]: https://clockify.me/help/reports/weekly-report
[S58]: https://clockify.me/help/reports/sharing-reports
[S59]: https://clockify.me/help/reports/filtering-reports
[S60]: https://clockify.me/help/reports/exporting-reports
[S61]: https://clockify.me/help/reports/attendance-overtime
[S62]: https://clockify.me/help/reports/assignments-report
[S63]: https://clockify.me/help/reports/expense-report
[S64]: https://clockify.me/help/reports/scheduled-reports
[S65]: https://clockify.me/help/reports/dashboard
[S66]: https://clockify.me/help/administration/hide-time
[S67]: https://clockify.me/help/administration/audit-log
[S68]: https://clockify.me/help/administration/user-groups
[S69]: https://clockify.me/help/administration/targets-reminders
[S70]: https://clockify.me/help/track-time-and-expenses/custom-fields
[S71]: https://clockify.me/help/track-time-and-expenses/user-fields
[S72]: https://clockify.me/help/track-time-and-expenses/create-manage-time-off-policy
[S73]: https://clockify.me/help/track-time-and-expenses/accrue-time-off
[S74]: https://clockify.me/help/track-time-and-expenses/approve-time-off
[S75]: https://clockify.me/help/track-time-and-expenses/request-time-off
[S76]: https://clockify.me/help/track-time-and-expenses/track-holidays-time-off
[S77]: https://clockify.me/help/track-time-and-expenses/convert-overtime-to-time-off-toil
[S78]: https://clockify.me/help/track-time-and-expenses/manage-non-working-days
[S79]: https://clockify.me/help/track-time-and-expenses/time-off-feature-update-what-changed-and-what-you-need-to-check
[S80]: https://clockify.me/help/projects/scheduling
[S81]: https://clockify.me/help/projects/schedule-team-assignments
[S82]: https://clockify.me/help/projects/manage-scheduled-projects
[S83]: https://clockify.me/help/projects/forecasting
[S84]: https://clockify.me/help/administration/subscription-plans
[S85]: https://clockify.me/help/administration/updates-to-clockify-free-plan
[S86]: https://clockify.me/help/administration/api-webhook-settings
[S87]: https://clockify.me/help/getting-started/clockify-api-overview
[S88]: https://clockify.me/help/getting-started/webhook-and-api-limitations
[S89]: https://clockify.me/help/track-time-and-expenses/time-zone-settings
[S90]: https://clockify.me/help/track-time-and-expenses/notifications-in-clockify
[S91]: https://clockify.me/help/track-time-and-expenses/workspaces
[S92]: https://clockify.me/help/getting-started/bulk-edit-time-entries-for-your-team
[S93]: https://clockify.me/pricing
[S94]: https://docs.clockify.me/
[S95]: https://clockify.me/help/getting-started/clockify-glossary
