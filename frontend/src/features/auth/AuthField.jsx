import { useState } from "react";
import { Icon } from "../../components/ui";

export default function AuthField({
  label,
  icon,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  maxLength,
}) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";

  return (
    <label className="field">
      {label}
      <span className="inp">
        <Icon n={icon} />
        <input
          type={isPw && show ? "text" : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
        />
        {isPw && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
          >
            <Icon n="eye" />
          </button>
        )}
      </span>
    </label>
  );
}
