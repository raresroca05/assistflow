# ADR-004: Server-Sent Events Over WebSockets for AI Streaming

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

AssistFlow streams AI responses from Claude in real-time as they are generated. Users see tokens appear progressively in the chat UI rather than waiting for the full response. We need a mechanism for the server to push data to the client in real-time.

The primary use case is one-directional: the server streams AI response tokens to the client. The client sends messages via standard HTTP POST requests.

## Decision

Use **Server-Sent Events (SSE)** for streaming AI responses from the server to the client.

The server returns a `ReadableStream` with `Content-Type: text/event-stream` headers from the chat message endpoint. The client uses the `EventSource` API (or a fetch-based SSE reader) to consume the stream.

## Consequences

### Positive

- SSE is simpler than WebSockets -- no connection upgrade, no custom framing protocol
- One-directional (server to client) matches our use case exactly
- Works through HTTP proxies, CDNs, and load balancers without special configuration
- No additional library needed on the server (native `ReadableStream` in Next.js)
- Built-in browser support via the `EventSource` API
- Automatic reconnection built into the EventSource specification
- Compatible with Vercel's serverless and edge runtimes

### Negative

- Cannot send data from client to server over the same connection (not needed for our use case)
- Limited to text data (binary streaming would require encoding)
- Some older corporate proxies may buffer SSE responses (rare with modern infrastructure)
- Maximum of approximately 6 concurrent SSE connections per domain in some browsers (HTTP/1.1 limit; not an issue with HTTP/2)

### Neutral

- If future features require bidirectional real-time communication (e.g., collaborative editing), WebSockets may need to be reconsidered
- SSE streams are stateless between requests, which aligns well with serverless deployment

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| WebSockets | Bidirectional capability is unnecessary overhead; requires ws library; more complex connection lifecycle; harder to deploy on serverless |
| Long polling | Higher latency; more HTTP overhead; not truly streaming |
| HTTP/2 Server Push | Being removed from browsers; not designed for application-level streaming |
| gRPC streaming | Requires protocol buffer tooling; not natively supported in browsers without a proxy |
