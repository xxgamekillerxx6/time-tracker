# Open-source alternatives (researched 2026-11-30)

The office used Clockify, then moved to Redmine, and people complain about Redmine.
Before building anything, check whether an existing open-source tool already solves it.

## The short list

| Tool | Stack | License | Self-host | Notes |
|---|---|---|---|---|
| **solidtime** | Laravel (PHP) + Vue | AGPL-3.0 | Docker image `solidtime/solidtime` | The closest to Clockify. Modern UI, projects/tasks/clients, billable rates, orgs + roles, **imports from Clockify and Toggl**. Invoicing is only in the paid on-prem tier. |
| **Kimai** | Symfony (PHP) | AGPL-3.0 | Docker | Around since 2006, mature, every feature free when self-hosted, unlimited users, invoices. UI feels older. |
| **Redmine** (current) | Ruby on Rails | GPL-2.0 | — | A project-management tool with time logging added on. That's why it feels clunky: there's no running timer and the forms are slow for daily logging. |
| TimeTagger | Python | GPL-3.0 | Docker | Tag-based personal tracker. Better for individuals than for teams. |
| Traggo | Go | GPL-3.0 | Docker | Tag-based, minimal. |
| ActivityWatch | Python/Rust | MPL-2.0 | Desktop | Records app/window usage automatically. Answers a different problem. |
| Cattr | — | SSPL | Docker | Has desktop clients, but the SSPL license is restrictive. |

## Recommendation for the office

If the goal is only to stop the complaints, **solidtime** is the answer. It's self-hosted
with Docker and imports Clockify data, so the office gets a Clockify-like UX back.
Kimai is the safe, mature fallback.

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
- Clockify open-source alternatives: https://alternativeto.net/software/clockify/?license=opensource
- 2026 comparison: https://www.chronoid.app/blog/open-source-time-tracking-software
