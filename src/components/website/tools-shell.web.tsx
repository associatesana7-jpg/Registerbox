import { ServiceFinder, SocialProof } from './directory.web';
import { Link, type Href } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { WebBrand } from "./brand.web";
import "./tools-workspace.css";
export const toolCategories = [
  { id: "pdf", name: "PDF", icon: "▤", color: "coral" },
  { id: "gst", name: "GST", icon: "₹", color: "green" },
  { id: "accounts", name: "Tax & accounts", icon: "▦", color: "purple" },
  { id: "documents", name: "Documents", icon: "▱", color: "blue" },
  { id: "business", name: "Business & writing", icon: "T", color: "yellow" },
  { id: "images", name: "Images", icon: "▧", color: "blue" },
];
export function ToolsShell({
  children,
  title = "Dashboard",
  workspace = false,
  toolbar,
}: {
  children: ReactNode;
  title?: string;
  workspace?: boolean;
  toolbar?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  function scrollToSection(id: string, smooth = true) {
    const target = document.getElementById(id);
    target?.scrollIntoView({
      block: "start",
      behavior:
        smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
    if (id === "search")
      target?.querySelector("input")?.focus({ preventScroll: true });
  }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (window.location.hash)
        scrollToSection(window.location.hash.slice(1), false);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function navigateSection(event: { preventDefault(): void }, id: string) {
    setOpen(false);
    if (title === "Dashboard") {
      event.preventDefault();
      scrollToSection(id);
    }
  }
  return (
    <div className={"tk-app"+(workspace?" tk-editor-app":"")} data-clarity-mask="true">
      <a className="tk-skip" href="#tool-main">
        Skip to tools
      </a>
      <aside className={`tk-sidebar ${open ? "is-open" : ""}`}>
        <div className="tk-brand">
          <WebBrand />
          <button
            className="tk-mobile-close"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            ×
          </button>
        </div>
        <nav aria-label="Tools navigation">
          <Link
            onPress={(event) => navigateSection(event, "search")}
            className="tk-search-link"
            href={"/tools#search" as Href}
          >
            ⌕ <span>Search all tools</span>
            <kbd>⌘ K</kbd>
          </Link>
          <Link
            className={title === "Dashboard" ? "tk-nav active" : "tk-nav"}
            href="/tools"
          >
            ⌂ <span>Home</span>
          </Link>
          <Link
            onPress={(event) => navigateSection(event, "recent")}
            className="tk-nav"
            href={"/tools#recent" as Href}
          >
            ◷ <span>Recent</span>
          </Link>
          <Link
            onPress={(event) => navigateSection(event, "favorites")}
            className="tk-nav"
            href={"/tools#favorites" as Href}
          >
            ☆ <span>Favorites</span>
          </Link>
          <small className="tk-nav-label">YOUR TOOLBOX</small>
          {[toolCategories[5], ...toolCategories.slice(0, 5)].map((c) => (
            <Link
              onPress={(event) => { if(c.id !== "images") navigateSection(event, c.id); else setOpen(false); }}
              className="tk-nav"
              key={c.id}
              href={(c.id === "images" ? "/tools/images" : `/tools#${c.id}`) as Href}
            >
              <span className={`tk-icon ${c.color}`}>{c.icon}</span>
              <span>{c.name}</span>{c.id === "images" && <small>99</small>}
              <span className="tk-chevron">›</span>
            </Link>
          ))}
          {workspace&&<div className="pe-sidebar-subnav"><Link className={title==="Photo Editor"?"is-active":""} href="/tools/photo-editor">Photo Editor</Link><Link className={title==="Screenshot Studio"?"is-active":""} href="/tools/screenshot-studio">Screenshot Studio</Link><Link href="/tools/image-compressor">Image Compressor</Link><Link href="/tools/images">All 99 →</Link></div>}
        </nav>
        <div className="tk-sidebar-bottom">
          <Link href="/">Your business. Sorted. ↗</Link>
          <div>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        </div>
      </aside>
      {open && (
        <button
          className="tk-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="tk-body">
        <header className={"tk-toolbar"+(workspace?" tk-editor-toolbar":"")}>
          {toolbar ? <><button className="tk-mobile-menu" aria-label="Open navigation" onClick={()=>setOpen(true)}>☰</button>{toolbar}</> : <>
          <button
            className="tk-mobile-menu"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            ☰
          </button>
          <span>{title}</span>
          <Link
            onPress={(event) => navigateSection(event, "search")}
            href={"/tools#search" as Href}
            className="tk-toolbar-search"
          >
            <kbd>⌘ K</kbd> search
          </Link>
          <span className="tk-local">
            <i /> Browser tools
          </span>
          <Link href="/">RegisterBox ↗</Link>
          </>}
        </header>
        <main id="tool-main" className="tk-main">
          {!workspace && !toolbar && <div className="rb-finder-row"><ServiceFinder/></div>}
          {children}
          {!workspace && !toolbar && <SocialProof/>}
        </main>
        <footer className="tk-footer">
          RegisterBox tools · Free to use{" "}
          <Link href="/">Explore RegisterBox ↗</Link>
        </footer>
      </div>
    </div>
  );
}
