const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { test } = require("node:test");
const ts = require("typescript");
global.__DEV__ = false;

const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = require.extensions[".tsx"] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
      fileName: file,
    }).outputText,
    file,
  );

const originalLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (request === "react-native") {
    return { Platform: { OS: "android", select: (o) => o.default || o.android } };
  }
  if (request.startsWith("expo-file-system")) {
    return { Directory: class Directory {}, documentDirectory: "file:///test/" };
  }
  if (request === "expo-modules-core") {
    return {
      EventEmitter: class EventEmitter {},
      NativeModule: class NativeModule {},
      requireOptionalNativeModule: () => null,
      requireNativeModule: () => ({}),
    };
  }
  if (request === "expo-crypto") {
    return {
      CryptoDigestAlgorithm: { SHA256: "sha256" },
      digestStringAsync: async (_, val) => require("node:crypto").createHash("sha256").update(val).digest("hex"),
    };
  }
  if (request === "expo-sqlite") {
    return { openDatabaseSync: () => ({}) };
  }
  if (request === "@/lib/db/client" || request.includes("/db/client") || request.includes("\\db\\client")) {
    return { getDb: async () => ({ getAllAsync: async () => [], getFirstAsync: async () => null, runAsync: async () => {} }) };
  }
  if (request === "expo-secure-store") {
    return { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
  }
  if (request === "./native-module" && parent?.filename && /[/\\]backend[/\\]/.test(parent.filename)) {
    return { publishWebEvent() {}, webNative: () => ({}) };
  }
  if (request === "nlc-lan-bridge") {
    return {};
  }
  if (request.startsWith("@/")) {
    request = path.join(root, "src", request.slice(2));
  }
  if (request === "expo-modules-core" || (parent?.filename && parent.filename.includes("expo-modules-core"))) {
    return {
      EventEmitter: class EventEmitter {},
      NativeModule: class NativeModule {},
      requireOptionalNativeModule: () => null,
      requireNativeModule: () => ({}),
    };
  }
  return originalLoad.call(this, request, parent, ...rest);
};

const {
  ASSISTANT_PROVIDERS,
  PROVIDER_IDS,
  isAssistantProvider,
  normalizeApiKey,
} = require("../src/lib/cursor/providers.ts");

const {
  normalizeRecordName,
  recordReference,
  matchingRecords,
  uniqueRecord,
  describeMatches,
  AssistantChoiceError,
} = require("../src/lib/cursor/record-match.ts");

const { MODEL_TOOLS } = require("../src/lib/cursor/model-tools.ts");
const { monthToDateChange } = require("../src/lib/wealth/compute.ts");
const { saveGitHubIssuesToken } = require("../src/lib/cursor/github.ts");

test("assistant providers: catalog, normalization and key constraints", () => {
  assert.deepEqual(PROVIDER_IDS, ["cursor", "grok", "gemini", "openai", "claude", "minimax"]);
  for (const id of PROVIDER_IDS) {
    assert.ok(isAssistantProvider(id));
    assert.ok(typeof ASSISTANT_PROVIDERS[id].label === "string");
  }
  assert.equal(isAssistantProvider("unknown"), false);
  assert.equal(isAssistantProvider(""), false);
  assert.equal(isAssistantProvider(null), false);

  assert.equal(normalizeApiKey("  sk-test-key-123  "), "sk-test-key-123");
  assert.throws(() => normalizeApiKey(123), /invalid_assistant_key/);
  assert.throws(() => normalizeApiKey("key with space"), /invalid_assistant_key/);
  assert.throws(() => normalizeApiKey("a".repeat(4097)), /invalid_assistant_key/);
});

test("record match: normalization, accents, token matching and opaque references", () => {
  assert.equal(normalizeRecordName("  Álbum MÚSICA de Prueba  "), "album musica de prueba");

  const items = [
    { id: "task-1", title: "Comprar manzanas rojas" },
    { id: "task-2", title: "Comprar naranjas" },
    { id: "task-3", title: "Limpiar la cocina" },
  ];
  const nameOf = item => item.title;

  // Exact match
  const exact = matchingRecords(items, nameOf, "comprar naranjas");
  assert.equal(exact.length, 1);
  assert.equal(exact[0].id, "task-2");

  // Partial match by tokens
  const partial = matchingRecords(items, nameOf, "manzanas comprar");
  assert.equal(partial.length, 1);
  assert.equal(partial[0].id, "task-1");

  // Ambiguous match throws AssistantChoiceError
  assert.throws(
    () => uniqueRecord(items, nameOf, "comprar"),
    err => {
      assert.ok(err instanceof AssistantChoiceError);
      assert.ok(err.message.includes("1."));
      assert.ok(err.message.includes("2."));
      assert.ok(err.modelText.includes("ref:"));
      return true;
    },
  );

  // Opaque reference resolution
  const ref = recordReference("task-3");
  assert.ok(ref.startsWith("ref:"));
  const byRef = matchingRecords(items, nameOf, ref);
  assert.equal(byRef.length, 1);
  assert.equal(byRef[0].id, "task-3");

  const described = describeMatches(items, nameOf, "comprar");
  assert.equal(described.count, 2);
  assert.equal(described.matches.length, 2);
  assert.equal(described.matches[0].ref, recordReference("task-1"));
});

test("model tools: valid schemas, uniqueness and strict parameter bounds", () => {
  const names = new Set();
  for (const tool of MODEL_TOOLS) {
    assert.ok(tool.name && !names.has(tool.name), `Duplicate tool name: ${tool.name}`);
    names.add(tool.name);
    assert.ok(typeof tool.description === "string" && tool.description.length > 0);
    assert.equal(tool.parameters.type, "object");
    assert.equal(tool.parameters.additionalProperties, false);
    assert.ok(Array.isArray(tool.parameters.required));
    for (const req of tool.parameters.required) {
      assert.ok(tool.parameters.properties[req], `Missing property for required field ${req} in ${tool.name}`);
    }
  }
  assert.ok(names.has("read_nlc_context"));
  assert.ok(names.has("search_nlc_records"));
  assert.ok(names.has("wealth_month"));
  assert.ok(names.has("health_month"));
  assert.ok(names.has("create_task"));
});

test("wealth: monthToDateChange calculates opening and closing net worth across transactions", () => {
  const now = new Date("2026-11-20T12:00:00Z").getTime();
  const accounts = [{ id: "acc-1", name: "Checking", archived: false }];
  const assets = [{ id: "asset-1", name: "Index Fund", archived: false, createdAt: new Date("2026-10-01").getTime() }];

  // October transaction before current month (opening cash: 1000)
  const txs = [
    { id: "tx-1", accountId: "acc-1", kind: "income", amount: 1000, bookedAt: new Date("2026-10-15").getTime() },
    // November transaction (deposit +200)
    { id: "tx-2", accountId: "acc-1", kind: "income", amount: 200, bookedAt: new Date("2026-11-05").getTime() },
  ];
  const quotes = [];

  const change = monthToDateChange(accounts, assets, txs, quotes, now);
  assert.ok(change !== null);
  assert.equal(change.opening, 1000);
  assert.equal(change.closing, 1200);
  assert.equal(change.change, 200);

  // Empty state returns null
  assert.equal(monthToDateChange([], [], [], [], now), null);
});

test("github token: rejects invalid prefixes, spaces or oversized tokens", async () => {
  assert.throws(() => saveGitHubIssuesToken("not_a_github_pat"), /fine-grained/);
  assert.throws(() => saveGitHubIssuesToken("github_pat_with space"), /fine-grained/);
  assert.throws(() => saveGitHubIssuesToken("github_pat_" + "x".repeat(505)), /fine-grained/);
});
