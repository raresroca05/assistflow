import { Composio } from "@composio/core";

// Composio SDK client singleton — server-side only
// NEVER import this in client components

let composioInstance: Composio | null = null;

export function getComposio(): Composio {
  if (!composioInstance) {
    if (!process.env.COMPOSIO_API_KEY) {
      throw new Error("COMPOSIO_API_KEY environment variable is required");
    }
    composioInstance = new Composio({
      apiKey: process.env.COMPOSIO_API_KEY,
    });
  }
  return composioInstance;
}
