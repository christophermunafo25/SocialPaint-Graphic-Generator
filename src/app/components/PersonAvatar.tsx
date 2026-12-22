import React from "react";
import { useSignedUrl } from "@/lib/render/useSignedUrl";
import { Avatar, type AvatarProps } from "./primitives";

export interface PersonAvatarProps extends Omit<AvatarProps, "photo" | "shape"> {
  /** The stored photo: a storage reference (signed here), a data URL on the
   * dev backend, or nothing for initials. */
  avatar?: string | null;
}

/** A person's Avatar with their profile photo, signed while it shows. A
 * photo that can't be signed falls back to the initials. */
export function PersonAvatar({ avatar, ...rest }: PersonAvatarProps) {
  const signed = useSignedUrl(avatar ?? undefined);
  return <Avatar {...rest} photo={signed.failed ? null : signed.url} />;
}
