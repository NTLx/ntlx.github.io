import { test, expect } from "bun:test";
import { classifyGitFailure } from "../scripts/blog-git-lib.mjs";

test("P1-4 git failure classification covers the real SSH/network errors", () => {
  expect(classifyGitFailure("Connection timed out")).toBe("remote_read_transient");
  expect(classifyGitFailure("Connection reset by peer")).toBe("remote_read_transient");
  expect(classifyGitFailure("Connection closed by UNKNOWN port 65535")).toBe("remote_read_transient");
  expect(classifyGitFailure("kex_exchange_identification: Connection closed by remote host")).toBe("remote_read_transient");
  expect(classifyGitFailure("Permission denied (publickey)")).toBe("auth_failure");
  expect(classifyGitFailure("fatal: could not read Username for 'https://github.com': terminal prompts disabled")).toBe("auth_failure");
  expect(classifyGitFailure("unrelated worktree/index changes: foo")).toBe("worktree_conflict");
  expect(classifyGitFailure("existing publication checkpoint; recover its commit")).toBe("existing_commit");
  expect(classifyGitFailure("target article changed upstream since authorization")).toBe("upstream_changed");
  expect(classifyGitFailure("something else entirely")).toBe("unknown");
});

import { mkdtempSync, rmSync, writeFileSync, chmodSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchMain } from "../scripts/blog-git-lib.mjs";

function withFakeGit(errorLine, { failTimes = 1 } = {}, fn) {
  const dir = mkdtempSync(join(tmpdir(), "fake-git-"));
  const countFile = join(dir, "count");
  const script = join(dir, "git");
  writeFileSync(script, `#!/bin/sh
if [ "$1" = "fetch" ]; then
  n=0; [ -f ${JSON.stringify(countFile)} ] && n=$(cat ${JSON.stringify(countFile)})
  n=$((n+1)); echo $n > ${JSON.stringify(countFile)}
  if [ $n -le ${failTimes} ]; then echo ${JSON.stringify(errorLine)} 1>&2; exit 128; fi
  exit 0
fi
if [ "$1" = "rev-parse" ]; then echo "0123456789abcdef0123456789abcdef01234567"; exit 0; fi
exit 0
`);
  chmodSync(script, 0o755);
  const oldPath = process.env.PATH;
  process.env.PATH = dir + ":" + oldPath;
  try { return fn(() => readFileSync(countFile, "utf8").trim()); }
  finally { process.env.PATH = oldPath; rmSync(dir, { recursive: true, force: true }); }
}

test("P1-4 fetchMain retries a transient error once, not an auth failure", () => {
  withFakeGit("fatal: unable to access 'https://github.com/x': Connection timed out", { failTimes: 1 }, (count) => {
    expect(fetchMain("/tmp")).toBe("0123456789abcdef0123456789abcdef01234567");
    expect(Number(count())).toBe(2);
  });
  withFakeGit("git@github.com: Permission denied (publickey).", { failTimes: 1 }, (count) => {
    expect(() => fetchMain("/tmp")).toThrow();
    expect(Number(count())).toBe(1);
  });
});
