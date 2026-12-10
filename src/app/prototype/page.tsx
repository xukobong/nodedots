import type { Metadata } from "next";
import { ConnectLanding } from "@/components/prototype/connect-landing";
import "./prototype.css";

export const metadata: Metadata = {
  title: "NodeDots: Connect the dots before you act",
  description: "NodeDots traces a change through the code, configuration, and tests it touches, and shows what has to move with it.",
  robots: { index: false, follow: false },
};

export default function PrototypePage() {
  return <ConnectLanding />;
}
