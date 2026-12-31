// A complete public inventory or no update. Only the Inspector asks, and only while its repository tab is open.
// The edge holds public fields alone. Never vary the GitHub query or cache key with inspector input.
import { projectLinks } from "./topology-links.js";
import { json } from "./http.js";

const TTL = 900, DAY = 86400, running = new Map();
const fields = `totalCount pageInfo { hasNextPage endCursor }
  nodes { nameWithOwner visibility parent { nameWithOwner } }`;
const projects = `query($after:String) {
  organization(login:"OogaBoogaX") {
    repositories(first:25, after:$after, privacy:PUBLIC, orderBy:{field:NAME,direction:ASC}) {
      totalCount pageInfo { hasNextPage endCursor }
      nodes { name visibility isArchived isFork defaultBranchRef { target { oid } }
        forks(first:100, privacy:PUBLIC) { ${fields} }
      }
    }
  }
}`;
const moreForks = `query($name:String!, $after:String!) {
  repository(owner:"OogaBoogaX", name:$name) {
    name visibility forks(first:100, after:$after, privacy:PUBLIC) { ${fields} }
  }
}`;

function check(ok) {
  if (!ok) throw new Error("Incomplete GitHub inventory");
}

async function pages(first, next, visit) {
  let page = first, seen = 0;
  for (;;) {
    check(Array.isArray(page.nodes) && page.totalCount === first.totalCount && typeof page.pageInfo?.hasNextPage === "boolean");
    for (const node of page.nodes) await visit(node);
    seen += page.nodes.length;
    if (!page.pageInfo.hasNextPage) break;
    const cursor = page.pageInfo.endCursor;
    check(seen < first.totalCount && typeof cursor === "string" && cursor.length && cursor.length <= 1024);
    page = await next(cursor);
  }
  check(seen === first.totalCount);
}

const valid = name => typeof name === "string" && /^[a-zA-Z0-9_.-]{1,100}$/.test(name) && name !== "." && name !== "..";
async function scan(token, fetcher) {
  const signal = AbortSignal.timeout(15000);
  let budget = 12;
  async function ask(query, variables) {
    check(budget-- > 0);
    const response = await fetcher("https://api.github.com/graphql", {
      method: "POST", redirect: "error", signal, body: JSON.stringify({ query, variables }),
      headers: { authorization: "Bearer " + token, "content-type": "application/json", "user-agent": "OogaBoogaLand-Topology" }
    });
    const body = response.ok ? await response.json() : null;
    if (!body?.data || body.errors?.length) {
      const reset = Number(response.headers.get("x-ratelimit-reset"));
      const after = Number(response.headers.get("retry-after"));
      const limited = response.headers.get("x-ratelimit-remaining") === "0" || body?.errors?.some(e => e.type === "RATE_LIMITED");
      throw Object.assign(new Error("GitHub unavailable"), { retry: Math.max(after, limited ? reset - Date.now() / 1000 : 0) });
    }
    return body.data;
  }
  const list = async after => (await ask(projects, { after })).organization.repositories;
  const repos = [], names = new Set(), seen = new Set();
  await pages(await list(null), list, async repo => {
    const name = repo.name, key = name?.toLowerCase(), head = repo.defaultBranchRef === null ? null : repo.defaultBranchRef.target.oid;
    check(valid(name) && !names.has(key) && repo.visibility === "PUBLIC" && (head === null || /^[a-f0-9]{40}$/.test(head)));
    check(typeof repo.isArchived === "boolean" && typeof repo.isFork === "boolean");
    names.add(key);
    const forks = [];
    await pages(repo.forks, async after => {
      const { repository } = await ask(moreForks, { name, after });
      check(repository.name === name && repository.visibility === "PUBLIC");
      return repository.forks;
    }, fork => {
      const full = fork.nameWithOwner, parts = full.split("/");
      check(fork.visibility === "PUBLIC" && fork.parent?.nameWithOwner === "OogaBoogaX/" + name);
      check(parts.length === 2 && parts.every(valid) && !seen.has(full.toLowerCase()));
      seen.add(full.toLowerCase());
      forks.push(full);
    });
    repos.push({ name, head, archived: repo.isArchived, fork: repo.isFork, forks });
  });
  check(repos.length);
  return { at: Date.now(), repos };
}

export async function repositoryInventory(url, token, cache = globalThis.caches?.default, fetcher = fetch) {
  const unavailable = () => json({ error: "Repository inventory unavailable" }, 503);
  if (!token || !cache) return unavailable();
  const key = new Request(new URL("/__topology-cache/v1/inventory", url.origin));
  const refresh = async () => {
    const cached = await cache.match(key);
    const old = cached && await cached.json();
    const now = Date.now();
    if (old?.retryAt > now) return old;
    let result;
    try {
      result = { ...await scan(token, fetcher), stale: false, retryAt: Date.now() + TTL * 1000 };
    } catch (err) {
      const retry = Math.min(DAY, Math.max(300, err.retry || 0));
      const last = old?.repos && Date.now() - old.at < DAY * 1000 ? { repos: old.repos, at: old.at } : {};
      result = { ...last, stale: true, retryAt: Date.now() + retry * 1000 };
    }
    const expires = Math.max(result.retryAt, result.at ? result.at + DAY * 1000 : 0);
    const seconds = Math.max(1, Math.ceil((expires - Date.now()) / 1000));
    await cache.put(key, json(result, 200, { "cache-control": "public, max-age=" + seconds }));
    return result;
  };
  try {
    if (!running.has(key.url)) running.set(key.url, refresh().finally(() => running.delete(key.url)));
    const result = await running.get(key.url);
    if (!result.repos || Date.now() - result.at >= DAY * 1000) return unavailable();
    return json({ ...result, links: projectLinks(result.repos) });
  } catch {
    return unavailable();
  }
}
