// These are public inventory fixtures only. The inspector route tests cover who can request them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { repositoryInventory } from "../src/topology-repositories.js";
import { projectLinks } from "../src/topology-links.js";

const page = (nodes, totalCount = nodes.length, endCursor = null) =>
  ({ nodes, totalCount, pageInfo: { hasNextPage: !!endCursor, endCursor } });
const repo = (name, forks = page([])) =>
  ({ name, visibility: "PUBLIC", defaultBranchRef: { target: { oid: "a".repeat(40) } }, isArchived: false, isFork: false, forks });
const fork = owner => ({ visibility: "PUBLIC", nameWithOwner: owner + "/my-island", parent: { nameWithOwner: "OogaBoogaX/oogaboogaland" } });
const response = repositories => Response.json({ data: { organization: { repositories } } });
const fixture = fetcher => {
  let entry;
  const url = new URL("https://site.test/topology?data=repositories&ignored=visitor");
  const cache = {
    match: async () => entry?.clone(),
    put(key, value) {
      assert.equal(key.url, "https://site.test/__topology-cache/v1/inventory");
      entry = value;
    }
  };
  return () => repositoryInventory(url, "fixture-only", cache, fetcher);
};

test("contract: concurrent inspectors share one public scan including further fork and project pages", async () => {
  const calls = [];
  const read = fixture(async (url, options) => {
    assert.equal(url, "https://api.github.com/graphql");
    assert.equal(options.redirect, "error");
    assert.doesNotMatch(options.body, /visitor|fixture-only/);
    const { variables } = JSON.parse(options.body);
    calls.push(variables);
    if (!variables.after) return response(page([repo("oogaboogaland", page([fork("one")], 2, "fork-page"))], 2, "project-page"));
    if (variables.name) return Response.json({ data: { repository: repo("oogaboogaland", page([fork("two")], 2)) } });
    return response(page([repo("oogatron")], 2));
  });
  const [a, b] = await Promise.all([read(), read()]);
  assert.equal(a.headers.get("cache-control"), "no-store");
  const data = await a.json();
  assert.deepEqual(await b.json(), data);
  assert.deepEqual(await (await read()).json(), data);
  assert.deepEqual(calls, [{ after: null }, { name: "oogaboogaland", after: "fork-page" }, { after: "project-page" }]);
  assert.deepEqual(data.repos[0].forks, ["one/my-island", "two/my-island"]);
  assert.deepEqual(data.links.map(e => [e.from, e.kind]), [["oogaboogaland", "service"], ["oogatron", "activity"]]);
  assert.doesNotMatch(JSON.stringify(data), /fixture-only|visitor|pageInfo/);
});

test("rule: a partial scan or a private or mismatched fork cannot replace the last good inventory", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1800000000000 });
  const ok = repo("oogaboogaland", page([fork("one")]));
  const broken = [
    () => response(page([{ ...ok, visibility: "PRIVATE" }])),
    () => response(page([repo(ok.name, page([{ ...fork("one"), visibility: "PRIVATE" }]))])),
    () => response(page([repo(ok.name, page([{ ...fork("one"), parent: { nameWithOwner: "another/parent" } }]))])),
    () => response(page([repo(ok.name, page([fork("<invalid>")]))])),
    () => response(page([ok], 2)),
    () => Response.json({ data: { organization: { repositories: page([ok]) } }, errors: [{ message: "partial" }] })
  ];
  let calls = 0;
  const read = fixture(async () => ++calls === 1 ? response(page([ok])) : broken.length ? broken.shift()() : new Response(null, { status: 503 }));
  const first = await (await read()).json();
  assert.equal(first.stale, false);
  while (broken.length) {
    t.mock.timers.tick(901000);
    const last = await (await read()).json();
    assert.equal(last.stale, true);
    assert.equal(last.at, first.at);
    assert.deepEqual(last.repos, first.repos);
    const before = calls;
    await read();
    assert.equal(calls, before, "back off after an incomplete scan");
  }
  t.mock.timers.tick(86400000);
  assert.equal((await read()).status, 503);
});

test("rule: a GitHub rate limit holds off a cold read until reset, then a complete scan recovers", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 1800000000000 });
  let requests = 0;
  const read = fixture(async () => ++requests === 1 ? new Response(null, {
    status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1800003600" }
  }) : response(page([repo("new-project")])));
  assert.equal((await read()).status, 503);
  t.mock.timers.tick(901000);
  assert.equal((await read()).status, 503);
  assert.equal(requests, 1);
  t.mock.timers.tick(2700000);
  assert.equal((await (await read()).json()).repos[0].name, "new-project");
});

test("rule: new public projects follow discovery rules, with no inferred service or fork dependencies", () => {
  const links = projectLinks(["bedrock", "oogatron", "entropylab", "entropylab-preview", "new"].map(name => ({ name }))
    .concat({ name: "history", archived: true }, { name: "copy", fork: true }));
  assert.deepEqual(links.filter(e => e.to === "new").map(e => e.kind), ["activity", "activity"]);
  assert.ok(!links.some(e => e.to === "history" || e.from === "oogatron" && ["entropylab-preview", "copy"].includes(e.to)));
  assert.ok(links.some(e => e.from === "entropylab" && e.to === "entropylab-preview" && e.kind === "build"));
  assert.ok(links.every(e => /^https:\/\/github\.com\/OogaBoogaX\/[\w.-]+\/blob\/[0-9a-f]{40}\//.test(e.source)));
});
