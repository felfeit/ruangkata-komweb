import { createContext, useContext, useRef } from "react";
import { realmPlugin, addTopAreaChild$ } from "@mdxeditor/editor";
import { Icon } from "../../components/ui";

export const DocCtx = createContext(null);

export function EditorTitleBlock() {
  const { doc, edit, cover, updateCover } = useContext(DocCtx);
  const file = useRef(null);

  const grow = (e) => {
    e.target.style.height = "auto";
    e.target.style.height = e.target.scrollHeight + "px";
  };
  const noEnter = (e) => e.key === "Enter" && e.preventDefault();

  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 10 * 1024 * 1024
    ) {
      return alert("Gunakan JPEG, PNG, atau WebP maksimal 10 MB.");
    }
    updateCover({ url: URL.createObjectURL(f), file: f, isNew: true });
  };

  return (
    <div className="tblock">
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={pick}
      />
      {cover ? (
        <div className="cover">
          <img src={cover.url} alt="" />
          <div className="cbtns">
            <button type="button" onClick={() => file.current.click()}>
              Ganti sampul
            </button>
            <button type="button" onClick={() => updateCover(null)}>
              Hapus
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="addcover"
          onClick={() => file.current.click()}
        >
          <Icon n="plus" />
          Tambah sampul
        </button>
      )}
      <textarea
        className="ttitle"
        rows={1}
        maxLength={100}
        placeholder="Judul"
        value={doc.title}
        aria-label="Judul"
        onChange={(e) => {
          grow(e);
          edit({ title: e.target.value });
        }}
        onKeyDown={noEnter}
      />
      <textarea
        className="tsub"
        rows={1}
        maxLength={140}
        placeholder="Tambahkan subjudul…"
        value={doc.subtitle}
        aria-label="Subjudul"
        onChange={(e) => {
          grow(e);
          edit({ subtitle: e.target.value });
        }}
        onKeyDown={noEnter}
      />
    </div>
  );
}

export const titleBlockPlugin = realmPlugin({
  init(realm) {
    realm.pubIn({ [addTopAreaChild$]: EditorTitleBlock });
  },
});
