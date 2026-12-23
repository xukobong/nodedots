import { redirect } from "next/navigation";
// There is no blog yet. Temporary, so the address stays free for one.
export default function Page() { redirect("/resources/changelog"); }
