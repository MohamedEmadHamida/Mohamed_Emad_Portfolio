import "server-only";
import { getSavedContent } from "./content-store";

const FILE = "content/saved.json";

export function githubConfigured() {
  return !!process.env.GITHUB_TOKEN;
}

/**
 * Commits every section saved in the dashboard to content/saved.json on GitHub.
 * Needs GITHUB_TOKEN (fine-grained token, this repo only, Contents: Read and write).
 * Optional: GITHUB_REPO (default MohamedEmadHamida/Mohamed_Emad_Portfolio), GITHUB_BRANCH (default main).
 */
export async function saveContentToGithub(): Promise<{ ok: boolean; message: string }> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return { ok: false, message: "GITHUB_TOKEN is not set in the environment variables." };
  const repo = process.env.GITHUB_REPO || "MohamedEmadHamida/Mohamed_Emad_Portfolio";
  const branch = process.env.GITHUB_BRANCH || "main";
  const url = `https://api.github.com/repos/${repo}/contents/${FILE}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "portfolio-dashboard",
  };

  const content = await getSavedContent();
  if (!Object.keys(content).length) return { ok: false, message: "Nothing saved in the dashboard yet." };
  const next = JSON.stringify(content, null, 2) + "\n";

  // The current file's sha is needed to update it (a missing file is fine, it gets created).
  let sha: string | undefined;
  const cur = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers, cache: "no-store" });
  if (cur.ok) {
    const j = (await cur.json()) as { sha: string; content: string };
    if (Buffer.from(j.content, "base64").toString("utf8") === next) return { ok: true, message: "GitHub already has the latest content." };
    sha = j.sha;
  } else if (cur.status !== 404) {
    return { ok: false, message: `GitHub refused the request (${cur.status}). Check the token and the repo name.` };
  }

  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `Save dashboard content (${Object.keys(content).join(", ")})`,
      content: Buffer.from(next, "utf8").toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) return { ok: false, message: `GitHub could not save the file (${res.status}). The token needs "Contents: Read and write" on this repo.` };
  return { ok: true, message: `Saved to GitHub (${Object.keys(content).length} sections). Vercel will redeploy.` };
}
