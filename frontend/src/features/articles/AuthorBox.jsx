import { Link } from "react-router-dom";
import { Avatar } from "../../components/ui";

export default function AuthorBox({ author }) {
  if (!author) return null;
  const authorName = author.name || author.username || "Penulis";

  return (
    <section className="authorbox" aria-label="Tentang penulis">
      <Avatar name={authorName} size={56} src={author.profileImageUrl} />
      <div className="authorinfo">
        <span className="authorlbl">Ditulis oleh</span>
        <h3>
          {author.username ? (
            <Link to={`/u/${author.username}`}>{authorName}</Link>
          ) : (
            authorName
          )}
        </h3>
        {author.username && (
          <Link className="authoruser" to={`/u/${author.username}`}>
            @{author.username}
          </Link>
        )}
        {author.bio && <p className="authorbio">{author.bio}</p>}
      </div>
    </section>
  );
}
