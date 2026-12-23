import { isValidUsername, USERNAME_ERROR } from "../../lib/utils";

export function validateAuthForm(fields, isRegister) {
  if (!isRegister) {
    return !fields.identifier || !fields.password
      ? "Isi username/email dan password."
      : "";
  }
  if (fields.name.trim().length < 2 || fields.name.length > 100) {
    return "Nama harus 2–100 karakter.";
  }
  if (!isValidUsername(fields.username)) {
    return USERNAME_ERROR;
  }
  if (!/^\S+@\S+\.\S+$/.test(fields.email) || fields.email.length > 254) {
    return "Format email tidak valid.";
  }
  if (
    fields.password.length < 8 ||
    new TextEncoder().encode(fields.password).length > 72
  ) {
    return "Password minimal 8 karakter dan maksimal 72 byte.";
  }
  return "";
}
