import { scrypt as scryptCallback, randomBytes, type ScryptOptions } from "node:crypto";
import { stdin, stdout } from "node:process";
const roles = new Map([["admin", "ADMIN_PASSWORD_HASH"], ["site", "SITE_PASSWORD_HASH"]]);

async function main() {
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error("شغّل pnpm secrets:hash في طرفية تفاعلية آمنة.");
  stdout.write("نوع كلمة المرور (admin أو site): ");
  let role = "";
  for await (const line of readlineLines()) { role = line.trim(); break; }
  const envName = roles.get(role);
  if (!envName) throw new Error("اكتب admin أو site.");
  const password = await readHidden(`أدخل كلمة مرور ${role}: `);
  const minimum = role === "admin" ? 12 : 12;
  if (password.length < minimum || password.length > 128) throw new Error("استخدم كلمة مرور من 12 إلى 128 حرفًا.");
  const salt = randomBytes(16);
  const derived = await new Promise<Buffer>((resolve, reject) => {
    const options: ScryptOptions = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
    scryptCallback(password, salt, 64, options, (error, result) => error ? reject(error) : resolve(result as Buffer));
  });
  const hash = `scrypt$16384$8$1$${salt.toString("base64url")}$${derived.toString("base64url")}`;
  stdout.write(`\n${envName}=${hash}\n`);
  stdout.write("انسخ سطر الـhash فقط إلى مدير الأسرار. لن تُطبع كلمة المرور.\n");
}

async function* readlineLines() {
  stdin.setEncoding("utf8");
  let buffer = "";
  for await (const chunk of stdin) {
    buffer += chunk;
    const index = buffer.indexOf("\n");
    if (index >= 0) { yield buffer.slice(0, index); return; }
  }
}

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onKey = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\u0003") { cleanup(); reject(new Error("أُلغي الإدخال.")); return; }
        if (char === "\r" || char === "\n") { cleanup(); resolve(value); return; }
        if (char === "\u007f" || char === "\b") { value = value.slice(0, -1); continue; }
        if (char >= " ") value += char;
      }
    };
    function cleanup() { stdin.off("data", onKey); stdin.setRawMode(false); stdin.pause(); stdout.write("\n"); }
    stdin.on("data", onKey);
  });
}

main().catch((error: unknown) => { stdout.write(`${error instanceof Error ? error.message : "تعذّر إنشاء الـhash."}\n`); process.exitCode = 1; });
