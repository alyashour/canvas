import React from "react";
import { LandingClient } from "@/components/LandingClient";
import { getServerInfo } from "@/lib/server-info";

export const dynamic = "force-dynamic";

export default function LandingPage() {
  const serverInfo = getServerInfo();
  return <LandingClient serverInfo={serverInfo} />;
}
