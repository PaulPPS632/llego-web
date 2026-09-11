import Image from "next/image";

import { initials, type SessionUser } from "@/lib/auth";

export function Avatar({
  user,
  size = 32,
}: {
  user: SessionUser;
  size?: number;
}) {
  if (user.avatarUrl) {
    return (
      <Image
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        className="rounded-full border border-hairline object-cover"
        style={{ width: size, height: size }}
        unoptimized
      />
    );
  }

  return (
    <span
      aria-hidden
      className="grid place-items-center rounded-full bg-brand-soft font-semibold text-ink"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials(user)}
    </span>
  );
}
