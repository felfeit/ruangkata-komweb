import { marked } from "marked";
import DOMPurify from "dompurify";

// Markdown -> HTML selalu disanitasi sebelum masuk DOM (NFR-08).
export const renderMarkdown = (md = "") => DOMPurify.sanitize(marked.parse(md));

export const excerpt = (md = "", n = 170) => {
  const t = md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~[\]()!|-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? t.slice(0, n).trimEnd() + "…" : t;
};
export const readMinutes = (md = "") =>
  Math.max(1, Math.round(md.trim().split(/\s+/).length / 200));
const df = (opt) => (iso) =>
  iso ? new Intl.DateTimeFormat("id-ID", opt).format(new Date(iso)) : "";
export const formatDate = df({
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const shortDate = df({ day: "numeric", month: "short" });
export const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  if (s < 604800) return `${Math.floor(s / 86400)} hari lalu`;
  return formatDate(iso);
};
export const fmt = (n = 0) =>
  n >= 1000
    ? (n / 1000).toFixed(1).replace(".", ",").replace(",0", "") + "rb"
    : String(n);
export const initials = (name = "?") =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export const hue = (s = "") =>
  [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
export const dateEn = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
export const USERNAME_ERROR =
  "Username 3–30 karakter: huruf kecil, angka, dan underscore.";
export const normalizeUsername = (value = "") =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
export const isValidUsername = (value = "") =>
  USERNAME_REGEX.test(normalizeUsername(value));
