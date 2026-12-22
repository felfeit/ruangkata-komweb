import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  MDXEditor, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin, markdownShortcutPlugin,
  linkPlugin, linkDialogPlugin, tablePlugin, toolbarPlugin, realmPlugin, addTopAreaChild$,
  UndoRedo, BlockTypeSelect, BoldItalicUnderlineToggles, StrikeThroughSupSubToggles, CodeToggle,
  ListsToggle, CreateLink, InsertTable, Separator,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import { get, post, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Avatar, Icon, Logo, Notice } from "../components/ui";
import PublishDialog from "../components/PublishDialog";

const DocCtx = createContext(null);

// Cover, judul, dan subjudul tampil di dalam editor (di bawah toolbar), seperti desain.
function TitleBlock() {
  const { doc, edit, cover, setCover } = useContext(DocCtx);
  const file = useRef(null);
  const grow = (e) => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; };
  const noEnter = (e) => e.key === "Enter" && e.preventDefault();
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 10 * 1024 * 1024) return alert("Gunakan JPEG, PNG, atau WebP maksimal 10 MB.");
    setCover({ url: URL.createObjectURL(f), file: f });
  };
  return (
    <div className="tblock">
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
      {cover ? (
        <>
          <div className="cover">
            <img src={cover.url} alt="" />
            <div className="cbtns"><button type="button" onClick={() => file.current.click()}>Change cover</button><button type="button" onClick={() => setCover(null)}>Remove</button></div>
          </div>
          <p className="muted small">Cover baru tampil sebagai pratinjau; penyimpanannya menunggu fitur upload di backend.</p>
        </>
      ) : <button type="button" className="addcover" onClick={() => file.current.click()}><Icon n="plus" />Add cover</button>}
      <textarea className="ttitle" rows={1} maxLength={100} placeholder="Title" value={doc.title} aria-label="Title"
        onChange={(e) => { grow(e); edit({ title: e.target.value }); }} onKeyDown={noEnter} />
      <textarea className="tsub" rows={1} maxLength={140} placeholder="Add subtitle…" value={doc.subtitle} aria-label="Subtitle"
        onChange={(e) => { grow(e); edit({ subtitle: e.target.value }); }} onKeyDown={noEnter} />
    </div>
  );
}
const titleBlockPlugin = realmPlugin({ init(realm) { realm.pubIn({ [addTopAreaChild$]: TitleBlock }); } });

export default function EditorPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [doc, setDoc] = useState({ title: "", subtitle: "", contentMarkdown: "", topics: [] });
  const [cover, setCover] = useState(null);
  const [articleId, setArticleId] = useState(id || null);
  const [status0, setStatus0] = useState("");
  const [saved, setSaved] = useState("saved");
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [error, setError] = useState("");

  const edit = (patch) => { setDoc((d) => ({ ...d, ...patch })); setSaved("unsaved"); };

  // Draft tidak bisa diambil lewat GET /articles/:id (hanya PUBLISHED), jadi cari di /articles/my.
  useEffect(() => {
    if (!id) return;
    get("/articles/my?limit=50")
      .then((j) => {
        const a = j.data.find((x) => x.id === id);
        if (!a) throw new Error("Artikel tidak ditemukan.");
        setDoc({ title: a.title, subtitle: a.subtitle || "", contentMarkdown: a.contentMarkdown, topics: a.topics || [] });
        setStatus0(a.status);
      })
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [id]);

  // intent "draft": simpan tanpa mengubah status (artikel terbit tetap terbit). "publish": terbitkan.
  const save = async (intent) => {
    const title = doc.title.trim();
    if (!title) return setError("Judul wajib diisi.");
    if (!doc.contentMarkdown.trim()) return setError("Isi artikel wajib diisi.");
    const status = intent === "publish" ? "PUBLISHED" : status0 || "DRAFT";
    setBusy(true); setError(""); setSaved("saving");
    try {
      const body = { title, subtitle: doc.subtitle.trim(), contentMarkdown: doc.contentMarkdown, topics: doc.topics, status };
      const j = articleId ? await put(`/articles/${articleId}`, body) : await post("/articles", { ...body, categoryId: null });
      const art = j?.data;
      if (art?.id) setArticleId(art.id);
      setStatus0(status); setSaved("saved");
      if (intent === "publish") nav(art?.slug ? `/artikel/${art.slug}` : "/saya");
    } catch (e) { setError(e.message); setSaved("unsaved"); } finally { setBusy(false); }
  };

  const openPublish = () => {
    if (!doc.title.trim()) return setError("Judul wajib diisi.");
    if (!doc.contentMarkdown.trim()) return setError("Isi artikel wajib diisi.");
    setError(""); setDialog(true);
  };

  const plugins = useMemo(() => [
    headingsPlugin(), listsPlugin(), quotePlugin(), thematicBreakPlugin(), linkPlugin(), linkDialogPlugin(),
    tablePlugin(), markdownShortcutPlugin(),
    toolbarPlugin({
      toolbarClassName: "mdx-toolbar",
      toolbarContents: () => (
        <>
          <UndoRedo /><Separator />
          <BlockTypeSelect /><Separator />
          <BoldItalicUnderlineToggles options={["Bold", "Italic"]} />
          <StrikeThroughSupSubToggles options={["Strikethrough"]} />
          <CodeToggle /><Separator />
          <CreateLink /><InsertTable /><Separator />
          <ListsToggle />
        </>
      ),
    }),
    titleBlockPlugin(),
  ], []);

  if (loading) return <main className="wrap"><p className="empty">Memuat…</p></main>;
  const pill = { saved: "Saved", saving: "Saving…", unsaved: "Unsaved" }[saved];
  return (
    <div className="ed">
      <header className="edbar">
        <div className="edbar-in">
          <Logo />
          <span className="edtxt">{status0 === "PUBLISHED" ? "Published" : "Draft"}</span>
          <span className="vdiv" />
          <span className="savedpill">{pill}</span>
          <div className="edright">
            <button className="btn ghost" disabled={busy} onClick={() => save("draft")}>Save Draft</button>
            <button className="btn" disabled={busy} onClick={openPublish}>Publish</button>
            <Avatar name={user?.name || user?.username} size={36} />
          </div>
        </div>
      </header>
      {!dialog && <div className="wrap"><Notice>{error}</Notice></div>}
      <DocCtx.Provider value={{ doc, edit, cover, setCover }}>
        <MDXEditor
          className="mdx-full" contentEditableClassName="mdx-content"
          markdown={doc.contentMarkdown} placeholder="Start writing…" suppressHtmlProcessing
          onChange={(md) => edit({ contentMarkdown: md })} plugins={plugins}
        />
      </DocCtx.Provider>
      {dialog && (
        <PublishDialog doc={doc} setDoc={(d) => { setDoc(d); setSaved("unsaved"); }} user={user} cover={cover} busy={busy} error={error}
          onPublish={() => save("publish")} onClose={() => setDialog(false)} />
      )}
    </div>
  );
}