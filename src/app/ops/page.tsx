import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Legacy console exposed access codes and traveler WhatsApp numbers. */
export default function Ops() {
  redirect("/login?next=/ops");
}