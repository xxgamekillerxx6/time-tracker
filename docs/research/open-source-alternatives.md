# Open-source alternatives (researched 2026-11-30)

The office used Clockify, then moved to Redmine, and people complain about Redmine.
Before building anything, check whether an existing open-source tool already solves it.

## The short list

| Tool | Stack | License | Self-host | Notes |
|---|---|---|---|---|
| **solidtime** | Laravel (PHP) + Vue | AGPL-3.0 | Docker image `solidtime/solidtime` | The closest to Clockify. Modern UI, projects/tasks/clients, billable rates, orgs + roles, **imports from Clockify and Toggl**. Invoicing is only in the paid on-prem tier. |
| **Kimai** | Symfony (PHP) | AGPL-3.0 | Docker | Around since 2006, mature, every feature free when self-hosted, unlimited users, invoices. UI feels older. |
| **TimeTracker** (DRYTRIX) | Flask (Python) + Postgres | GPL-3.0 | Docker (`ghcr.io/drytrix/timetracker`) | Unlimited users, built-in invoicing (PDF + Peppol e-invoicing), Kanban boards, expenses and mileage, **imports Toggl/Clockify CSV**. Younger project with a smaller community. |
| **Redmine** (current) | Ruby on Rails | GPL-2.0 | — | A project-management tool with time logging added on. That's why it feels clunky: there's no running timer and the forms are slow for daily logging. |
| TimeTagger | Python | GPL-3.0 | Docker | Tag-based personal tracker. Better for individuals than for teams. |
| Traggo | Go | GPL-3.0 | Docker | Tag-based, minimal. |
| ActivityWatch | Python/Rust | MPL-2.0 | Desktop | Records app/window usage automatically. Answers a different problem. |
| Cattr | — | SSPL | Docker | Has desktop clients, but the SSPL license is restrictive. |

## Hosted (SaaS) tools with free plans

These need no server, but the data lives on the vendor's servers, and most free plans cap the
number of users. Free-plan limits as of November 2026:

| Tool | Free plan | Good at | Catch |
|---|---|---|---|
| **Jibble** | Unlimited users | Clock-in/out from mobile and web, attendance, GPS verification, basic timesheets | Built around attendance, not project billing. Weak on clients, rates and invoices. |
| **Toggl Track** | 3 users for new sign-ups after the Toggl 2.0 rebrand (classic Track was 5) | Clean UI, calendar view, tags, billable flags, visual reports | No billable rates, budgets or team permissions on free. Every user is paid once you upgrade. |
| **Connecteam** | Up to 10 users | Shift scheduling plus basic time clock for small teams | Over 10 people means a paid plan. |
| **Tickin** | Up to 10 employees | Clock in/out from Slack or Teams, attendance, leave, payroll | No desktop app (idle/activity tracking) on free. Paid above 10. |
| **Harvest** | 1 seat, 2 projects | Time tracking tied to invoicing | Only for solo freelancers. |
| **Clockify** (what the office used) | Up to 5 users (it used to be unlimited) | Full timer, projects, reports | Advanced features (approvals, rates per user, audit) are paid. |

For an office of more than 10 people, only Jibble (attendance-focused) stays free. The self-hosted
tools above are free at any size. Full details on how Clockify works: [clockify.md](clockify.md).

## Recommendation for the office

If the goal is only to stop the complaints, **solidtime** is the answer. It's self-hosted
with Docker and imports Clockify data, so the office gets a Clockify-like UX back.
Kimai is the safe, mature fallback. **TimeTracker** (DRYTRIX) is worth a look if invoicing and
Kanban in one tool matter more than maturity.

## Why we build our own anyway

This repo is a learning project: full stack plus DevOps, touching every part of the system.
Studying solidtime is still useful. Read its data model (organizations, members, projects,
tasks, time entries, a running timer) and copy the *ideas*, not the code. Its code is
AGPL, and copying it would force this repo to be AGPL too.

What our MVP takes from these tools:

- A one-click **running timer**. This is the #1 thing Redmine is missing.
- **Manual entries** for forgotten time.
- A **weekly timesheet** view.
- **Projects and clients**, plus **reports** (hours per project/person/week) and a **CSV export**.
- Later: **import from Redmine/Clockify** so people keep their history.

## Sources

- solidtime on GitHub: https://github.com/solidtime-io/solidtime
- solidtime on-prem pricing (paid invoicing tier): https://www.solidtime.io/pricing/on-premise
- solidtime Docker image: https://hub.docker.com/r/solidtime/solidtime
- Kimai: https://www.kimai.org/en/open-source-time-tracker
- Kimai overview: https://openalternative.co/kimai
- Clockify pricing (Free plan: up to 5 users): https://clockify.me/pricing
- Clockify open-source alternatives: https://alternativeto.net/software/clockify/?license=opensource
- 2026 comparison: https://www.chronoid.app/blog/open-source-time-tracking-software
- TimeTracker (DRYTRIX): https://github.com/DRYTRIX/TimeTracker and https://timetracker.drytrix.com/
- Tickin free plan: https://tickin.pro/
- Free-tier comparison (Tickin's own blog, may be biased): https://tickin.pro/blog/best-free-time-tracking-tools
- Toggl free plan change: https://hackingdemand.com/blog/toggl-2-0-what-happened-to-toggl-track
- Toggl Track free plan limits: https://softwarespick.com/software/freelance-tools/toggl-track-free-plan-limits/
