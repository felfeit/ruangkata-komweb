import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar, Icon } from "../../components/ui";
import { excerpt, fmt, shortDate } from "../../lib/utils";

export default function HeroArticle({ article }) {
  const coverUrl =
    typeof article?.coverImageUrl === "string"
      ? article.coverImageUrl.trim()
      : "";
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [coverUrl]);

  const author = article.author || article.user;

  return (
    <section className="hero" aria-label="Artikel utama">
      <div className="txt">
        <span className="badge">
          <Icon n="spark" s={12} />
          Pilihan Editor
        </span>
        <h1>
          <Link to={`/artikel/${article.slug}`}>{article.title}</Link>
        </h1>
        <p>{article.subtitle || excerpt(article.contentMarkdown, 200)}</p>
        <div className="by">
          <Avatar name={author?.name} size={40} />
          <div>
            <b>{author?.name}</b>
            <span>
              {shortDate(article.publishedAt)} • {fmt(article.likeCount || 0)}{" "}
              Likes
            </span>
          </div>
        </div>
      </div>
      <div className="pic" role="img" aria-label="Ilustrasi artikel utama">
        {coverUrl && !failed && (
          <>
            {!loaded && <div className="sk pic-sk" aria-hidden="true" />}
            <img
              className="pic-img"
              src={coverUrl}
              alt={article.title}
              onLoad={() => setLoaded(true)}
              onError={() => {
                setFailed(true);
                setLoaded(true);
              }}
              style={{ opacity: loaded ? 1 : 0 }}
            />
          </>
        )}
      </div>
    </section>
  );
}
