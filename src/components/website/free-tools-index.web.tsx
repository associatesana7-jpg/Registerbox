import { IMAGE_TOOLS } from "@/lib/image-tool-catalog";
import { ImageDrop } from "./image-tool-page.web";
import { pdfToolPath, PDF_TOOL_ROUTES } from "@/lib/pdf-tool-routes";
import { Link, type Href } from "expo-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { TAX_TOOLS } from "@/lib/tax-tool-content";
import { CA_TOOL_GROUPS } from "@/lib/ca-tool-catalog";
import { ALL_PDF_TOOLS } from "@/lib/pdf-tool-content";
import { PdfDrop } from "./pdf-drop.web";
import { gstIntroVideo } from "@/data/gst-intro-video";
import { Seo, siteUrl } from "./seo.web";
import { ToolsShell, toolCategories } from "./tools-shell.web";
type Tool = {
  id: string;
  name: string;
  detail: string;
  href: string;
  icon: string;
};
const pdf: Tool[] = ALL_PDF_TOOLS.map((t) => ({
  ...t,
  href: pdfToolPath(t.id),
}));
pdf.push({
  id: "converter",
  name: "PDF & Office converter",
  detail: "Convert images, Word, Excel, slides and PDF.",
  href: "/tools/pdf-converter",
  icon: "⇄",
});
pdf.push(...PDF_TOOL_ROUTES.filter(t => t.kind === "converter").map(t => ({ id: t.id, name: t.name, detail: t.description, href: pdfToolPath(t.id), icon: "⇄" })));
const taxTools = TAX_TOOLS.map((t) => ({
  id: t.id,
  name: t.name,
  detail: t.intro,
  href: `/tools/${t.id}`,
  icon: "₹",
}));
const ca = CA_TOOL_GROUPS.flatMap((g) =>
  g.tools.map((t) => ({
    id: t.id,
    name: t.name,
    detail: t.intro,
    href: `/tools/${t.id}`,
    icon: "▦",
    group: g.id,
  })),
);
const groups = [
  { ...toolCategories[5], description: "Edit, resize, convert and create images privately. 99 workflows for photos and screenshots.", tools: IMAGE_TOOLS.map(t => ({ id:t.id, name:t.name, detail:t.description, href:t.path, icon:"▧" })) },
  {
    ...toolCategories[0],
    description:
      "Work with PDFs privately. Merge, split, organise and convert.",
    tools: pdf,
  },
  {
    ...toolCategories[1],
    description: "Calculate, check and prepare your GST records.",
    tools: [
      ...taxTools.filter((t) => /gst|hsn/.test(t.id)),
      ...ca.filter((t) => t.group === "gst-checks"),
    ],
  },
  {
    ...toolCategories[2],
    description: "Useful numbers for accountants and businesses in India.",
    tools: [
      ...taxTools.filter((t) => !/gst|hsn/.test(t.id)),
      ...ca.filter((t) => t.group === "tax-and-accounts"),
    ],
  },
  {
    ...toolCategories[3],
    description: "Less time moving numbers between documents.",
    tools: ca.filter((t) => t.group === "documents-and-reconciliation"),
  },
  {
    ...toolCategories[4],
    description: "Find the next step. Write in your own language.",
    tools: [
      {
        id: "business-licence-checker",
        name: "Business licence checker",
        detail: "Build a starting checklist with official sources.",
        href: "/tools/business-licence-checker",
        icon: "▣",
      },
      {
        id: "indian-language-typing",
        name: "Indian language typing",
        detail: "Type familiar sounds and write in Indian scripts.",
        href: "/tools/indian-language-typing",
        icon: "T",
      },
    ],
  },
];
const all = groups.flatMap((g) => g.tools);
function useStoredList<T>(key: string): [T[], (items: T[]) => void] {
  const raw = useSyncExternalStore(
    (callback) => {
      window.addEventListener("storage", callback);
      window.addEventListener("rb-tools-storage", callback);
      return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener("rb-tools-storage", callback);
      };
    },
    () => {
      try {
        return localStorage.getItem(key) || "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]",
  );
  let items: T[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) items = parsed;
  } catch {}
  return [
    items,
    (next) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new Event("rb-tools-storage"));
      } catch {}
    },
  ];
}
export default function FreeToolsIndex() {
  const [query, setQuery] = useState("");
  const [uploadKind, setUploadKind] = useState("pdf");
  const [favorites, setFavorites] = useStoredList<string>("rb-tool-favorites");
  const [recent, setRecent] = useStoredList<{ name: string; date: string }>(
    "rb-pdf-recent",
  );
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        search.current?.focus();
        search.current?.scrollIntoView({ block: "center" });
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function star(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((t) => t !== id)
      : [...favorites, id];
    setFavorites(next);
  }
  function card(t: Tool, color: string, featured = false) {
    return (
      <article
        className={`tk-card ${featured ? "tk-featured" : ""}`}
        key={t.id}
      >
        {featured && (
          <>
            <div className="tk-card-label">
              PDF <span>Featured</span>
            </div>
            <Link
              href={t.href as Href}
              className={`tk-art ${color}`}
              aria-label={`Open ${t.name}`}
            >
              <div className={`tk-paper art-${t.id}`}>
                {t.id === "compress" ? (
                  <>
                    <s>12.4 MB</s>
                    <b>↓</b>
                    <strong>Smaller PDF</strong>
                  </>
                ) : t.id === "merge" ? (
                  <>
                    <b>1 + 2 + 3</b>
                    <strong>One document</strong>
                  </>
                ) : (
                  <>
                    <b>1 &nbsp; 2 &nbsp; 3</b>
                    <strong>Arrange your pages ↻</strong>
                  </>
                )}
              </div>
            </Link>
          </>
        )}
        <div className="tk-card-content">
          <Link href={t.href as Href}>
            <span className={`tk-icon ${color}`}>{t.icon}</span>
            <h3>{t.name}</h3>
            <p>{t.detail}</p>
            {featured && <span className="tk-open">Open →</span>}
          </Link>
          <button
            className={`tk-star ${favorites.includes(t.id) ? "selected" : ""}`}
            aria-label={`${favorites.includes(t.id) ? "Unpin" : "Pin"} ${t.name}`}
            aria-pressed={favorites.includes(t.id)}
            onClick={() => star(t.id)}
          >
            {favorites.includes(t.id) ? "★" : "☆"}
          </button>
        </div>
      </article>
    );
  }
  return (
    <ToolsShell>
      <Seo
        title="Free Image, PDF, GST & Accounting Tools | RegisterBox"
        description="Free browser tools for PDF pages, GST, tax and accounting. Merge, split, organise and convert PDFs. No login."
        path="/tools"
        schema={[
          {
            "@type": "ItemList",
            numberOfItems: all.length,
            itemListElement: all.map((t, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: t.name,
              url: siteUrl + t.href,
            })),
          },
        ]}
      />
      <section className="tk-hero">
        <div>
          <div className="tk-kicker">
            <i /> RegisterBox · Your everyday toolbox
          </div>
          <h1>
            Less busywork.
            <br />
            More <mark>done.</mark>
          </h1>
          <h2>Useful tools. Right in your browser.</h2>
          <p>
            Images. PDFs. Documents. GST. Tax. Simple tools that help you get on with
            your day. Free to use, with no sign-up.
          </p>
          <div className="tk-mode-list" aria-label="Upload file type"><button aria-pressed={uploadKind === "pdf"} onClick={() => setUploadKind("pdf")}>PDF files</button><button aria-pressed={uploadKind === "images"} onClick={() => setUploadKind("images")}>Images · 99 tools</button></div>{uploadKind === "pdf" ? <PdfDrop /> : <ImageDrop />}
        </div>
        <aside className="tk-video">
          <div className="tk-card-label">
            MADE FOR YOUR BUSINESS <span>RegisterBox</span>
          </div>
          <video
            controls
            playsInline
            preload="none"
            poster={gstIntroVideo.poster}
            width="1440"
            height="1080"
            aria-label={gstIntroVideo.title}
          >
            <source src={gstIntroVideo.src} type="video/mp4" />
          </video>
          <div>
            <h2>
              Your business.
              <br />
              Sorted.
            </h2>
            <p>See how RegisterBox helps you review and manage GST returns.</p>
            <p className="tk-fine">
              72-second app walkthrough. Sample business and illustrative
              results; no government submission.
            </p>
            <Link href={gstIntroVideo.watchPath as Href}>
              Watch the full walkthrough & transcript →
            </Link>
            <Link href={"/services/gst-returns" as Href}>
              Get help with GST returns ↗
            </Link>
          </div>
        </aside>
      </section>
      <section className="tk-section">
        <div className="tk-section-title">
          <h2>Quick actions</h2>
          <hr />
        </div>
        <div className="tk-quick">
          {[
            pdf[1],
            pdf[3],
            pdf[2],
            pdf[0],
            taxTools[0],
            all[all.length - 1],
          ].map((t) => (
            <Link key={t.id} href={t.href as Href}>
              <span
                className={`tk-icon ${pdf.includes(t) ? "coral" : "green"}`}
              >
                {t.icon}
              </span>
              {t.name}
              <span>↗</span>
            </Link>
          ))}
        </div>
      </section>
      <div className="tk-personal">
        <section id="recent">
          <div className="tk-section-title">
            <h2>Recent files</h2>
            <hr />
            {recent.length > 0 && (
              <button
                onClick={() => {
                  setRecent([]);
                }}
              >
                Clear
              </button>
            )}
          </div>
          <div className="tk-empty">
            <h3>
              {recent.length ? "Pick up your next task" : "A fresh start."}
            </h3>
            {recent.length ? (
              recent.map((r, i) => (
                <p key={i}>
                  {r.name} <small>{r.date}</small>
                </p>
              ))
            ) : (
              <p>
                PDF names appear here after you open them. Only names and dates
                are kept in this browser.
              </p>
            )}
            <small>
              Files are never saved here. Choose the original file again to
              continue.
            </small>
          </div>
        </section>
        <section id="favorites">
          <div className="tk-section-title">
            <h2>Your tools</h2>
            <hr />
          </div>
          <div className="tk-favorites">
            {favorites.length ? (
              all
                .filter((t) => favorites.includes(t.id))
                .map((t) => (
                  <Link key={t.id} href={t.href as Href}>
                    ★ {t.name} →
                  </Link>
                ))
            ) : (
              <>
                <span>☆</span>
                <h3>Keep your favourites close.</h3>
                <p>
                  Tap the star on any tool. Your choices stay in this browser.
                </p>
              </>
            )}
          </div>
        </section>
      </div>
      <section className="tk-section" id="search">
        <label className="tk-catalog-search">
          ⌕{" "}
          <input
            ref={search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${all.length} tools…`}
            aria-label="Search tools"
          />
          <kbd>⌘ K</kbd>
        </label>
        {query && (
          <p role="status">
            {
              all.filter((t) =>
                (t.name + " " + t.detail)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ).length
            }{" "}
            matching tools
          </p>
        )}
      </section>
      {groups.map((g, i) => {
        const visible = g.tools.filter((t) =>
          (t.name + " " + t.detail).toLowerCase().includes(query.toLowerCase()),
        );
        if (!visible.length) return null;
        return (
          <section
            className={`tk-category ${g.id === "pdf" ? "tk-pdf-category" : ""}`}
            id={g.id}
            key={g.id}
          >
            <div className="tk-category-heading">
              <div>
                <span className="tk-kicker">
                  <span className={`tk-number ${g.color}`}>0{i + 1}</span>
                  {g.name}
                </span>
                <h2>{g.name} tools</h2>
                <p>{g.description}{g.id === "accounts" && <> <Link href="/tools/ca-tools">Browse all CA tools →</Link></>}</p>
              </div>
              <div className="tk-count">
                <b>{visible.length}</b>
                <span>tools</span>
              </div>
            </div>
            <div className="tk-tool-grid">
              {visible.map((t, j) =>
                card(t, g.color, g.id === "pdf" && j < 3 && !query),
              )}
            </div>
          </section>
        );
      })}
    </ToolsShell>
  );
}
