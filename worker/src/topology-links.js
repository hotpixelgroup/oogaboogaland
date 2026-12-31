// GitHub supplies membership, not meaning. Keep explanations pinned to the sources that were read.
// Each rule is directional. A shared owner or a shared cave alone does not make one project depend on another.
const island = "oogaboogaland", lab = "entropylab", preview = "entropylab-preview", pay = "bananapayserver";
const foundry = "lightningfoundry", books = "bananacertifiedaccounting", profile = ".github", stats = "oogatron";
const sources = {
  [island]: "6fd93aebe3c16fff43bc02fde6a1982efb77caa3",
  [lab]: "6d95fbc261ee731024c3c80f446529ea482f224a",
  [pay]: "62c75880f7c16a5e045bac0787887603d87aac8a",
  [books]: "388c725f4590a1f4d34db943d910568fd8523f1f",
  [profile]: "e4f005fd7dc26069b232951da643bc593e4d0229",
  [stats]: "d70a3cb971d8f2a5e9c94cb675bbb3fd2aa67c8c",
  bedrock: "09995c09f6f1bde5a5217323d9445f0f1a6f80a8"
};

export const projectTitles = {
  [island]: "Ooga Booga Land", [lab]: "EntropyLab", [preview]: "EntropyLab Preview", [pay]: "Banana Pay Server",
  [foundry]: "Lightning Foundry", [books]: "B.C.A.", [stats]: "Oogatron", bedrock: "Bedrock", oogaarcade: "Ooga Arcade"
};

export function projectLinks(repos) {
  const names = new Set(repos.map(r => r.name.toLowerCase())), links = [];
  function add(from, to, kind, label, why, path, source = from) {
    if (!names.has(from) || !names.has(to)) return;
    links.push({ from, to, kind, label, why, source: "https://github.com/OogaBoogaX/" + source + "/blob/" + sources[source] + "/" + path });
  }
  add(island, stats, "service", "Scoreboard", "The island reads contributor statistics from Oogatron’s /v2/stats endpoint.",
    "src/js/oogatron-live.js#L1-L45");
  add(island, pay, "service", "Donations", "The production configuration routes donation requests to Banana Pay Server.",
    "wrangler.production.jsonc#L102-L105");
  add(lab, preview, "build", "Preview build", "The build workflow publishes development builds from rock to the preview repository.",
    ".github/workflows/ci-cd.yml#L1273-L1311");
  add(foundry, pay, "plan", "Proposed feed", "The payment server documentation describes Foundry’s event feed as pending.",
    "README.md#L11-L19", pay);
  for (const [to, line, text] of [
    [lab, 14, "The lab cave represents EntropyLab work."],
    [books, 16, "Banana Certified Accounting has an office in the hub."],
    [foundry, 20, "Lightning Factory is the work site for Lightning Foundry."],
    [pay, 20, "Banana Pay Server shares the Lightning Factory work site."],
    ["oogaarcade", 22, "The arcade sign links to the repository. Games still live in the island project."]
  ]) add(island, to, "reference", to === "oogaarcade" ? "Sign link" : "Island link", text, "src/js/caves.js#L" + line);
  add(pay, books, "reference", "Accounting", "The payment project points to B.C.A. for the books.", "README.md#L51-L53");
  for (const to of [lab, foundry, island, "bedrock", pay, books]) {
    add(profile, to, "reference", "Profile link", "The organization profile lists this project.", "profile/README.md#L13-L18");
  }
  add(books, profile, "reference", "Profile link", "B.C.A. directs readers to the published organization profile.", "README.md#L72");
  for (const repo of repos) {
    const name = repo.name.toLowerCase();
    if (repo.archived) continue;
    if (name !== stats && name !== preview && !repo.fork) {
      add(stats, name, "activity", "Activity", "Oogatron’s activity discovery rule includes this project.", "worker/src/config.ts#L15-L23");
    }
    if (name !== "bedrock") {
      add("bedrock", name, "activity", "Directory sync", "Bedrock’s directory sync reads contributors, pull requests and issues.", "scripts/sync-tribe.mjs#L160-L171");
    }
  }
  return links;
}
