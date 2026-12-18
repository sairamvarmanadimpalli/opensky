// Claude Code as the AI, with the plan somebody already signed in to. Opensky
// runs the person's own `claude` CLI headless, with every built-in tool and MCP
// server switched off. Claude answers with a structured plan, and Opensky
// checks and runs it exactly like a desktop tool call from any other service.
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { homedir, tmpdir } = require("node:os");
const { join, delimiter } = require("node:path");
const { existsSync } = require("node:fs");
const { WhisperGateway } = require("./vercel");
const { tool } = require("./commands");
const { takeProviderEnvironment } = require("./providers");

const endpoint = "claude-code:session";
const signIn =
  "Claude Code couldn't answer. Open a terminal, run claude and sign in, then try again.";

function claudeCommand() {
  const win = process.platform === "win32";
  const home = homedir();
  const name = win ? "claude.exe" : "claude";
  const folders = [
    join(home, ".local", "bin"),
    join(home, ".claude", "local"),
    ...(win
      ? [
          join(
            process.env.APPDATA || home,
            "npm",
            "node_modules",
            "@anthropic-ai",
            "claude-code",
            "bin",
          ),
        ]
      : ["/opt/homebrew/bin", "/usr/local/bin"]),
    ...(process.env.PATH || "").split(delimiter),
  ];
  for (const dir of folders.filter(Boolean)) {
    const file = join(dir, name);
    if (existsSync(file)) return file;
  }
  throw Error("Install Claude Code and sign in with claude first.");
}

// Either a final answer or the next batch of desktop steps.
const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    reply: {
      type: "string",
      description: "Your answer to the user. Leave out steps when you reply.",
    },
    steps: tool.parameters.properties.steps,
  },
};

function claudeArgs(model, system) {
  return [
    "-p",
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--verbose",
    // No shell, files, web, MCP, skills or saved settings. Only the plan.
    "--tools",
    "",
    "--strict-mcp-config",
    "--setting-sources",
    "",
    "--disable-slash-commands",
    "--no-session-persistence",
    "--model",
    model,
    "--effort",
    "low",
    "--system-prompt",
    system,
    "--json-schema",
    JSON.stringify(schema),
  ];
}

// One running `claude -p` conversation. Turns are sent one at a time.
class Session {
  constructor(model, system) {
    const env = { ...process.env };
    // Keys stay with Opensky. Claude Code uses the plan it's signed in to.
    takeProviderEnvironment(env);
    delete env.CLAUDECODE;
    this.child = spawn(claudeCommand(), claudeArgs(model, system), {
      env,
      cwd: tmpdir(),
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    this.child.once("error", () =>
      this.close("Could not launch Claude Code. Check the CLI installation."),
    );
    this.child.once("exit", () => this.close("Claude Code stopped."));
    this.child.stdin.on("error", () =>
      this.close("Lost the connection to Claude Code."),
    );
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      if (msg?.type !== "result" || !this.waiting) return;
      const { resolve, reject } = this.waiting;
      this.waiting = null;
      if (msg.is_error || msg.subtype !== "success") reject(Error(signIn));
      else resolve(msg);
    });
  }
  send(content) {
    if (this.closed) return Promise.reject(Error("Claude Code stopped."));
    if (this.waiting) return Promise.reject(Error("Claude Code is busy."));
    return new Promise((resolve, reject) => {
      this.waiting = { resolve, reject };
      this.child.stdin.write(
        JSON.stringify({ type: "user", message: { role: "user", content } }) +
          "\n",
      );
    });
  }
  close(message) {
    if (this.closed) return;
    this.closed = true;
    this.waiting?.reject(Error(message || "Cancelled"));
    this.waiting = null;
    this.child.stdin.end();
    this.child.kill();
  }
}

// Chat Completions content, as Claude content blocks.
function blocks(content) {
  if (typeof content === "string") return [{ type: "text", text: content }];
  return content.flatMap((part) => {
    if (part.type === "text") return [{ type: "text", text: part.text }];
    const url = part.type === "image_url" && part.image_url?.url;
    const image =
      typeof url === "string" &&
      /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        url,
      );
    if (image)
      return [
        {
          type: "image",
          source: { type: "base64", media_type: image[1], data: image[2] },
        },
      ];
    return [];
  });
}

class ClaudeCode extends WhisperGateway {
  static label = "Claude Code";
  static endpoint = endpoint;

  constructor(key, callbacks, request = fetch, Transport = Session) {
    // Speech still goes to the local Whisper server through `request`.
    super(key, callbacks, (url, init) =>
      url === endpoint ? this.exchange(init) : request(url, init),
    );
    this.Transport = Transport;
    this.calls = 0;
  }
  // The conversation lives in Claude Code, so send only what it hasn't seen.
  async exchange({ body, signal }) {
    const { tools } = JSON.parse(body);
    // The same array grows during one request, so it tells turns apart.
    const messages = this.outgoing;
    const system = messages[0]?.role === "system" ? messages[0].content : "";
    const fresh = messages !== this.lastMessages;
    const from = fresh ? messages.length - 1 : this.sent;
    const content = [];
    if (!tools && system)
      content.push({
        type: "text",
        text: system + "\nNo desktop actions are available. Reply only.",
      });
    for (const message of messages.slice(from)) {
      if (message.role === "user") content.push(...blocks(message.content));
      if (message.role === "tool")
        content.push({
          type: "text",
          text: "Result of your desktop steps: " + message.content,
        });
    }
    this.lastMessages = messages;
    this.sent = messages.length;
    if (!this.session || this.session.closed)
      this.session = new this.Transport(this.model, system);
    const session = this.session;
    const stop = () => session.close();
    signal?.addEventListener("abort", stop, { once: true });
    let result;
    try {
      result = await session.send(content);
    } catch (e) {
      if (signal?.aborted) throw signal.reason;
      throw e;
    } finally {
      signal?.removeEventListener("abort", stop);
    }
    const plan = result.structured_output || {};
    if (tools && Array.isArray(plan.steps) && plan.steps.length)
      return {
        ok: true,
        message: {
          role: "assistant",
          content: null,
          tool_calls: [
            {
              id: "claude-code-" + ++this.calls,
              type: "function",
              function: {
                name: tool.name,
                arguments: JSON.stringify({ steps: plan.steps }),
              },
            },
          ],
        },
      };
    const reply =
      typeof plan.reply === "string" && plan.reply.trim()
        ? plan.reply
        : typeof result.result === "string"
          ? result.result
          : "";
    return { ok: true, message: { role: "assistant", content: reply } };
  }
  payload(messages, dialogue) {
    this.outgoing = messages;
    return super.payload(messages, dialogue);
  }
  // Show Claude Code's own messages. Only timeouts get the general wording.
  failure(error) {
    return error?.name === "TimeoutError" || !error?.message
      ? super.failure(error)
      : error.message;
  }
  read(res) {
    return res.message;
  }
  close() {
    super.close();
    this.session?.close();
  }
}

// The aliases Claude Code keeps pointed at the latest of each model.
const claudeCodeModels = ["opus", "sonnet", "haiku"].map((id) => ({ id }));

module.exports = {
  ClaudeCode,
  Session,
  claudeCommand,
  claudeArgs,
  claudeCodeModels,
};
