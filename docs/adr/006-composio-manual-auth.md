# ADR-006: Manual Auth with Composio (manageConnections: false)

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

Composio provides two approaches for connecting users to third-party apps:

1. **In-chat auth**: The AI assistant detects when a tool requires authentication and prompts the user to connect within the chat. Composio manages the OAuth flow and connection state. Enabled with `manageConnections: true`.

2. **Manual auth**: Our application builds its own Connections UI. Users connect apps before chatting, through a dedicated page. We control the OAuth flow, store connection state, and pass connected accounts to Composio. Enabled with `manageConnections: false`.

## Decision

Use **manual auth** with `manageConnections: false`. Build a dedicated `/connections` page where users connect and manage their third-party app integrations.

## Consequences

### Positive

- Full control over the user experience -- our UI, our flow, our error handling
- Users connect apps before chatting, so the chat experience is not interrupted by auth prompts
- We can show connection status, last used time, and management options in a clean dashboard
- Admin can control which toolkits are available (via `ToolkitConfig.enabled`)
- Connection state is stored in our database (`UserConnection` model), giving us full visibility
- Easier to implement connection health checks and re-authorization flows

### Negative

- We must build and maintain the Connections UI ourselves
- We handle OAuth redirect flows, error states, and status polling ourselves
- More code to write compared to letting Composio manage everything in-chat

### Neutral

- The in-chat auth approach would be simpler to implement initially but gives less control
- Users who have not connected required apps see clear messaging in the chat about what they need to connect
- We pass `composioAccountId` to the AI service when making tool calls

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| In-chat auth (`manageConnections: true`) | Less control over UX; auth prompts interrupt chat flow; harder to show connection management dashboard; we cannot control which apps are available |
| Hybrid approach (manual for some, in-chat for others) | Inconsistent UX; more complex implementation; confusing for users |
