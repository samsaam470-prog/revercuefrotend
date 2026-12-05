import { useEffect } from "react";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";

export function AIIntelligenceSection() {
  const { user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!user) return;
    toast.info(
      "The AI Intelligence dashboard is available at /settings/ai-intelligence. This section provides an overview of AI observations, feature requests, bug reports and documentation gaps submitted through the AI reporting API.",
    );
  }, [user]);

  return null;
}
