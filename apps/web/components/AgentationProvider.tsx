'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import Agentation with SSR disabled so it runs only in the browser
const AgentationComponent = dynamic(
  () => import('agentation').then((mod) => mod.Agentation),
  { ssr: false }
);

export function AgentationProvider() {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Show Agentation in development or when explicitly enabled via NEXT_PUBLIC_ENABLE_AGENTATION
  const isEnabled =
    process.env.NODE_ENV === 'development' ||
    process.env.NEXT_PUBLIC_ENABLE_AGENTATION === 'true';

  if (!isClient || !isEnabled) {
    return null;
  }

  // Connects to local Agentation MCP server on port 4747 when running locally, or default
  const endpoint =
    process.env.NEXT_PUBLIC_AGENTATION_ENDPOINT || 'http://localhost:4747';

  return <AgentationComponent endpoint={endpoint} />;
}
