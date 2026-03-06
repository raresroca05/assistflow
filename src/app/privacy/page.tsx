import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Privacy Policy - AssistFlow",
  description: "AssistFlow Privacy Policy — how we collect, use, and protect your data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center px-6 py-4">
          <Link href="/">
            <Logo />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: February 28, 2026
        </p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-semibold text-foreground">
              1. Information We Collect
            </h2>
            <p className="mt-2">
              When you create an account, we collect your name, email address,
              and password (stored as a one-way hash). When you use our service,
              we automatically collect your IP address, browser type, and usage
              data such as page views and feature interactions.
            </p>
            <p className="mt-2">
              When you connect third-party applications (e.g., Gmail, GitHub,
              Slack) through our integration partner Composio, we store
              connection metadata (toolkit name, connection status, and a
              reference ID). We do not store your third-party credentials
              directly.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              2. How We Use Your Information
            </h2>
            <p className="mt-2">We use your information to:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>Provide and maintain the AssistFlow service</li>
              <li>Authenticate your identity and manage your account</li>
              <li>Process AI chat requests and execute tool actions on your behalf</li>
              <li>Track token usage for billing and quota enforcement</li>
              <li>Send transactional emails (e.g., password resets)</li>
              <li>Detect and prevent abuse, fraud, and security incidents</li>
              <li>Improve our service through aggregated, anonymized analytics</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              3. Data Sharing
            </h2>
            <p className="mt-2">
              We do not sell your personal data. We share data only with the
              following categories of service providers, solely to operate the
              service:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>
                <strong>AI Provider (Anthropic)</strong> — Your chat messages are
                sent to Anthropic&apos;s Claude API to generate responses. Anthropic&apos;s
                data usage policies apply.
              </li>
              <li>
                <strong>Integration Provider (Composio)</strong> — Connection
                metadata and tool execution requests are processed through
                Composio to interact with your connected third-party apps.
              </li>
              <li>
                <strong>Payment Processor (Stripe)</strong> — If you subscribe to
                a paid plan, your payment information is handled by Stripe. We
                do not store credit card numbers.
              </li>
              <li>
                <strong>Hosting &amp; Infrastructure</strong> — Our application and
                database are hosted on infrastructure providers that process your
                data as part of service delivery.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              4. Data Retention
            </h2>
            <p className="mt-2">
              We retain your account data and conversation history for as long as
              your account is active. If you delete your account, we deactivate
              it immediately and permanently remove your data after a 30-day
              retention period (to allow recovery from accidental deletion).
            </p>
            <p className="mt-2">
              Audit logs are retained for 12 months for security and compliance
              purposes.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              5. Your Rights
            </h2>
            <p className="mt-2">
              Depending on your jurisdiction, you may have the right to:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>Access and download your personal data (available in Settings &gt; Data &amp; Privacy)</li>
              <li>Correct inaccurate data</li>
              <li>Delete your account and associated data</li>
              <li>Object to or restrict processing of your data</li>
              <li>Withdraw consent at any time</li>
            </ul>
            <p className="mt-2">
              To exercise these rights, use the in-app settings or contact us at
              the address below.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              6. Cookies
            </h2>
            <p className="mt-2">
              We use a single essential session cookie to authenticate your login.
              This cookie is httpOnly, secure in production, and uses the
              SameSite=Lax attribute. We do not use advertising or tracking
              cookies.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              7. Security
            </h2>
            <p className="mt-2">
              We implement industry-standard security measures including:
              argon2id password hashing, account lockout protection, rate
              limiting, audit logging, Content Security Policy headers, and
              encrypted data in transit (TLS). For details, see our security
              architecture documentation.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              8. Third-Party Services
            </h2>
            <p className="mt-2">
              When you connect third-party applications, your interactions with
              those services are governed by their respective privacy policies.
              AssistFlow acts as an intermediary to execute actions you request
              but does not control how third-party services handle your data.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              9. Children&apos;s Privacy
            </h2>
            <p className="mt-2">
              AssistFlow is not intended for users under 16 years of age. We do
              not knowingly collect personal information from children.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              10. Changes to This Policy
            </h2>
            <p className="mt-2">
              We may update this Privacy Policy from time to time. We will notify
              you of material changes by posting the updated policy on this page
              and updating the &quot;Last updated&quot; date. Your continued use of the
              service after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              11. Contact Us
            </h2>
            <p className="mt-2">
              If you have questions about this Privacy Policy or your data,
              please contact us at{" "}
              <a
                href="mailto:privacy@assistflow.app"
                className="font-medium text-primary hover:underline"
              >
                privacy@assistflow.app
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 text-sm text-muted-foreground">
          <Link href="/" className="transition-colors hover:text-foreground">
            <Logo textClassName="text-sm font-medium" />
          </Link>
          <p>&copy; {new Date().getFullYear()} AssistFlow</p>
        </div>
      </footer>
    </div>
  );
}
