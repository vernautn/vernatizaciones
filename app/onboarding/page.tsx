import type { Metadata } from "next";
import { Onboarding } from "@/components/onboarding/onboarding";

export const metadata: Metadata = { title: "Contanos de tu empresa" };

export default function PaginaOnboarding() {
  return <Onboarding />;
}
