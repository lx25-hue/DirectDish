'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';

// Dynamically import Agentation with SSR disabled so it runs reliably on the client
const AgentationComponent = dynamic(
  () => import('agentation').then((mod) => mod.Agentation),
  { ssr: false }
);

export function AgentationProvider() {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return null;
  }

  // Active in both development and live preview / deployment so users can annotate directly
  return (
    <AgentationComponent
      copyToClipboard={true}
      onCopy={(_output: string) => {
        toast.success('Annotated comments copied to clipboard!');
      }}
      onSubmit={(_output: string, annotations: any[]) => {
        toast.success(
          `Dispatched ${annotations?.length || 0} annotation comment(s)`
        );
      }}
    />
  );
}
