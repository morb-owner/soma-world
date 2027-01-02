import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const DEFAULT_REPO = "morb-owner/soma-world";
const DEFAULT_BRANCH = "main";

export function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN?.trim() || "";
  const repo = process.env.GITHUB_REPO?.trim() || DEFAULT_REPO;
  const branch = process.env.GITHUB_BRANCH?.trim() || DEFAULT_BRANCH;
  return { token, repo, branch, configured: Boolean(token && /^[^/\s]+\/[^/\s]+$/.test(repo)) };
}

export function isGitHubConfigured(): boolean {
  return getGitHubConfig().configured;
}

export function getStorageMode(): "github" | "local" | "readonly" {
  if (isGitHubConfigured()) return "github";
  return process.env.VERCEL ? "readonly" : "local";
}

function encodeRepoPath(relPath: string): string {
  const clean = relPath.replace(/^\/+/, "").replace(/\\/g, "/");
  if (!clean || clean.includes("..")) throw new Error("INVALID_STORE_PATH");
  return clean.split("/").map(encodeURIComponent).join("/");
}

function resolveLocalPath(relPath: string): string {
  const clean = relPath.replace(/^\/+/, "").replace(/\\/g, "/");
  if (!clean.startsWith("data/") || clean.includes("..")) throw new Error("INVALID_STORE_PATH");
  const subPath = clean.slice("data/".length);
  if (!subPath) throw new Error("INVALID_STORE_PATH");
  const dataRoot = path.join(process.cwd(), "data");
  const full = path.join(dataRoot, subPath);
  if (!full.startsWith(dataRoot + path.sep)) throw new Error("INVALID_STORE_PATH");
  return full;
}

async function githubFetch(apiPath: string, init: RequestInit = {}) {
  const { token, repo } = getGitHubConfig();
  if (!token) throw new Error("GITHUB_NOT_CONFIGURED");
  const url = `https://api.github.com/repos/${repo}/${apiPath}`;
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/vnd.github+json");
  }
  headers.set("X-GitHub-Api-Version", "2022-11-28");
  headers.set("User-Agent", "soma-world-app");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(url, { ...init, headers, cache: "no-store" });
}

export type JsonReadResult<T> = { data: T; sha: string | null };

export async function readJsonFile<T>(relPath: string, fallback: T): Promise<JsonReadResult<T>> {
  const { configured, branch } = getGitHubConfig();
  if (configured) {
    const response = await githubFetch(`contents/${encodeRepoPath(relPath)}?ref=${encodeURIComponent(branch)}`);
    if (response.status === 404) return { data: fallback, sha: null };
    if (!response.ok) {
      throw new Error(`GITHUB_READ_FAILED_${response.status}`);
    }
    const payload = (await response.json()) as { content?: string; sha?: string; encoding?: string };
    if (!payload.content || payload.encoding !== "base64") return { data: fallback, sha: payload.sha ?? null };
    const decoded = Buffer.from(payload.content.replace(/\n/g, ""), "base64").toString("utf8");
    return { data: JSON.parse(decoded) as T, sha: payload.sha ?? null };
  }

  try {
    const raw = await readFile(resolveLocalPath(relPath), "utf8");
    return { data: JSON.parse(raw) as T, sha: null };
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return { data: fallback, sha: null };
    throw error;
  }
}

export async function writeJsonFile<T>(relPath: string, data: T, commitMessage: string, knownSha?: string | null): Promise<string | null> {
  const { configured, branch } = getGitHubConfig();
  const serialized = `${JSON.stringify(data, null, 2)}\n`;

  if (configured) {
    let sha = knownSha;
    if (sha === undefined) {
      const current = await readJsonFile<T>(relPath, data);
      sha = current.sha;
    }
    const message = commitMessage.includes("[skip ci]") ? commitMessage : `${commitMessage} [skip ci]`;
    const body: Record<string, unknown> = {
      message,
      content: Buffer.from(serialized, "utf8").toString("base64"),
      branch,
    };
    if (sha) body.sha = sha;

    const response = await githubFetch(`contents/${encodeRepoPath(relPath)}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    if (response.status === 409) {
      throw new Error("GITHUB_CONFLICT");
    }
    if (!response.ok) {
      throw new Error(`GITHUB_WRITE_FAILED_${response.status}`);
    }
    const result = (await response.json()) as { content?: { sha?: string } };
    return result.content?.sha ?? null;
  }

  if (process.env.VERCEL) {
    throw new Error("GITHUB_NOT_CONFIGURED");
  }

  const localPath = resolveLocalPath(relPath);
  await mkdir(path.dirname(localPath), { recursive: true });
  await writeFile(localPath, serialized, "utf8");
  return null;
}

export async function mutateJsonFile<T>(
  relPath: string,
  fallback: T,
  mutator: (current: T) => T | Promise<T>,
  commitMessage: string,
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, sha } = await readJsonFile<T>(relPath, fallback);
    const next = await mutator(data);
    try {
      await writeJsonFile(relPath, next, commitMessage, sha);
      return next;
    } catch (error) {
      if (attempt === 0 && error instanceof Error && error.message === "GITHUB_CONFLICT") {
        continue;
      }
      throw error;
    }
  }
  throw new Error("GITHUB_CONFLICT");
}

export async function writeBinaryFile(relPath: string, buffer: Buffer, commitMessage: string): Promise<void> {
  const { configured, branch } = getGitHubConfig();
  if (configured) {
    const message = commitMessage.includes("[skip ci]") ? commitMessage : `${commitMessage} [skip ci]`;
    const response = await githubFetch(`contents/${encodeRepoPath(relPath)}`, {
      method: "PUT",
      body: JSON.stringify({
        message,
        content: buffer.toString("base64"),
        branch,
      }),
    });
    if (!response.ok) throw new Error(`GITHUB_UPLOAD_FAILED_${response.status}`);
    return;
  }

  if (process.env.VERCEL) {
    throw new Error("GITHUB_NOT_CONFIGURED");
  }

  const localPath = resolveLocalPath(relPath);
  await mkdir(path.dirname(localPath), { recursive: true });
  await writeFile(localPath, buffer);
}

export async function readBinaryFile(relPath: string): Promise<Buffer | null> {
  const { configured, branch } = getGitHubConfig();
  if (configured) {
    const response = await githubFetch(`contents/${encodeRepoPath(relPath)}?ref=${encodeURIComponent(branch)}`, {
      headers: { Accept: "application/vnd.github.raw+json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GITHUB_READ_FAILED_${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  try {
    return await readFile(resolveLocalPath(relPath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteRepoFile(relPath: string, commitMessage: string): Promise<void> {
  const { configured, branch } = getGitHubConfig();
  if (configured) {
    const metaResponse = await githubFetch(`contents/${encodeRepoPath(relPath)}?ref=${encodeURIComponent(branch)}`);
    if (metaResponse.status === 404) return;
    if (!metaResponse.ok) return;
    const meta = (await metaResponse.json()) as { sha?: string };
    if (!meta.sha) return;
    const message = commitMessage.includes("[skip ci]") ? commitMessage : `${commitMessage} [skip ci]`;
    await githubFetch(`contents/${encodeRepoPath(relPath)}`, {
      method: "DELETE",
      body: JSON.stringify({ message, sha: meta.sha, branch }),
    });
    return;
  }

  if (process.env.VERCEL) return;
  try {
    await unlink(resolveLocalPath(relPath));
  } catch {
    // ignore missing file
  }
}

export function storeErrorMessage(error: unknown): { status: number; message: string } {
  const code = error instanceof Error ? error.message : "";
  if (code === "GITHUB_NOT_CONFIGURED") {
    return {
      status: 503,
      message: "لحفظ التعديلات في GitHub، أضف متغير GITHUB_TOKEN في Vercel (صلاحية Contents: Read and write) ثم اعمل Redeploy.",
    };
  }
  if (code.startsWith("GITHUB_")) {
    return {
      status: 502,
      message: "تعذّر الاتصال بمستودع GitHub. تأكد من صلاحية GITHUB_TOKEN واسم المستودع GITHUB_REPO.",
    };
  }
  return { status: 500, message: "حدث خطأ غير متوقع أثناء حفظ البيانات." };
}
