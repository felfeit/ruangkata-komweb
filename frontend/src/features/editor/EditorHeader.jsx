import { Avatar, Logo } from "../../components/ui";

const PILL_LABELS = {
  saved: "Tersimpan",
  saving: "Menyimpan…",
  unsaved: "Perubahan Belum Disimpan",
};

export default function EditorHeader({
  status,
  saved,
  busy,
  user,
  onSaveDraft,
  onOpenPublish,
}) {
  return (
    <header className="edbar">
      <div className="edbar-in">
        <Logo />
        <span className="edtxt">
          {status === "PUBLISHED" ? "Terbit" : "Draf"}
        </span>
        <span className="vdiv" />
        <span className="savedpill">{PILL_LABELS[saved]}</span>
        <div className="edright">
          <button className="btn ghost" disabled={busy} onClick={onSaveDraft}>
            Simpan Draf
          </button>
          <button className="btn" disabled={busy} onClick={onOpenPublish}>
            Terbitkan
          </button>
          <Avatar
            name={user?.name || user?.username}
            size={36}
            src={user?.profileImageUrl}
          />
        </div>
      </div>
    </header>
  );
}
