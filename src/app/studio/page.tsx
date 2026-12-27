import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";

export const metadata: Metadata = {
  title: "Studio",
  description:
    "Interactive API branch, dependency, and connected project impact studio.",
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
