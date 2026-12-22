import { Link } from "react-router-dom";
import { Avatar, Icon, thumbStyle } from "./ui";
import { LikeButton } from "./Actions";
import { excerpt, shortDate } from "../lib/utils";

export default function ArticleCard({ a }) {
  const name = a.user?.name || a.user?.username || "Penulis";
  const tag = a.category?.name || a.topics?.[0];
  return (
    <article className="item">
      <div className="main">
      <Link className="who" to={`/u/${a.user?.username}`}><Avatar name={name} />{name}</Link>        <h3><Link to={`/artikel/${a.slug}`}>{a.title}</Link></h3>
        <p>{a.subtitle || excerpt(a.contentMarkdown)}</p>
        <div className="meta">
          {tag && <span className="tag">{tag}</span>}
          <span>{shortDate(a.publishedAt)}</span>
          <LikeButton article={a} />
          <Link className="act-btn" to={`/artikel/${a.slug}#komentar`} aria-label="Komentar"><Icon n="chat" s={14} /><span>{a.commentCount ?? 0}</span></Link>
        </div>
      </div>
      {a.coverImageUrl
        ? <img className="thumb" src={a.coverImageUrl} alt="" />
        : <div className="thumb" style={thumbStyle(a.id)} aria-hidden="true" />}
    </article>
  );
}