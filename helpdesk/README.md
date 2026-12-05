# DeskPilot: AI IT Helpdesk Ticket Triage

## 1. Overview

DeskPilot is a sample IT Helpdesk website made with HTML, CSS and JavaScript only. An employee describes an IT problem, and DeskPilot reads the text with keyword rules, then replies in a chat-style conversation with the category, the priority (and why), the support team and a suggested first reply. There is no backend, database or API.

## 2. How to open it

Unzip the folder and double-click `index.html`. No server or installation is needed.

## 3. Pages

| File | What it does |
|------|--------------|
| `index.html` | Overview page: intro, a live "Ask the desk" chat preview, ticket totals, latest tickets and a short explanation. |
| `raise-ticket.html` | Ticket form (name, email, description) with validation. DeskPilot's answer appears as chat bubbles beside the form. |
| `tickets.html` | Table of 12 sample tickets plus your own, with a Table / Board switch, search, category and priority filters, and a dashboard (ring chart and column chart). |
| `help.html` | Quick answers (FAQ) and a Rulebook tab listing every keyword, team and priority level. |
| `css/style.css` | The single stylesheet (light and dark modes, sidebar layout that becomes a bottom tab bar on phones). |
| `js/app.js` | All logic: rules, `classify()`, `getPriority()`, validation, localStorage and page code. |

## 4. How the rules work

- **Category and team:** `classify(text)` tidies the ticket (lower-case, punctuation removed, common typos fixed) and checks the categories in a fixed order: Security, Login / Account, Hardware / Laptop, Software Access / Installation, Network / Internet / VPN, Email / Collaboration. The first category with a matching keyword wins and supplies the team and the suggested reply. Security is first, so "suspicious link in an email" is Security, not Email. If nothing matches, the category is Other and the team is Service Desk (Level 1).
- **Priority:** `getPriority(text)` checks P1 words, then P2, P3 and P4, and stops at the first match. With no match the ticket is P3. The reason names the word that matched, for example: *P1 because the ticket says 'nobody'*.
- **Matching:** each keyword is turned into a regular expression once when the page loads. Keywords match at the start of a word ("crash" finds "crashes"). Keywords of three letters or fewer must match the whole word, so "app" does not match "approved".
- **Storage:** tickets raised on the form are saved with `localStorage` and listed first on the Tickets page, marked "yours".

All 12 sample tickets were checked against the rules and each gets the expected category, priority and team.

## 5. Requirements covered

| ID | Requirement | Built |
|----|-------------|-------|
| FR-1 | Home page with navigation to every page | Yes |
| FR-2 | Raise a Ticket form with name, email, description and Submit | Yes |
| FR-3 | Validation for empty fields, invalid email, short description | Yes |
| FR-4 | Category from JavaScript keyword rules | Yes |
| FR-5 | Priority P1-P4 with a one-line reason | Yes |
| FR-6 | Support team shown | Yes |
| FR-7 | Suggested first reply shown | Yes |
| FR-8 | Tickets table (12 samples) with colour-coded priority badges | Yes |
| FR-9 | Responsive on phone and laptop | Yes |
| FR-10 | Search and filter by category or priority (Bonus) | Yes |
| FR-11 | Save tickets with localStorage (Bonus) | Yes |
| FR-12 | Dashboard: ring chart by priority, column chart by category (Bonus) | Yes |
| FR-13 | Help / FAQ page and dark mode switch (Bonus) | Yes |

## 6. Screenshots

**Overview with chat preview**

![Overview](screenshots/1-home.png)

**Form validation**

![Validation](screenshots/2-form-validation.png)

**Chat reply after submitting**

![Chat reply](screenshots/3-chat-result.png)

**Tickets table and dashboard**

![Tickets table](screenshots/4-tickets-table.png)

**Board view**

![Board view](screenshots/5-tickets-board.png)

**Help page in dark mode**

![Help dark mode](screenshots/6-help-dark.png)

**Phone layout**

![Phone layout](screenshots/7-mobile-tickets.png)

## Limitations

- The "AI" is a set of keyword rules, not a machine-learning model. Tickets with none of the keywords go to Other, and unusual wording can be sorted wrongly.
- Tickets are saved only in the browser that submitted them. Clearing browser data removes them.
- Typo repair covers a short list of common mistakes only.
- Some browsers limit `localStorage` for files opened from disk. The site still works, and the chat tells you if a ticket could not be saved.
- Nothing is sent to a real helpdesk. All names and tickets are made up for practice.
