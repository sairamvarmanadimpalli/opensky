const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ClaudeCode,
  claudeArgs,
  claudeCodeModels,
} = require("../app/claude-code");
const { saveConfig } = require("../app/providers");

// Stands in for the `claude -p` process and replies from a script.
function fakeTransport(replies, seen) {
  return class {
    constructor(model, system) {
      seen.sessions.push({ model, system });
    }
    async send(content) {
      seen.turns.push(content);
      const next = replies.shift();
      if (next instanceof Error) throw next;
      return next;
    }
    close() {
      this.closed = true;
      seen.closed++;
    }
  };
}

function makeClient(replies, overrides = {}) {
  const seen = { sessions: [], turns: [], closed: 0, actions: [], done: [] };
  const errors = [];
  const client = new ClaudeCode(
    "",
    {
      model: "opus",
      preferences: "",
      arm() {},
      cancel() {},
      status() {},
      frame: async () => "data:image/png;base64,AAAA",
      act: async (steps) => {
        seen.actions.push(steps);
        return "Clicked";
      },
      done: (message) => seen.done.push(message),
      error: (message) => errors.push(message),
      ...overrides,
    },
    async () => assert.fail("no network request expected"),
    fakeTransport(replies, seen),
  );
  return { client, seen, errors };
}

test("a plan runs as desktop steps, then the screen goes back with the result", async () => {
  const { client, seen, errors } = makeClient([
    {
      subtype: "success",
      structured_output: {
        steps: [{ action: "click", x: 250, y: 500, effect: "none" }],
      },
    },
    { subtype: "success", structured_output: { reply: "Opened it." } },
  ]);
  await client.ask("Open the red one");
  assert.deepEqual(errors, []);
  assert.equal(seen.sessions.length, 1);
  assert.equal(seen.sessions[0].model, "opus");
  assert.equal(seen.actions.length, 1);
  assert.equal(seen.actions[0][0].action, "click");
  // First turn: the request and the screenshot as an image block.
  const first = seen.turns[0];
  assert.deepEqual(first[0], { type: "text", text: "Open the red one" });
  assert.deepEqual(first.at(-1), {
    type: "image",
    source: { type: "base64", media_type: "image/png", data: "AAAA" },
  });
  // Second turn: only what Claude hasn't seen, the result and the new screen.
  const second = seen.turns[1];
  assert.equal(second[0].text, "Result of your desktop steps: Clicked");
  assert.ok(second.some((b) => b.type === "image"));
  assert.ok(!second.some((b) => b.text === "Open the red one"));
  assert.deepEqual(seen.done, ["Opened it."]);
});

test("a reply without steps ends the turn without any action", async () => {
  const { client, seen } = makeClient([
    { subtype: "success", structured_output: { reply: "It's a blue page." } },
  ]);
  await client.ask("What's on screen?");
  assert.deepEqual(seen.actions, []);
  assert.deepEqual(seen.done, ["It's a blue page."]);
});

test("invalid steps from Claude never reach the desktop", async () => {
  const { client, seen, errors } = makeClient([
    {
      subtype: "success",
      structured_output: { steps: [{ action: "format_disk" }] },
    },
  ]);
  await client.ask("Do something");
  assert.deepEqual(seen.actions, []);
  assert.equal(errors.length, 1);
});

test("a failed or signed-out Claude Code shows the sign-in hint", async () => {
  const { client, errors } = makeClient([
    Error(
      "Claude Code couldn't answer. Open a terminal, run claude and sign in, then try again.",
    ),
  ]);
  await client.ask("Hello");
  assert.match(errors[0], /run claude and sign in/);
});

test("closing Opensky's client stops the Claude Code process", async () => {
  const { client, seen } = makeClient([
    { subtype: "success", structured_output: { reply: "Hi" } },
  ]);
  await client.ask("Hi");
  client.close();
  assert.equal(seen.closed, 1);
});

test("Claude Code runs with no built-in tools, MCP servers, settings or saved sessions", () => {
  const args = claudeArgs("sonnet", "Be brief.");
  const value = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(value("--tools"), "");
  assert.equal(value("--setting-sources"), "");
  assert.equal(value("--model"), "sonnet");
  assert.equal(value("--system-prompt"), "Be brief.");
  for (const flag of [
    "-p",
    "--strict-mcp-config",
    "--disable-slash-commands",
    "--no-session-persistence",
  ])
    assert.ok(args.includes(flag), flag);
  assert.ok(!args.some((a) => /dangerously|bypassPermissions/.test(a)));
  const schema = JSON.parse(value("--json-schema"));
  assert.deepEqual(Object.keys(schema.properties).sort(), ["reply", "steps"]);
});

test("Claude Code can be saved as the connection, with no key", () => {
  const storage = {
    isEncryptionAvailable: () => true,
    encryptString: () => assert.fail("no key is stored"),
  };
  const next = saveConfig(
    {},
    { provider: "claudecode", model: "opus", preferences: "" },
    storage,
    {},
  );
  assert.equal(next.provider, "claudecode");
  assert.equal(next.models.claudecode, "opus");
  assert.deepEqual(
    claudeCodeModels.map((m) => m.id),
    ["opus", "sonnet", "haiku"],
  );
});
