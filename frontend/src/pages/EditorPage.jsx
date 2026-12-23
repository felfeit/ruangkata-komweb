import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MDXEditor } from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import { del, get, post, put } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import { Notice } from "../components/ui";
import PublishDialog from "../components/PublishDialog";
import { DocCtx } from "../features/editor/EditorTitleBlock";
import EditorHeader from "../features/editor/EditorHeader";
import { createEditorPlugins } from "../features/editor/editorPlugins";

export default function EditorPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [doc, setDoc] = useState({
    title: "",
    subtitle: "",
    contentMarkdown: "",
    topics: [],
  });
  const [cover, setCover] = useState(null);
  const [hadSavedCover, setHadSavedCover] = useState(false);
  const [articleId, setArticleId] = useState(id || null);
  const [status0, setStatus0] = useState("");
  const [saved, setSaved] = useState("saved");
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [dialog, setDialog] = useState(false);
  const [error, setError] = useState("");

  const updateCover = (next) => {
    setCover((prev) => {
      if (prev?.isNew && prev.url) URL.revokeObjectURL(prev.url);
      return next;
    });
    setSaved("unsaved");
  };

  useEffect(() => {
    return () => {
      if (cover?.isNew && cover.url) URL.revokeObjectURL(cover.url);
    };
  }, [cover]);

  const edit = (patch) => {
    setDoc((d) => ({ ...d, ...patch }));
    setSaved("unsaved");
  };

  useEffect(() => {
    if (!id) return;
    get("/articles/my?limit=50")
      .then((j) => {
        const a = j.data.find((x) => x.id === id);
        if (!a) throw new Error("Artikel tidak ditemukan.");
        setDoc({
          title: a.title,
          subtitle: a.subtitle || "",
          contentMarkdown: a.contentMarkdown,
          topics: a.topics || [],
        });
        if (a.coverImageUrl) {
          setCover({ url: a.coverImageUrl, file: null, isNew: false });
          setHadSavedCover(true);
        } else {
          setCover(null);
          setHadSavedCover(false);
        }
        setStatus0(a.status);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const save = async (intent) => {
    if (busyRef.current) return;
    const title = doc.title.trim();
    if (!title) return setError("Judul wajib diisi.");
    if (!doc.contentMarkdown.trim())
      return setError("Isi artikel wajib diisi.");
    const status = intent === "publish" ? "PUBLISHED" : status0 || "DRAFT";
    busyRef.current = true;
    setBusy(true);
    setError("");
    setSaved("saving");
    try {
      const body = {
        title,
        subtitle: doc.subtitle.trim(),
        contentMarkdown: doc.contentMarkdown,
        topics: doc.topics,
        status,
      };
      const j = articleId
        ? await put(`/articles/${articleId}`, body)
        : await post("/articles", { ...body, categoryId: null });
      const art = j?.data;
      const savedId = art?.id || articleId;
      if (savedId) setArticleId(savedId);

      if (savedId && cover?.file) {
        const fd = new FormData();
        fd.append("image", cover.file);
        const up = await post(`/articles/${savedId}/cover-image`, fd);
        if (cover.isNew && cover.url) URL.revokeObjectURL(cover.url);
        const remoteUrl = up?.data?.coverImageUrl || null;
        setCover(
          remoteUrl ? { url: remoteUrl, file: null, isNew: false } : null,
        );
        setHadSavedCover(Boolean(remoteUrl));
      } else if (savedId && !cover && hadSavedCover) {
        await del(`/articles/${savedId}/cover-image`);
        setHadSavedCover(false);
      }

      setStatus0(status);
      setSaved("saved");
      if (intent === "publish")
        nav(art?.slug ? `/artikel/${art.slug}` : "/saya");
    } catch (e) {
      setError(e.message);
      setSaved("unsaved");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const openPublish = () => {
    if (!doc.title.trim()) return setError("Judul wajib diisi.");
    if (!doc.contentMarkdown.trim())
      return setError("Isi artikel wajib diisi.");
    setError("");
    setDialog(true);
  };

  const plugins = useMemo(() => createEditorPlugins(), []);

  if (loading) {
    return (
      <main className="wrap">
        <p className="empty">Memuat artikel…</p>
      </main>
    );
  }

  return (
    <div className="ed">
      <EditorHeader
        status={status0}
        saved={saved}
        busy={busy}
        user={user}
        onSaveDraft={() => save("draft")}
        onOpenPublish={openPublish}
      />
      {!dialog && (
        <div className="wrap">
          <Notice>{error}</Notice>
        </div>
      )}
      <DocCtx.Provider value={{ doc, edit, cover, updateCover }}>
        <MDXEditor
          className="mdx-full"
          contentEditableClassName="mdx-content"
          markdown={doc.contentMarkdown}
          placeholder="Mulai menulis…"
          suppressHtmlProcessing
          onChange={(md) => edit({ contentMarkdown: md })}
          plugins={plugins}
        />
      </DocCtx.Provider>
      {dialog && (
        <PublishDialog
          doc={doc}
          setDoc={(d) => {
            setDoc(d);
            setSaved("unsaved");
          }}
          user={user}
          cover={cover}
          busy={busy}
          error={error}
          onPublish={() => save("publish")}
          onClose={() => setDialog(false)}
        />
      )}
    </div>
  );
}
