/** How the app names and marks a person: their own name when they set one,
 * otherwise one made from their email. The sidebar and Settings, Account
 * name you with displayNameFor; they and People rows take initials from
 * personInitials, so one person's avatar reads the same everywhere. */

/** "cj.munafo@x.com" becomes "Cj Munafo". */
export function nameFromEmail(email: string): string {
  return email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** The name to show. A sign-up copies the email's local part into
 * users.name (handle_new_user, 0006), so a name equal to it counts as unset
 * and the tidier email name shows instead. */
export function displayNameFor(name: string | null | undefined, email: string): string {
  const own = (name ?? "").trim();
  const local = email.split("@")[0];
  if (own && own !== local) return own;
  return nameFromEmail(email) || own || email;
}

/** Two letters: the first letters of the first two words of the name, or
 * the first two letters of the one word, or of the email. */
export function personInitials(name: string | null | undefined, email: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const local = email.split("@")[0].replace(/[^a-z0-9]/gi, "");
  return (words[0] ?? local).slice(0, 2).toUpperCase();
}
