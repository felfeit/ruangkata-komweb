import { hue } from "../lib/utils";
export { Icon } from "./ui/Icon";
export { Avatar } from "./ui/Avatar";
export { Logo, Header } from "./layout/Header";

export const thumbStyle = (id) => ({
  background: `linear-gradient(135deg, hsl(${hue(id)} 38% 24%), hsl(${(hue(id) + 40) % 360} 45% 62%))`,
});

export const Notice = ({ children, kind = "err" }) =>
  children ? (
    <div className={`notice ${kind}`} role="alert">
      {children}
    </div>
  ) : null;
