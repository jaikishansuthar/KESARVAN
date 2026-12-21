import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { join } from "node:path";
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 128 * 1024 * 1024 });
const secret =
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk_live_|AKIA|re_)[A-Za-z0-9_-]{20,}|postgres(?:ql)?:\/\/[^/\s:]+:[^/\s@]{6,}@|(?:api[_-]?key|access[_-]?token|secret|password)\s*["']?\s*[:=]\s*["'][A-Za-z0-9+/=_]{20,}["']/i;
const env = readdirSync(".")
  .filter((f) => /^\.env(?:\.|$)/.test(f) && f !== ".env.example")
  .flatMap((f) =>
    Object.entries(parseEnv(readFileSync(f, "utf8")))
      .filter(
        ([k, v]) =>
          /SECRET|TOKEN|PASSWORD|DATABASE_URL|RESEND_KEY/.test(k) &&
          v.length >= 8,
      )
      .map(([, v]) => v),
  );
let hits = 0,
  count = 0;
function scan(file, s) {
  count++;
  if (
    secret.test(
      s.replaceAll("postgresql://bikaner:URL_ENCODED_PASSWORD@127.0.0.1", ""),
    ) ||
    env.some((v) => s.includes(v))
  ) {
    console.error("Review indicator (redacted)", file);
    hits++;
  }
}
const files = git(
  "ls-files",
  "--cached",
  "--others",
  "--exclude-standard",
  "-z",
)
  .split("\0")
  .filter(Boolean);
for (const f of files) if (existsSync(f)) scan(f, readFileSync(f, "utf8"));
const commits = git("rev-list", "--all", "--reflog").trim().split("\n");
for (const rev of commits) {
  scan(rev.slice(0, 8), git("show", "-s", "--format=%B", rev));
  const paths = git("ls-tree", "-r", "--name-only", "-z", rev)
    .split("\0")
    .filter(Boolean);
  const data = execFileSync("git", ["cat-file", "--batch"], {
    input: paths.map((p) => rev + ":" + p + "\n").join(""),
    maxBuffer: 128 * 1024 * 1024,
  });
  let offset = 0;
  for (const p of paths) {
    const end = data.indexOf(10, offset),
      size = Number(data.toString("ascii", offset, end).split(" ")[2]);
    if (!Number.isFinite(size)) throw Error("Unreadable history object");
    scan(
      rev.slice(0, 8) + ":" + p,
      data.toString("utf8", end + 1, end + 1 + size),
    );
    offset = end + size + 2;
  }
}
const dir = ".next/static";
const bundle = existsSync(dir)
  ? readdirSync(dir, { recursive: true }).filter((f) =>
      /\.(js|map|css)$/.test(f),
    )
  : [];
for (const f of bundle) scan(f, readFileSync(join(dir, f), "utf8"));
console.log({ commits: commits.length, bundle: bundle.length, count, hits });
if (hits) process.exitCode = 1;
