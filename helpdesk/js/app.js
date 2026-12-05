/* ===============================================================
   DeskPilot - IT Helpdesk Ticket Triage
   All logic for every page lives in this one file.

   Parts
     A. Data      keyword rules, teams, replies, sample tickets
     B. Engine    classify() and getPriority()
     C. Storage   validation + localStorage
     D. Helpers   small DOM builders
     E. Pages     home, raise ticket, tickets, help
     F. Start     picks the right page code to run
   =============================================================== */
(function () {
  "use strict";

  /* ============================ A. DATA ============================ */

  const KEYS = {
    tickets: "deskpilot.tickets",
    theme: "deskpilot.theme",
    draft: "deskpilot.draft"
  };
  const MIN_LENGTH = 15;

  // Order matters. The first category with a keyword hit wins,
  // so Security sits on top ("suspicious link in an email" is Security).
  const CATEGORIES = [
    {
      name: "Security", short: "Security", team: "Security Team",
      keywords: ["virus", "phishing", "hacked", "suspicious", "malware", "lost laptop"],
      reply: "Please stop using the device and do not click anything else. Disconnect from Wi-Fi; the security team will call you shortly."
    },
    {
      name: "Login / Account", short: "Login", team: "Identity & Access Team",
      keywords: ["password", "login", "log in", "locked", "otp", "sign in", "account"],
      reply: "Try the self-service password reset first. If you are still locked out, we will unlock your account for you."
    },
    {
      name: "Hardware / Laptop", short: "Hardware", team: "Desktop Support Team",
      keywords: ["laptop", "screen", "battery", "keyboard", "mouse", "printer", "charger", "monitor"],
      reply: "Check the power cable and charger first. If the device still does not respond, a technician will come to your desk."
    },
    {
      name: "Software Access / Installation", short: "Software", team: "Application Support Team",
      keywords: ["install", "access", "licence", "software", "excel", "application", "app", "crash"],
      reply: "Restart the application and check for updates. For new access or installs, we will confirm the approval and set it up."
    },
    {
      name: "Network / Internet / VPN", short: "Network", team: "Network Team",
      keywords: ["wifi", "wi-fi", "internet", "vpn", "network", "connect", "shared drive"],
      reply: "Restart your router or reconnect to the VPN. If you are still offline, the network team will investigate."
    },
    {
      name: "Email / Collaboration", short: "Email", team: "Messaging Team",
      keywords: ["email", "mail", "outlook", "gmail", "teams", "meet", "mailbox"],
      reply: "Close and reopen your mail or Teams app, then check again. If it keeps happening, the messaging team will review your mailbox."
    }
  ];

  // Used when nothing matches.
  const OTHER = {
    name: "Other", short: "Other", team: "Service Desk (Level 1)", keywords: [],
    reply: "Thanks for reaching out. Our service desk will review your ticket and reply soon."
  };

  // Checked P1 first, then P2, P3, P4. No match at all means P3.
  const PRIORITIES = [
    { code: "P1", label: "Critical", meaning: "Many people blocked, or a security risk",
      keywords: ["everyone", "all users", "whole team", "nobody", "server down", "virus", "hacked", "suspicious", "phishing"] },
    { code: "P2", label: "High", meaning: "One person can't work at all",
      keywords: ["can't", "cant", "cannot", "not working", "won't turn on", "not switching on", "urgent", "deadline", "locked"] },
    { code: "P3", label: "Medium", meaning: "Slower work, but a workaround exists",
      keywords: ["slow", "sometimes", "keeps disconnecting", "not syncing", "error", "crash"] },
    { code: "P4", label: "Low", meaning: "A request or question, nothing broken",
      keywords: ["please install", "request", "access to", "how do i", "new"] }
  ];
  const DEFAULT_PRIORITY = { code: "P3", label: "Medium" };

  // Spelling mistakes that are fixed before matching.
  const TYPOS = {
    pasword: "password", passwrd: "password", paswrd: "password",
    labtop: "laptop", lapto: "laptop",
    emial: "email", eamil: "email",
    internt: "internet", intrnet: "internet",
    license: "licence", wont: "won't"
  };

  // 10 tickets from the guidelines (made-up people) + 2 extra test tickets.
  const SAMPLES = [
    { id: "T001", name: "Aarav",   email: "aarav@example.com",   text: "I forgot my password and now my account is locked after 3 tries", category: "Login / Account",                priority: "P2", team: "Identity & Access Team" },
    { id: "T002", name: "Meera",   email: "meera@example.com",   text: "laptop not switching on since morning, urgent submission today",  category: "Hardware / Laptop",              priority: "P2", team: "Desktop Support Team" },
    { id: "T003", name: "Rohan",   email: "rohan@example.com",   text: "Please give me access to Power BI, my manager approved it",       category: "Software Access / Installation", priority: "P4", team: "Application Support Team" },
    { id: "T004", name: "Ishita",  email: "ishita@example.com",  text: "Nobody on the 3rd floor can connect to wifi",                     category: "Network / Internet / VPN",       priority: "P1", team: "Network Team" },
    { id: "T005", name: "Vikram",  email: "vikram@example.com",  text: "VPN keeps disconnecting every 10 min when I work from home",      category: "Network / Internet / VPN",       priority: "P3", team: "Network Team" },
    { id: "T006", name: "Nisha",   email: "nisha@example.com",   text: "I clicked a suspicious link in an email, now my browser is acting weird", category: "Security",               priority: "P1", team: "Security Team" },
    { id: "T007", name: "Karthik", email: "karthik@example.com", text: "Outlook not syncing new mails, old ones show fine",               category: "Email / Collaboration",          priority: "P3", team: "Messaging Team" },
    { id: "T008", name: "Pooja",   email: "pooja@example.com",   text: "Excel crashes every time I open the big sales file",              category: "Software Access / Installation", priority: "P3", team: "Application Support Team" },
    { id: "T009", name: "Sandeep", email: "sandeep@example.com", text: "OTP for login is not coming to my phone, cant access anything",   category: "Login / Account",                priority: "P2", team: "Identity & Access Team" },
    { id: "T010", name: "Tara",    email: "tara@example.com",    text: "Can I get a new mouse for my desk?",                              category: "Hardware / Laptop",              priority: "P4", team: "Desktop Support Team" },
    { id: "T011", name: "Naveen",  email: "naveen@example.com",  text: "I need a parking pass for the new office building",               category: "Other",                          priority: "P4", team: "Service Desk (Level 1)" },
    { id: "T012", name: "Divya",   email: "divya@example.com",   text: "Everyone in finance sees a server down message on the shared drive", category: "Network / Internet / VPN",    priority: "P1", team: "Network Team" }
  ];

  /* ============================ B. ENGINE ============================ */

  function escapeRegex(word) {
    return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Turn each keyword into a ready-made regular expression once, up front.
  // A keyword matches at the start of a word ("crash" finds "crashes");
  // keywords of 3 letters or fewer must match the whole word ("app" skips "approved").
  function compile(words) {
    return words.map(word => ({
      word: word,
      pattern: new RegExp("(?:^|[^a-z0-9])" + escapeRegex(word) + (word.length <= 3 ? "(?![a-z0-9])" : ""))
    }));
  }
  CATEGORIES.forEach(c => { c.matchers = compile(c.keywords); });
  PRIORITIES.forEach(p => { p.matchers = compile(p.keywords); });

  // Lower-case, drop punctuation (but keep ' and -), and repair typos.
  function tidy(text) {
    return String(text)
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\blog-in\b/g, "login")
      .replace(/\bwi fi\b/g, "wifi")
      .replace(/[^a-z0-9'\- ]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map(token => TYPOS[token] || token)
      .join(" ");
  }

  function firstHit(text, matchers) {
    const found = matchers.find(m => m.pattern.test(text));
    return found ? found.word : null;
  }

  // Picks the category (and so the team and reply) for a ticket.
  function classify(text) {
    const clean = tidy(text);
    for (const category of CATEGORIES) {
      const hit = firstHit(clean, category.matchers);
      if (hit) return { ...category, hit: hit };
    }
    return { ...OTHER, hit: null };
  }

  // Picks the priority and explains why in one line.
  function getPriority(text) {
    const clean = tidy(text);
    for (const level of PRIORITIES) {
      const hit = firstHit(clean, level.matchers);
      if (hit) {
        return {
          code: level.code,
          label: level.label,
          reason: level.code + " because the ticket says \u2018" + hit + "\u2019 (" + level.meaning.toLowerCase() + ")"
        };
      }
    }
    return {
      code: DEFAULT_PRIORITY.code,
      label: DEFAULT_PRIORITY.label,
      reason: "P3 because no urgent or request words were found, so it counts as medium"
    };
  }

  // Runs both rule sets and returns one result object.
  function analyse(text) {
    const c = classify(text);
    const p = getPriority(text);
    return { category: c.name, team: c.team, reply: c.reply, priority: p.code, priorityLabel: p.label, reason: p.reason };
  }

  /* ============================ C. STORAGE ============================ */

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Returns { fieldId: "message" } for every problem. An empty object means the form is fine.
  function validate(values) {
    const problems = {};
    const name = values.name.trim();
    const email = values.email.trim();
    const text = values.text.trim();

    if (!name) problems.name = "Please tell us your name.";
    else if (name.length < 2) problems.name = "A name needs at least 2 letters.";

    if (!email) problems.email = "Please enter your email address.";
    else if (!EMAIL_RE.test(email)) problems.email = "That email looks incomplete. Try something like name@company.com.";

    if (!text) problems.text = "Please describe what went wrong.";
    else if (text.length < MIN_LENGTH) problems.text = "Tell us a bit more: " + MIN_LENGTH + " characters or more (you have " + text.length + ").";

    return problems;
  }

  // localStorage can fail in some browsers or modes, so every access is wrapped.
  function readTickets() {
    try {
      const data = JSON.parse(localStorage.getItem(KEYS.tickets));
      return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
  }

  function writeTickets(list) {
    try { localStorage.setItem(KEYS.tickets, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  // Newest submitted tickets first, then the samples.
  function allTickets() {
    const mine = readTickets().map(t => ({ ...t, mine: true })).reverse();
    return mine.concat(SAMPLES);
  }

  function nextId() {
    return "T" + String(SAMPLES.length + readTickets().length + 1).padStart(3, "0");
  }

  /* ============================ D. HELPERS ============================ */

  const $ = (selector, root) => (root || document).querySelector(selector);

  // Build an element. Text is added with textContent, so it can never inject HTML.
  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function levelOf(code) {
    return PRIORITIES.find(p => p.code === code) || DEFAULT_PRIORITY;
  }

  function pill(code) {
    return make("span", "pill pill-" + code.toLowerCase(), code + " \u00B7 " + levelOf(code).label);
  }

  function shortName(categoryName) {
    const match = CATEGORIES.concat(OTHER).find(c => c.name === categoryName);
    return match ? match.short : categoryName;
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // One chat bubble. role is "user" or "bot".
  function bubble(role, ...contents) {
    const row = make("div", "msg msg-" + role);
    const body = make("div", "msg-body");
    contents.forEach(item => body.append(item));
    row.append(body);
    return row;
  }

  // A small "label: value" line used inside bot bubbles.
  function labelled(label, value) {
    const line = make("p", "msg-line");
    line.append(make("span", "msg-label", label));
    line.append(value instanceof Node ? value : make("strong", null, value));
    return line;
  }

  /* ---- Theme and navigation (every page) ---- */

  function setMode(mode) {
    document.documentElement.setAttribute("data-mode", mode);
    const button = $("#modeToggle");
    if (button) {
      button.setAttribute("aria-pressed", String(mode === "dark"));
      button.textContent = mode === "dark" ? "Switch to light" : "Switch to dark";
    }
  }

  function initChrome() {
    let mode = "light";
    try {
      mode = localStorage.getItem(KEYS.theme) ||
        (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    } catch (e) { /* stay light */ }
    setMode(mode);

    const button = $("#modeToggle");
    if (button) {
      button.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-mode") === "dark" ? "light" : "dark";
        setMode(next);
        try { localStorage.setItem(KEYS.theme, next); } catch (e) { /* ignore */ }
      });
    }

    const here = document.body.dataset.page;
    document.querySelectorAll("[data-nav]").forEach(link => {
      if (link.dataset.nav === here) link.setAttribute("aria-current", "page");
    });
  }

  /* ============================ E. PAGES ============================ */

  /* ---------- Home ---------- */

  function renderStats(tickets) {
    const box = $("#statStrip");
    if (!box) return;
    const urgent = tickets.filter(t => t.priority === "P1").length;
    const high = tickets.filter(t => t.priority === "P2").length;
    const teams = new Set(tickets.map(t => t.team)).size;
    const items = [
      ["Tickets logged", tickets.length],
      ["Critical (P1)", urgent],
      ["High (P2)", high],
      ["Teams involved", teams]
    ];
    box.replaceChildren();
    items.forEach(([label, value]) => {
      const cell = make("div", "stat");
      cell.append(make("span", "stat-value", String(value)), make("span", "stat-label", label));
      box.append(cell);
    });
  }

  function renderLatest(tickets) {
    const list = $("#latestList");
    if (!list) return;
    list.replaceChildren();
    tickets.slice(0, 5).forEach(t => {
      const item = make("li", "latest-item");
      const text = make("div", "latest-text");
      text.append(make("span", "latest-id", t.id + " \u00B7 " + t.name), make("span", "latest-title", t.text));
      item.append(text, pill(t.priority));
      list.append(item);
    });
  }

  function initHome() {
    const all = allTickets();
    renderStats(all);
    renderLatest(all);

    const form = $("#demoForm");
    const input = $("#demoInput");
    const log = $("#demoLog");
    if (!form) return;

    form.addEventListener("submit", event => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }

      const result = analyse(text);
      log.replaceChildren();
      log.append(bubble("user", make("p", null, text)));

      const answer = bubble("bot",
        labelled("Category", result.category),
        labelled("Priority", pill(result.priority)),
        labelled("Team", result.team));
      const raise = make("a", "btn btn-small", "Raise this as a ticket");
      raise.href = "raise-ticket.html";
      raise.addEventListener("click", () => {
        try { sessionStorage.setItem(KEYS.draft, text); } catch (e) { /* ignore */ }
      });
      answer.querySelector(".msg-body").append(raise);
      log.append(answer);
      input.value = "";
    });
  }

  /* ---------- Raise Ticket (chat style) ---------- */

  const FIELDS = ["name", "email", "text"];

  function showProblems(problems) {
    FIELDS.forEach(id => {
      const field = document.getElementById(id);
      const note = document.getElementById(id + "-error");
      const message = problems[id] || "";
      note.textContent = message;
      note.hidden = !message;
      if (message) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    });
  }

  function typingBubble() {
    const dots = make("span", "typing");
    dots.append(make("i"), make("i"), make("i"));
    const row = bubble("bot", dots);
    row.setAttribute("aria-label", "Assistant is typing");
    return row;
  }

  // Bot answers one bubble at a time, with a short typing pause in between.
  async function playAnswer(thread, ticket) {
    const first = ticket.name.split(" ")[0];
    const steps = [
      [make("p", null, "Thanks, " + first + ". I have logged this as ticket " + ticket.id + ".")],
      [labelled("Category", ticket.category), labelled("Support team", ticket.team)],
      [labelled("Priority", pill(ticket.priority)), make("p", "msg-note", ticket.reason)],
      [make("p", "msg-label", "Suggested first reply"), make("p", "msg-quote", ticket.reply)]
    ];
    const pause = reducedMotion() ? 0 : 650;

    for (const parts of steps) {
      const typing = typingBubble();
      thread.append(typing);
      thread.scrollTop = thread.scrollHeight;
      await wait(pause);
      typing.remove();
      thread.append(bubble("bot", ...parts));
      thread.scrollTop = thread.scrollHeight;
    }
  }

  function initRaise() {
    const form = $("#ticketForm");
    const thread = $("#thread");
    const counter = $("#charCount");
    const area = $("#text");
    const send = $("#sendButton");
    if (!form) return;

    // A message typed on the home page arrives here as a draft.
    try {
      const draft = sessionStorage.getItem(KEYS.draft);
      if (draft) { area.value = draft; sessionStorage.removeItem(KEYS.draft); }
    } catch (e) { /* ignore */ }

    function updateCounter() {
      counter.textContent = area.value.trim().length + " of " + MIN_LENGTH + " characters needed";
    }
    area.addEventListener("input", updateCounter);
    updateCounter();

    FIELDS.forEach(id => {
      document.getElementById(id).addEventListener("input", () => {
        document.getElementById(id + "-error").hidden = true;
        document.getElementById(id).removeAttribute("aria-invalid");
      });
    });

    document.querySelectorAll("[data-sample]").forEach(button => {
      button.addEventListener("click", () => {
        area.value = button.dataset.sample;
        updateCounter();
        area.focus();
      });
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const values = { name: form.name.value, email: form.email.value, text: form.text.value };
      const problems = validate(values);
      showProblems(problems);

      const firstBad = FIELDS.find(id => problems[id]);
      if (firstBad) { document.getElementById(firstBad).focus(); return; }

      const result = analyse(values.text);
      const ticket = {
        id: nextId(),
        name: values.name.trim(),
        email: values.email.trim(),
        text: values.text.trim(),
        category: result.category,
        priority: result.priority,
        reason: result.reason,
        team: result.team,
        reply: result.reply
      };

      const list = readTickets();
      list.push(ticket);
      const saved = writeTickets(list);

      form.reset();
      updateCounter();
      send.disabled = true;

      thread.append(bubble("user", make("p", null, ticket.text)));
      thread.scrollTop = thread.scrollHeight;
      if (window.matchMedia("(max-width: 900px)").matches) {
        thread.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
      }

      await playAnswer(thread, ticket);

      const closing = bubble("bot");
      const link = make("a", "btn btn-small", "See it on the Tickets page");
      link.href = "tickets.html";
      closing.querySelector(".msg-body").append(
        make("p", null, saved ? "You can follow this ticket on the Tickets page." : "Your browser blocked saving, so this ticket will not appear on the Tickets page."),
        link);
      thread.append(closing);
      thread.scrollTop = thread.scrollHeight;
      send.disabled = false;
    });
  }

  /* ---------- Tickets (table + board + dashboard) ---------- */

  const view = { term: "", category: "all", priority: "all", mode: "table" };

  function tally(tickets, key) {
    const counts = {};
    tickets.forEach(t => { counts[t[key]] = (counts[t[key]] || 0) + 1; });
    return counts;
  }

  function svgNode(tag, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs || {}).forEach(k => node.setAttribute(k, attrs[k]));
    return node;
  }

  // Ring chart of tickets by priority, drawn with SVG circles.
  function renderDonut(tickets) {
    const holder = $("#donut");
    const legend = $("#donutLegend");
    if (!holder) return;
    const counts = tally(tickets, "priority");
    const total = tickets.length || 1;

    holder.replaceChildren();
    legend.replaceChildren();

    const svg = svgNode("svg", { viewBox: "0 0 42 42", role: "img", "aria-label": "Tickets by priority" });
    svg.append(svgNode("circle", { cx: 21, cy: 21, r: 15.9155, class: "ring-base" }));

    let used = 0;
    PRIORITIES.forEach(level => {
      const count = counts[level.code] || 0;
      const share = count / total * 100;
      if (share > 0) {
        svg.append(svgNode("circle", {
          cx: 21, cy: 21, r: 15.9155,
          class: "ring-seg seg-" + level.code.toLowerCase(),
          "stroke-dasharray": share + " " + (100 - share),
          "stroke-dashoffset": 25 - used
        }));
      }
      used += share;

      const row = make("li", "legend-row");
      row.append(make("span", "swatch swatch-" + level.code.toLowerCase()), make("span", null, level.code + " " + level.label), make("strong", null, String(count)));
      legend.append(row);
    });

    const centre = svgNode("text", { x: 21, y: 21, class: "ring-total" });
    centre.textContent = String(tickets.length);
    svg.append(centre);
    holder.append(svg);
  }

  // Column chart of tickets by category.
  function renderColumns(tickets) {
    const box = $("#columns");
    if (!box) return;
    const counts = tally(tickets, "category");
    const names = CATEGORIES.concat(OTHER).map(c => c.name);
    const tallest = Math.max(1, ...names.map(n => counts[n] || 0));
    box.replaceChildren();
    names.forEach(name => {
      const count = counts[name] || 0;
      const col = make("li", "col");
      const bar = make("span", "col-bar");
      bar.style.height = Math.max(count / tallest * 100, count ? 6 : 2) + "%";
      col.append(make("span", "col-num", String(count)), bar, make("span", "col-name", shortName(name)));
      col.setAttribute("title", name + ": " + count);
      box.append(col);
    });
  }

  function renderChips(tickets) {
    const box = $("#priorityChips");
    if (!box) return;
    const counts = tally(tickets, "priority");
    box.replaceChildren();
    const options = [["all", "All", tickets.length]].concat(
      PRIORITIES.map(p => [p.code, p.code + " " + p.label, counts[p.code] || 0]));
    options.forEach(([value, label, count]) => {
      const chip = make("button", "chip", label + " (" + count + ")");
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(view.priority === value));
      chip.addEventListener("click", () => { view.priority = value; refresh(); });
      box.append(chip);
    });
  }

  function renderTable(rows) {
    const body = $("#ticketRows");
    body.replaceChildren();
    if (!rows.length) {
      const tr = make("tr");
      const td = make("td", "empty", "Nothing matches. Clear the search or pick All.");
      td.colSpan = 6;
      tr.append(td);
      body.append(tr);
      return;
    }
    rows.forEach(t => {
      const tr = make("tr", "trow trow-" + t.priority.toLowerCase());
      const cell = (label, content) => {
        const td = make("td");
        td.dataset.label = label;
        td.append(content instanceof Node ? content : document.createTextNode(content));
        tr.append(td);
        return td;
      };
      const idCell = cell("ID", t.id);
      if (t.mine) idCell.append(make("span", "mine", "yours"));
      cell("Employee", t.name);
      cell("Ticket", t.text);
      cell("Category", t.category);
      cell("Priority", pill(t.priority));
      cell("Team", t.team);
      body.append(tr);
    });
  }

  function renderBoard(rows) {
    const board = $("#board");
    board.replaceChildren();
    PRIORITIES.forEach(level => {
      const group = rows.filter(t => t.priority === level.code);
      const lane = make("section", "lane lane-" + level.code.toLowerCase());
      const head = make("h3", "lane-head", level.code + " \u00B7 " + level.label);
      head.append(make("span", "lane-count", String(group.length)));
      lane.append(head);
      if (!group.length) lane.append(make("p", "lane-empty", "No tickets"));
      group.forEach(t => {
        const card = make("article", "card-ticket");
        card.append(make("p", "card-top", t.id + " \u00B7 " + t.name), make("p", "card-text", t.text),
          make("p", "card-meta", shortName(t.category) + " \u2192 " + t.team));
        lane.append(card);
      });
      board.append(lane);
    });
  }

  function refresh() {
    const all = allTickets();
    const term = view.term.trim().toLowerCase();
    const rows = all.filter(t =>
      (view.category === "all" || t.category === view.category) &&
      (view.priority === "all" || t.priority === view.priority) &&
      (!term || [t.text, t.name, t.id, t.team, t.category].join(" ").toLowerCase().includes(term)));

    renderChips(all);
    renderDonut(all);
    renderColumns(all);
    renderTable(rows);
    renderBoard(rows);

    $("#countLine").textContent = rows.length + " of " + all.length + " tickets shown";
    $("#resetMine").hidden = readTickets().length === 0;
    $("#tableView").hidden = view.mode !== "table";
    $("#board").hidden = view.mode !== "board";
    document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === view.mode)));
  }

  function initTickets() {
    const search = $("#search");
    if (!search) return;
    const select = $("#filterCategory");
    CATEGORIES.concat(OTHER).forEach(c => {
      const option = make("option", null, c.name);
      option.value = c.name;
      select.append(option);
    });

    search.addEventListener("input", () => { view.term = search.value; refresh(); });
    select.addEventListener("change", () => { view.category = select.value; refresh(); });
    document.querySelectorAll("[data-view]").forEach(b => {
      b.addEventListener("click", () => { view.mode = b.dataset.view; refresh(); });
    });
    $("#resetMine").addEventListener("click", () => {
      if (window.confirm("Remove the tickets you raised in this browser? The samples stay.")) {
        writeTickets([]);
        refresh();
      }
    });
    refresh();
  }

  /* ---------- Help ---------- */

  function chips(words) {
    const wrap = make("div", "kw");
    words.forEach(w => wrap.append(make("span", "kw-chip", w)));
    return wrap;
  }

  function initHelp() {
    const tabs = document.querySelectorAll("[role=tab]");
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        tabs.forEach(t => {
          const on = t === tab;
          t.setAttribute("aria-selected", String(on));
          document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
        });
      });
    });

    const catBox = $("#ruleCategories");
    const priBox = $("#rulePriorities");
    if (!catBox || !priBox) return;

    CATEGORIES.concat(OTHER).forEach(c => {
      const card = make("article", "rule-card");
      card.append(make("h3", null, c.name), make("p", "rule-team", "Goes to: " + c.team));
      card.append(c.keywords.length ? chips(c.keywords) : make("p", "muted", "Used when none of the other keywords match."));
      catBox.append(card);
    });

    PRIORITIES.forEach(p => {
      const card = make("article", "rule-card");
      const head = make("div", "rule-head");
      head.append(pill(p.code), make("span", "muted", p.meaning));
      card.append(head, chips(p.keywords));
      priBox.append(card);
    });
  }

  /* ============================ F. START ============================ */

  document.addEventListener("DOMContentLoaded", () => {
    initChrome();
    const page = document.body.dataset.page;
    if (page === "home") initHome();
    if (page === "raise") initRaise();
    if (page === "tickets") initTickets();
    if (page === "help") initHelp();
  });
})();
