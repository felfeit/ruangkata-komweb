import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { get } from "../lib/api";
import { useAuth } from "../features/auth/AuthContext";
import Comments from "../components/Comments";
import { BookmarkButton, LikeButton } from "../components/Actions";
import { Avatar, Icon, Notice } from "../components/ui";
import { ArticleDetailSkeleton } from "../components/Skeleton";
import { formatDate, renderMarkdown } from "../lib/utils";
import AuthorBox from "../features/articles/AuthorBox";

export default function ArticlePage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [a, setA] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [total, setTotal] = useState(0);
  const { hash } = useLocation();

  const goToComments = () => {
    const box = document.getElementById("komentar");
    box?.scrollIntoView({ behavior: "smooth" });
    box?.querySelector("textarea")?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (a && hash === "#komentar") goToComments();
  }, [a?.id, hash]);

  useEffect(() => {
    setA(null);
    setError("");
    setActionError("");
    setTotal(0);
    get(`/articles/${slug}`)
      .then((j) => setA(j.data))
      .catch((e) =>
        setError(
          e.status === 404
            ? "Artikel tidak ditemukan atau belum terbit."
            : e.message,
        ),
      );
  }, [slug]);

  if (error) {
    return (
      <main className="wrap read">
        <Notice>{error}</Notice>
        <Link to="/">Kembali ke beranda</Link>
      </main>
    );
  }

  if (!a) {
    return (
      <main className="wrap read">
        <ArticleDetailSkeleton />
      </main>
    );
  }

  const author = a.author || a.user;
  const authorName = author?.name || author?.username || "Penulis";

  return (
    <main className="wrap read" style={{ paddingBottom: 100 }}>
      <article>
        <h1 className="title">{a.title}</h1>
        {a.subtitle && <p className="subtitle">{a.subtitle}</p>}
        <div className="byline">
          <Avatar name={authorName} size={36} src={author?.profileImageUrl} />
          <div>
            <b>
              {author?.username ? (
                <Link to={`/u/${author.username}`}>{authorName}</Link>
              ) : (
                authorName
              )}
            </b>
            <span>{formatDate(a.publishedAt)}</span>
          </div>
        </div>
        {a.coverImageUrl && (
          <figure className="coverfig">
            <img src={a.coverImageUrl} alt="" />
          </figure>
        )}
        <div
          className="prose"
          dangerouslySetInnerHTML={{
            __html: renderMarkdown(a.contentMarkdown),
          }}
        />
        {a.topic && (
          <div className="tags">
            <span className="tag">{a.topic.name}</span>
          </div>
        )}
      </article>
      <AuthorBox author={author} />
      <Notice>{actionError}</Notice>
      <Comments articleId={a.id} onTotal={setTotal} />
      <div className="floatbar">
        <LikeButton key={`l${a.id}`} article={a} onError={setActionError} />
        {user ? (
          <button
            type="button"
            className="act-btn"
            onClick={goToComments}
            aria-label="Ke kolom komentar"
          >
            <Icon n="chat" />
            <span>{total}</span>
          </button>
        ) : (
          <span className="act-btn" aria-label={`${total} komentar`}>
            <Icon n="chat" />
            <span>{total}</span>
          </span>
        )}
        <BookmarkButton
          key={`b${a.id}`}
          article={a}
          label="Simpan"
          onError={setActionError}
        />
      </div>
    </main>
  );
}
