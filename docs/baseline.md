# Migration baseline · 13 December 2026

The [original static app](https://github.com/cngei/avventure-tecniche-app/tree/52c0cefbc72ec715db94148d40dc51a811bfe3c6) used Supabase for authentication, PostgreSQL, RPCs and a private crew photo bucket. The reference inventory used GET requests to inspect exposed schemas, bucket names and selected data shapes. It found 21 tables, two views, 14 RPCs, three contexts, 24 courses, 57 specialities, ten Markdown documents and five profiles covering all access states. There were no crew profile rows at inspection time. That does not establish that the storage bucket was empty. No production snapshot or user roster is checked in.

## Upstream comparison · 15 December 2026

The [40 commits since the fork](https://github.com/BartolomeiLuca/avventure-tecniche-app/compare/52c0cefbc72ec715db94148d40dc51a811bfe3c6...d1ccd0cfd724237aa2b3c73a6ae283f060307c62) are the reference for the SvelteKit implementation. This includes the six delivery stages, specialty selection, level questions, planning requirements, Word export, enrollment adjustments, dashboard, meetings, calendar and role menus. Keycloak handles identity and recovery. The static frontend is available in Git history.

Migration `0002_course_review` adds `specialita_suggerite`, one-time candidate lists, enrollment, time blocks, reflection length and planning requirements. It creates missing review records for previously delivered abstracts and preserves existing review outcomes. Migration `0004_sample_catalogue` supplies the 24 sample courses and budgets, three specialties, five exercises and three guides. Calendar, meeting and camp data remain separate.

## Access and journeys

| State | Read | Change |
| --- | --- | --- |
| Anonymous | Login and health probes | Start a Keycloak login |
| Pending | Own contact details and course availability | Complete profile, request approval or claim one free course |
| Maestro | Shared map, approved crew directory, guides, meetings, PO, other course abstracts and own course workspace | Own abstract, staff, moments, materials, safety plans, submissions, questions and votes |
| Ambito | Shared resources, reporting, plans and questions for assigned context | Reply to open questions in scope or escalate them, vote, review submissions |
| Settore | All courses, reports, questions and profile administration list | Own contact details and crew card |
| Admin | All resources and reports | Roles, revocation, enrollment, instance counts, review and reopening, question replies, escalation and voting |

All approved users can update their own crew card, contact details and photo. The original course editor explicitly restricts content writes to the assigned Maestro. A revoked profile needs a fresh admin decision. It cannot immediately reclaim a course. The database serializes changes and enforces a single approved Maestro per course. Since migration `0003_keycloak_admin`, the Keycloak realm role `ADMIN_AT27` grants admin access at sign-in. The old email allowlist grants no permissions.

## Legacy functions

| Legacy surface | Replacement |
| --- | --- |
| `profilo_completa`, `profilo_aggiorna`, `profilo_prendi_corso`, `corsi_liberi` | Profile forms and server-side eligibility checks in profiles.ts and dashboard.ts |
| `profilo_approva`, `profilo_revoca` | Admin actions, permission recheck, session invalidation and release of course ownership |
| `arcipelago`, `v_cruscotto` | Dashboard progress derived from the six stamps, approved assignments and staffing |
| `equipaggio` | Approved profiles joined to biographies and authorized photo downloads |
| `po_collegamenti` | Catalogue specialties plus one primary proof and up to two ordered linked specialties |
| `corso_scegli_principale` | The assigned Maestro can confirm a listed candidate once. A change clears incompatible proof data. |
| `corso_imposta_istanze`, `corso_imposta_iscritti` | Admin sets 1–16 instances and an optional participant count. Staff totals and budgets update in the same transaction. |
| `domanda_rispondi`, `domanda_sali` | Transactional responses and escalation with a weekday maintenance job |
| `v_materiali_totali` | Quantity times rounded-up attendance or patrols, times instances and days. Reusable items count once per instance. Costs drive the budget. |
| `consegna`, `consegna_esito`, `consegna_riapri` | Course row lock, server-side readiness checks, revision note, resubmission counter, scoped approvals and admin reopening. The team stamp is derived from confirmed staff. |

## Rules to confirm against the original database

The public client calls RPCs without exposing their implementation. For equal allocation, daily attendance is divided by the number of base instances. Explicit enrollment is divided by course days and actual instances. Attendance per instance and the proportional patrol estimate use one decimal. The budget multiplies that attendance by instances, days and the course rate. Each instance requires two Capi Corso and, when configured, two Capi Reparto. External staffing covers the remaining adult ratio, rounded up per instance. Compare against representative staging examples before cutover.

The six stamps follow the 2027 calendar. The OdP test opens on 9 April in Rome after approval of the complete plan. Final submission freezes edits immediately. A reviewer can request a revision while the freeze awaits confirmation. After confirmation an admin can reopen it with a reason. The optional review reminder is sent once after five calendar days. The upstream client does not specify a reminder interval.

## Staging acceptance

- Obtain source DDL and compare the inferred constraints, identity rules, triggers, RLS, reporting scope and scheduled tasks. The API key does not supply a direct PostgreSQL connection or expose function bodies.
- Test real Keycloak claims, first-login matching, sign-out and expiry with the CNGEI staging client. Check each profile against the roster before any email-based link is allowed. A local API session expires after eight hours or on logout or role change. There is no back-channel Keycloak logout integration.
- Check the eight abstract criteria, secondary PO links, six stamps, timetables, staffing changes, jolly calculations and material estimates with a Maestro and a context lead. Confirm the weekday calculation and optional recipients. Voting was requested by the guide and uses a new table.
- Compare mobile and desktop screens with the current site. The replacement keeps the brand, map, terminology and principal workflows. Navigation uses query strings, contextual guidance opens as documents, and some editors have explicit save buttons. Playwright captures the replacement with synthetic data. Authenticated visual parity with the original deployment still requires representative users.
