import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import {
  MessageSquare,
  Plug,
  Zap,
  ArrowRight,
  Shield,
  Clock,
  Check,
} from "lucide-react";

export default async function Home() {
  const session = await auth();
  if (session?.user) {
    redirect("/chat");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Navigation ── */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-lg">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold">
            <Zap className="h-6 w-6 text-primary" />
            AssistFlow
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Get Started
            </Link>
          </div>
        </nav>
      </header>

      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,var(--primary)_0%,transparent_50%)] opacity-[0.08]" />
        <div className="mx-auto max-w-4xl px-6 pb-24 pt-20 text-center sm:pt-28">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-muted px-4 py-1.5 text-sm text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" />
            AI-Powered Automation
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Your AI-Powered{" "}
            <span className="text-primary">Automation</span> Platform
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Chat with an AI that can take real actions across 800+ apps.
            Connect your tools, automate tasks through natural conversation,
            and schedule recurring workflows — all from one place.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 rounded-md border border-border px-6 py-3 text-sm font-medium transition-colors hover:bg-muted"
            >
              See How It Works
            </a>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="border-t border-border bg-muted/50 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything you need to automate
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
              AssistFlow combines conversational AI with deep integrations,
              giving you a single place to manage and automate your workflow.
            </p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {/* Feature 1 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <MessageSquare className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">AI Chat</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Have natural conversations with a powerful AI. Ask questions,
                get analysis, draft content, or instruct the AI to take
                actions on your behalf.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <Plug className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                800+ Integrations
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Connect Gmail, GitHub, Slack, Notion, HubSpot, and hundreds
                more. The AI can read, write, and act across all your
                connected apps.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Scheduled Workflows
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Set up recurring AI prompts that run on your schedule — every
                hour, day, week, or month. Each run builds on the previous
                conversation for smarter results.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Enterprise Security
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Built with OWASP ASVS standards — argon2 password hashing,
                account lockout protection, audit logging, rate limiting, and
                role-based access control.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                Conversation History
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Every conversation is saved and searchable. Pin important
                chats, export your data, and pick up where you left off at
                any time.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
                <svg
                  className="h-5 w-5 text-primary"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 4.5a2.5 2.5 0 0 0-4.96-.46 2.5 2.5 0 0 0-1.98 3 2.5 2.5 0 0 0 1.32 4.24 3 3 0 0 0 .34 5.58 2.5 2.5 0 0 0 2.96 3.08A2.5 2.5 0 0 0 12 19.5a2.5 2.5 0 0 0 2.32.46 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0 1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 12 4.5" />
                  <path d="m15 9-6 6" />
                  <path d="M9 9h.01" />
                  <path d="M15 15h.01" />
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-semibold">Admin Dashboard</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Manage users, control which toolkits are available, review
                audit logs, and add new integrations — all from a dedicated
                admin panel.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section className="py-24">
        <div className="mx-auto max-w-4xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Up and running in minutes
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Three simple steps to start automating with AI.
            </p>
          </div>

          <div className="mt-16 grid gap-12 sm:grid-cols-3">
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                1
              </div>
              <h3 className="mt-4 font-semibold">Connect Your Apps</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Link the tools you already use — Gmail, Slack, GitHub, Notion,
                and 800+ more — with a single OAuth click.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                2
              </div>
              <h3 className="mt-4 font-semibold">Chat with AI</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Tell the AI what you need in plain English. It can read your
                emails, create issues, send messages, and more — automatically.
              </p>
            </div>

            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                3
              </div>
              <h3 className="mt-4 font-semibold">Schedule Workflows</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Set recurring prompts to run on autopilot. Get daily summaries,
                weekly reports, or hourly checks — the AI remembers past runs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="pricing" className="border-t border-border bg-muted/50 py-24">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Start free and scale as you grow. No hidden fees.
            </p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-3">
            {/* Free */}
            <div className="rounded-xl border border-border bg-background p-6">
              <h3 className="text-lg font-semibold">Free</h3>
              <p className="mt-2 text-3xl font-bold">
                &euro;0<span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                For personal projects
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  2 connected apps
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  100K tokens/month
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  AI chat & workflows
                </li>
              </ul>
              <Link
                href="/register"
                className="mt-8 block rounded-md border border-border px-4 py-2 text-center text-sm font-medium transition-colors hover:bg-muted"
              >
                Get Started
              </Link>
            </div>

            {/* Basic */}
            <div className="rounded-xl border border-border bg-background p-6">
              <h3 className="text-lg font-semibold">Basic</h3>
              <p className="mt-2 text-3xl font-bold">
                &euro;5<span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                For growing teams
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  10 connected apps
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  1.5M tokens/month
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  Everything in Free
                </li>
              </ul>
              <Link
                href="/register"
                className="mt-8 block rounded-md bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Start with Basic
              </Link>
            </div>

            {/* Pro */}
            <div className="relative rounded-xl border-2 border-primary bg-background p-6">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-medium text-primary-foreground">
                Most Popular
              </span>
              <h3 className="text-lg font-semibold">Pro</h3>
              <p className="mt-2 text-3xl font-bold">
                &euro;20<span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                For power users
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  50 connected apps
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  10M tokens/month
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary" />
                  Everything in Basic
                </li>
              </ul>
              <Link
                href="/register"
                className="mt-8 block rounded-md bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Start with Pro
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="border-t border-border py-20">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Ready to automate your workflow?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Join AssistFlow and let AI handle the repetitive work so you can
            focus on what matters.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-primary px-8 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Get Started Free
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Zap className="h-4 w-4 text-primary" />
            AssistFlow
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/login" className="transition-colors hover:text-foreground">
              Sign In
            </Link>
            <Link href="/register" className="transition-colors hover:text-foreground">
              Register
            </Link>
          </div>
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} AssistFlow
          </p>
        </div>
      </footer>
    </div>
  );
}
