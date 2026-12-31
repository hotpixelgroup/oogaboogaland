// Repository tab of /topology. The inspector shell supplies the theme, $, esc, put and many.
// Keep this separate from the per-second player render and from the socket's state.
import { projectTitles } from "./topology-links.js";

export const ATLAS_STYLE = String.raw`
#feed[hidden], .repo-actions[hidden] { display: none; }
#top-tabs, .repo-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0 0 16px; }
#top-tabs button, #repositories button { font: inherit; font-weight: 600; color: var(--ink); border: 0; border-radius: 20px;
  padding: 9px 14px; min-height: 42px; background: var(--card); cursor: pointer; box-shadow: var(--shadow-pill); }
#top-tabs [aria-selected="true"], #repositories button[aria-pressed="true"] { background: var(--accent-text); color: var(--on-ink); }
#top-tabs button:hover, #repositories button:hover { box-shadow: 0 0 0 2px var(--accent); }
#repositories { overflow-wrap: anywhere; }
#repositories :is(select,input) { min-height: 42px; max-width: 100%; }
#repo-state { color: var(--soft); font-size: 13px; margin: 0 0 14px; }
#repo-state.warning { color: var(--warn); }
#repo-summary { margin: 20px 0 12px; font-size: 17px; font-weight: 650; }
#repositories .repo-actions .end { margin-left: auto; }
#repositories .repo-actions button { font-size: 13px; }
#repo-map { display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 10%; padding: 26px; position: relative; isolation: isolate; border-radius: 18px; background: var(--field); box-shadow: var(--shadow-card); }
#repo-wires { pointer-events: none; position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; }
.repo-stack { display: grid; gap: 16px; }
#repo-map button { border-radius: 13px; display: grid; gap: 5px; text-align: left; min-height: 74px; padding: 14px 16px; font-size: 16px; }
#repo-map button small { color: var(--soft); font-size: 13px; font-weight: 500; }
#repo-map button[aria-expanded="true"] { background: var(--accent-soft); box-shadow: 0 0 0 2px var(--accent-text); }
#repo-hub { padding: 20px; border-radius: 16px; background: var(--accent-text); color: var(--on-ink); text-align: center; }
#repo-hub .island { width: 80px; display: block; margin: 0 auto 10px; }
#repo-hub strong { display: block; font-size: 21px; margin-bottom: 5px; }
#repo-hub a { color: inherit; display: block; padding: 9px 0; }
#repo-hub button { min-height: 40px; display: inline-block; font-size: 13px; padding: 6px 12px; margin-top: 8px; }
#repo-detail { padding: 16px 20px; margin-bottom: 12px; }
#repo-detail p { margin: 6px 0; }
#repo-detail .repo-actions { margin-bottom: 8px; }
#repositories .service { color: var(--accent-text); }
#repositories .reference { color: var(--warn); }
#repositories .activity { color: light-dark(#71409f, #cdabf7); }
#repositories .plan { color: var(--bad); }
#repositories .build { color: light-dark(#126133, #6bd497); }
.repo-scroll { overflow: auto; max-height: 68vh; }
#repositories table { width: 100%; border-spacing: 3px; font-size: 13px; }
#repositories th { background: var(--card); position: sticky; top: 0; z-index: 1; }
#repositories th:first-child { left: 0; text-align: left; }
#repositories thead th:first-child { z-index: 2; }
#repositories th button { font-size: 12px; max-width: 132px; padding: 8px; border-radius: 8px; box-shadow: none; }
#repositories td { text-align: center; background: var(--field); border-radius: 8px; }
#repositories td button { width: 100%; border-radius: 8px; padding: 6px; font-size: 12px; background: var(--accent-halo); }
.repo-owner { display: grid; grid-template-columns: minmax(140px, 20%) 1fr; align-items: center; padding: 10px 16px; border-bottom: 1px solid var(--line); }
.repo-owner div { display: flex; flex-wrap: wrap; gap: 8px; }
.repo-owner a { display: inline-block; background: var(--field); padding: 10px 12px; border-radius: 9px; }
@media (max-width: 720px) {
  #repo-map { display: flex; flex-direction: column; align-items: stretch; gap: 10px; padding: 12px; }
  #repo-wires { display: none; }
  #repo-hub .island { width: 56px; }
  #repo-hub { order: -1; padding: 12px; }
  #repo-map button { min-height: 48px; font-size: 14px; padding: 10px 12px; }
  .repo-stack { gap: 10px; }
  .repo-owner { grid-template-columns: 1fr; gap: 6px; }
  #repositories .repo-actions .end { margin-left: 0; }
  #repositories th button { max-width: 94px; }
}
`;

export const ATLAS_HTML = String.raw`
  <section id="repositories" role="tabpanel" aria-labelledby="repo-tab" hidden>
    <div id="repo-summary"></div>
    <p id="repo-state" role="status"></p>
    <div id="repo-tools" hidden>
      <div id="repo-views" class="repo-actions"></div>
      <div id="repo-options" class="repo-actions"></div>
      <div id="repo-filters" class="repo-actions" hidden>
        <input type="search" id="fork-search" placeholder="Find a fork or owner" aria-label="Find a fork or owner">
        <select id="fork-parent" aria-label="Parent project"></select>
        <label><input type="checkbox" id="fork-multi"> Owners of forks across projects</label>
        <button id="fork-reset">Reset</button>
      </div>
      <div id="repo-detail" class="card" hidden></div>
      <div id="repo-content"></div>
      <p class="note">GitHub supplies public repositories, default branch revisions and direct public forks. The arrows describe
      reviewed project relationships and discovery rules. They do not verify live service status. Choose a connection for its source.
      Owning a fork alone does not imply a contribution.</p>
    </div>
  </section>`;

export const ATLAS_SCRIPT = String.raw`
(function () {
  const panel = $("repositories"), tabs = [$("server-tab"), $("repo-tab")];
  const titles = new Map(Object.entries(${JSON.stringify(projectTitles)}));
  const types = { service: "Services", build: "Builds", activity: "Activity", reference: "Links", plan: "Planned" };
  const repoTitle = key => esc(titles.get(key) || repos.get(key).name);
  const external = (path, text) => '<a target="_blank" rel="noopener noreferrer" href="https://github.com/' + esc(path) + '">' + text + ' ↗</a>';
  const repoLink = key => external("OogaBoogaX/" + repos.get(key).name, "GitHub");
  let repos = new Map(), links = [], owners = [], trail = [];
  let center = "oogaboogaland", selected = "", view = "Map", kind = "";
  let busy = false, due = 0, timer, snapshot = 0;
  const visible = () => !panel.hidden && !document.hidden;
  function status(message, warn) {
    $("repo-state").className = warn ? "warning" : "";
    $("repo-state").textContent = message + (snapshot ? " · GitHub snapshot " + new Date(snapshot).toLocaleString() : "");
  }
  function accept(data) {
    repos = new Map(data.repos.map(r => [r.name.toLowerCase(), r]));
    links = data.links;
    if (!repos.has(center)) center = repos.keys().next().value;
    if (!repos.has(selected) || !links.some(e => connects(e, selected) && allowedType(e))) selected = "";
    trail = trail.filter(k => repos.has(k));
    const groups = new Map();
    let total = 0;
    for (const [key, repo] of repos) for (const name of repo.forks) {
      const owner = name.split("/")[0];
      if (!groups.has(owner)) groups.set(owner, []);
      groups.get(owner).push({ key, name });
      total++;
    }
    owners = Array.from(groups).sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));
    $("repo-summary").textContent = many(repos.size, "public project") + " · " + many(links.length, "connection") + " · " +
      many(total, "fork") + " across " + many(owners.length, "owner");
    $("repo-tools").hidden = false;
    const parent = $("fork-parent"), previous = parent.value;
    put("fork-parent", '<option value="">All parent repos</option>' + Array.from(repos, ([k, r]) =>
      r.forks.length ? '<option value="' + esc(k) + '">' + repoTitle(k) + " (" + r.forks.length + ")</option>" : "").join(""));
    parent.value = repos.get(previous)?.forks.length ? previous : "";
    display();
  }
  function expireSnapshot() {
    if (!snapshot || Date.now() - snapshot < 86400000) return;
    snapshot = 0;
    $("repo-tools").hidden = true;
    $("repo-summary").textContent = "";
    status("Snapshot expired. Waiting for a fresh inventory.", true);
  }
  function schedule() {
    clearTimeout(timer);
    if (!visible() || busy) return;
    expireSnapshot();
    if (Date.now() >= due) refresh();
    else timer = setTimeout(schedule, (snapshot ? Math.min(due, snapshot + 86400000) : due) - Date.now());
  }
  async function refresh() {
    busy = true;
    status(snapshot ? "Updating…" : "Loading public GitHub projects…", false);
    try {
      const response = await fetch("/topology?data=repositories", { cache: "no-store", signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data.repos) || !data.repos.length || !Array.isArray(data.links) || !Number.isFinite(data.at)) throw new Error();
      if (snapshot !== data.at) accept(data);
      snapshot = data.at;
      due = Date.now() + (data.stale ? 300000 : 900000);
      status(data.stale ? "Stale · GitHub refresh failed. Retrying automatically" : "Updates every 15 minutes while visible", data.stale);
    } catch {
      expireSnapshot();
      due = Date.now() + 300000;
      status((snapshot ? "Stale · " : "") + "Repository feed unavailable. Retrying automatically", true);
    } finally {
      busy = false;
      schedule();
    }
  }
  function activate(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(index === i));
      tab.tabIndex = index === i ? 0 : -1;
    });
    $("servers").hidden = $("feed").hidden = index === 1;
    panel.hidden = index === 0;
    tabs[index].focus();
    if (index === 0) drawWires();
    else draw();
    schedule();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => activate(i));
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      activate(event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - i);
    });
  });
  addEventListener("visibilitychange", schedule);
  addEventListener("resize", draw);

  function connects(edge, key) {
    return edge.from === center && edge.to === key || edge.to === center && edge.from === key;
  }
  function allowedType(edge) { return !kind || edge.kind === kind; }
  function map() {
    const repo = repos.get(center), sides = [[], []];
    const related = links.filter(e => allowedType(e) && (e.from === center || e.to === center));
    const keys = new Set(related.map(e => e.from === center ? e.to : e.from));
    let i = 0;
    for (const key of keys) {
      const matches = related.filter(e => connects(e, key));
      sides[i++ % 2].push('<button data-pick="' + esc(key) + '" aria-expanded="' + (selected === key) + '">' + repoTitle(key) +
        '<small>' + matches.map(e => '<span class="' + e.kind + '">' + (e.from === center ? "Outgoing" : "Incoming") + " · " + e.label + "</span>").join("<br>") + "</small></button>");
    }
    const icon = center === "oogaboogaland" ? '<svg class="island" viewBox="0 0 44 29" shape-rendering="crispEdges" aria-hidden="true">' +
      '<path fill="#fdd463" d="M29 3h6v2h2v6h-2v2h-6v-2h-2V5h2z"/>' +
      '<path fill="#d6ede1" d="M1 6h4V4h5v2h4v2H1zm34 8h3v-2h3v2h3v2h-9z"/>' +
      '<path fill="#ae7954" d="M4 17h36v3h-4v3h-5v3h-4v2H16v-3h-5v-3H7v-2H4z"/>' +
      '<path fill="#604d45" d="M9 20h4v3H9zm6 3h5v3h-5zm8 3h4v2h-4zm6-4h5v2h-5z"/>' +
      '<path fill="#75c57b" d="M3 15h6v-2h6V9h5V6h5v3h4v4h4v2h7v4H3z"/>' +
      '<path fill="#b8e584" d="M4 15h35v2H4zm12-5h5V7h3v4h-8z"/>' +
      '<path fill="#143f38" d="M19 18v-5h2v-2h4v2h2v5z"/>' +
      '<path fill="#ffd45a" d="M11 6h2v10h-2z"/>' +
      '<path fill="#45afa2" d="M6 9V6h3V4h7v2h2v3h-3V7h-5v2z"/>' +
      '<path fill="#82dffc" d="M28 16h4v4h-2v5h-2z"/></svg>' : "";
    const hub = '<div id="repo-hub">' + icon + '<strong>' + repoTitle(center) + '</strong>' + esc(repo.name) + (repo.archived ? " · archived" : "") +
      (repo.head ? " · " + esc(repo.head.slice(0, 7)) : "") + "<br>" + repoLink(center) +
      (repo.forks.length ? '<button data-action="forks">' + many(repo.forks.length, "public fork") + "</button>" : "No public forks") + "</div>";
    const stack = side => '<div class="repo-stack">' + side.join("") + "</div>";
    return '<div id="repo-map"><svg aria-hidden="true" id="repo-wires"></svg>' + stack(sides[0]) + hub + stack(sides[1]) + "</div>" +
      (keys.size ? "" : '<p class="empty">No matching connections here. <button data-view="Matrix">See all projects</button></p>');
  }
  function draw() {
    if (panel.hidden || view !== "Map" || !$("repo-map")) return;
    const svg = $("repo-wires"), origin = svg.getBoundingClientRect();
    if (!origin.width) return;
    const hub = $("repo-hub").getBoundingClientRect();
    let paths = "";
    for (const button of $("repo-map").querySelectorAll("[data-pick]")) {
      const box = button.getBoundingClientRect(), side = box.left < hub.left ? -1 : 1;
      const x = (side < 0 ? hub.left : hub.right) - origin.left, end = (side < 0 ? box.right : box.left) - origin.left;
      const target = box.top + box.height / 2 - origin.top;
      const y = hub.top - origin.top + 20 + (hub.height - 40) * target / origin.height;
      const edges = links.filter(e => connects(e, button.dataset.pick) && allowedType(e));
      edges.forEach((edge, i) => {
        const offset = (i - (edges.length - 1) / 2) * 12, startY = y + offset, endY = target + offset;
        const out = edge.from === center;
        const tip = out ? end : x, dir = out ? side : -side, top = out ? endY : startY;
        paths += '<g class="' + edge.kind + '"><path fill="none" stroke="currentColor" stroke-width="2" ' +
          (edge.kind === "plan" ? 'stroke-dasharray="5 4" ' : "") + 'd="M' + x + " " + startY + " C" + (x + (end - x) * .6) + " " +
          startY + " " + (end - (end - x) * .6) + " " + endY + " " + end + " " + endY + '"/><path fill="currentColor" d="M' +
          tip + " " + top + " l" + (-dir * 9) + ' -5 v10 Z"/></g>';
      });
    }
    svg.innerHTML = paths;
  }
  function matrix() {
    const keys = Array.from(repos.keys()), cells = new Map();
    for (const edge of links.filter(allowedType)) {
      const id = edge.from + "/" + edge.to;
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push('<span class="' + edge.kind + '">' + edge.label + "</span>");
    }
    const heading = key => '<th><button data-go="' + esc(key) + '">' + repoTitle(key) + "</button></th>";
    return '<p>Read from row to column. Choose a connection for its source.</p><div class="repo-scroll card"><table><thead><tr><th>From ↓ To →</th>' +
      keys.map(heading).join("") + "</tr></thead><tbody>" + keys.map(a => "<tr>" + heading(a) + keys.map(b => {
        const matches = cells.get(a + "/" + b);
        return "<td>" + (matches ? '<button data-from="' + esc(a) + '" data-pick="' + esc(b) + '">' + matches.join("<br>") + "</button>" : "—") + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table></div>";
  }
  function forks() {
    const query = $("fork-search").value.toLowerCase().trim(), parent = $("fork-parent").value;
    let count = 0;
    const rows = [];
    for (const [owner, entries] of owners) {
      if ($("fork-multi").checked && new Set(entries.map(f => f.key)).size < 2) continue;
      const matches = entries.filter(f => (!parent || parent === f.key) && f.name.toLowerCase().includes(query));
      if (!matches.length) continue;
      count += matches.length;
      rows.push('<div class="repo-owner"><strong>' + esc(owner) + "</strong><div>" +
        matches.map(f => external(f.name, repoTitle(f.key) + " → " + esc(f.name.split("/")[1]))).join("") + "</div></div>");
    }
    return "<p>" + many(count, "matching fork") + " · " + many(rows.length, "owner") + '</p><div class="card">' + rows.join("") + "</div>";
  }
  function display() {
    put("repo-views", ["Map", "Matrix", "Forks"].map(name => '<button data-view="' + name + '" aria-pressed="' + (view === name) + '">' + name + "</button>").join(""));
    $("repo-filters").hidden = view !== "Forks";
    $("repo-options").hidden = view === "Forks";
    const focus = '<select id="repo-focus" aria-label="Focused project">' + Array.from(repos.keys(), k =>
      '<option value="' + esc(k) + '"' + (k === center ? " selected" : "") + ">" + repoTitle(k) + "</option>").join("") + "</select>";
    put("repo-options", (view === "Map" ? focus + (trail.length ? '<button data-action="back">← Back</button>' : "") : "") +
      '<select id="repo-type" aria-label="Connection type"><option value="">All connections</option>' +
      Object.entries(types).map(([k, label]) => '<option value="' + k + '"' + (k === kind ? " selected" : "") + ">" + label + "</option>").join("") + "</select>");
    $("repo-detail").hidden = !selected;
    if (selected) {
      put("repo-detail", '<div class="repo-actions"><button data-go="' + esc(selected) + '">Explore ' + repoTitle(selected) +
        ' →</button>' + repoLink(selected) + '<button class="end" data-action="close">Close</button></div>' +
        links.filter(e => connects(e, selected) && allowedType(e)).map(e =>
          '<p><b class="' + e.kind + '">' + repoTitle(e.from) + " → " + repoTitle(e.to) + " · " + e.label + "</b><br>" + e.why +
          ' <a href="' + esc(e.source) + '" target="_blank" rel="noopener noreferrer">Source ↗</a></p>').join(""));
    }
    put("repo-content", view === "Forks" ? forks() : view === "Matrix" ? matrix() : map());
    draw();
  }
  function focusProject(key, remember = true) {
    if (remember && key !== center) trail = trail.slice(-19).concat(center);
    center = key;
    view = "Map";
    kind = selected = "";
  }
  function resetForks(parent) {
    $("fork-parent").value = parent;
    $("fork-search").value = "";
    $("fork-multi").checked = false;
  }
  panel.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const { view: next, go, pick, from, action } = button.dataset;
    let target = "#repo-focus";
    if (next) {
      view = next;
      selected = "";
      if (view === "Forks") resetForks("");
      target = '#repo-views [aria-pressed="true"]';
    } else if (go) focusProject(go);
    else if (pick) {
      if (from) focusProject(from);
      selected = pick;
      target = "#repo-detail button";
    } else if (action === "close") {
      target = '[data-pick="' + selected + '"]';
      selected = "";
    } else if (action === "back") focusProject(trail.pop(), false);
    else if (action === "forks" || button.id === "fork-reset") {
      view = "Forks";
      selected = "";
      resetForks(action ? center : "");
      target = "#fork-search";
    }
    display();
    panel.querySelector(target)?.focus();
  });
  panel.addEventListener("change", event => {
    const id = event.target.id;
    if (id === "repo-focus") focusProject(event.target.value);
    else if (id === "repo-type") { kind = event.target.value; selected = ""; }
    else if (id !== "fork-parent" && id !== "fork-multi") return;
    display();
    $(id).focus();
  });
  $("fork-search").addEventListener("input", () => put("repo-content", forks()));
})();
`;
