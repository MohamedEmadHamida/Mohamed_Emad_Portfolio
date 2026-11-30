import Link from "next/link";
import { SECTIONS } from "@/lib/cms-schema";
import { getSavedSections } from "@/lib/server/content-store";
import { TZ } from "@/lib/server/analytics";
import { fmtTime } from "@/lib/format";
import { SaveToGithub } from "@/components/admin/SaveToGithub";

export default async function ContentIndex() {
  const saved = await getSavedSections();
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="adm-eyebrow">Content</p>
          <h1>Edit the site</h1>
          <p className="adm-muted">Changes go live as soon as you save. Sections you never saved use the default text from the code.</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <a className="adm-btn" href="/admin/content/export" download>
            Download backup
          </a>
          <SaveToGithub />
        </div>
      </div>
      <p className="adm-note">
        Edits live in the database, not in git. "Save to GitHub" commits them to <code>content/saved.json</code> in the repo, so a fresh deploy or database keeps your changes.
      </p>
      <div className="adm-sections">
        {SECTIONS.map((s) => (
          <Link key={s.key} href={`/admin/content/${s.key}`} className="adm-section-link">
            <b>{s.title}</b>
            <span className="adm-note">{s.description}</span>
            <span className="adm-note">{saved[s.key] ? `Edited ${fmtTime(saved[s.key]!, TZ)}` : "Default"}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
