const { spawn } = require("node:child_process");

const tasks = [
  ["server", "node", ["server/server.js"]],
  ["web", "node", ["web/static-server.js"]]
];

for (const [name, command, args] of tasks) {
  const child = spawn(command, args, { stdio: "pipe", shell: false });
  child.stdout.on("data", (data) => process.stdout.write(`[${name}] ${data}`));
  child.stderr.on("data", (data) => process.stderr.write(`[${name}] ${data}`));
  child.on("exit", (code) => {
    if (code !== 0) process.exitCode = code;
  });
}

process.on("SIGINT", () => process.exit(0));
