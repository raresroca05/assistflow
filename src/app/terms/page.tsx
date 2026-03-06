import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Terms of Service - AssistFlow",
  description: "AssistFlow Terms of Service — the rules governing your use of the platform.",
};

export default function TermsOfServicePage() {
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
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated: February 28, 2026
        </p>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-lg font-semibold text-foreground">
              1. Acceptance of Terms
            </h2>
            <p className="mt-2">
              By creating an account or using AssistFlow (&quot;the Service&quot;), you
              agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do
              not agree, do not use the Service. These Terms constitute a legally
              binding agreement between you and AssistFlow.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              2. Description of Service
            </h2>
            <p className="mt-2">
              AssistFlow is an AI-powered automation platform that allows you to
              chat with an AI assistant, connect third-party applications, and
              create scheduled workflows. The AI assistant can execute actions
              across your connected apps on your behalf.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              3. User Accounts
            </h2>
            <p className="mt-2">
              You must provide accurate, complete information when creating an
              account. You are responsible for maintaining the confidentiality of
              your password and for all activity under your account. You must
              notify us immediately of any unauthorized access.
            </p>
            <p className="mt-2">
              You must be at least 16 years old to create an account. By
              registering, you represent that you meet this age requirement.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              4. Acceptable Use
            </h2>
            <p className="mt-2">You agree not to:</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>Use the Service for any unlawful purpose or in violation of any applicable law</li>
              <li>Attempt to gain unauthorized access to other accounts, systems, or networks</li>
              <li>Transmit malware, spam, or other harmful content through the Service</li>
              <li>Use the AI to generate content that is illegal, harmful, deceptive, or violates third-party rights</li>
              <li>Circumvent usage limits, rate limits, or other technical restrictions</li>
              <li>Reverse-engineer, decompile, or disassemble the Service</li>
              <li>Automate access to the Service beyond the intended API/workflow functionality</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              5. Intellectual Property
            </h2>
            <p className="mt-2">
              The Service, including its design, code, and branding, is owned by
              AssistFlow. You retain ownership of the content you create and the
              data you input. By using the Service, you grant us a limited
              license to process your content solely to provide and improve the
              Service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              6. Third-Party Integrations
            </h2>
            <p className="mt-2">
              The Service allows you to connect third-party applications. When
              you connect an application, you authorize AssistFlow to interact
              with that application on your behalf. You are responsible for
              complying with the terms of service of each connected application.
            </p>
            <p className="mt-2">
              AssistFlow is not responsible for the availability, accuracy, or
              security of third-party services. Actions executed through connected
              apps are performed at your direction, and you are responsible for
              their consequences.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              7. Payment and Billing
            </h2>
            <p className="mt-2">
              AssistFlow offers free and paid subscription plans. Paid plans are
              billed monthly through Stripe. By subscribing, you authorize
              recurring charges until you cancel. You may cancel at any time
              through the billing settings, and your subscription will remain
              active until the end of the current billing period.
            </p>
            <p className="mt-2">
              We reserve the right to change pricing with 30 days&apos; notice.
              Usage exceeding your plan&apos;s token quota will result in restricted
              access until the next billing cycle.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              8. AI-Generated Content
            </h2>
            <p className="mt-2">
              The AI assistant provides responses based on your input and
              connected data. AI-generated content may not always be accurate,
              complete, or appropriate. You are responsible for reviewing and
              verifying AI output before relying on it or sharing it. AssistFlow
              does not guarantee the accuracy of AI responses.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              9. Limitation of Liability
            </h2>
            <p className="mt-2">
              To the maximum extent permitted by law, AssistFlow and its
              affiliates shall not be liable for any indirect, incidental,
              special, consequential, or punitive damages arising from your use
              of the Service, including but not limited to loss of data, profits,
              or business opportunities.
            </p>
            <p className="mt-2">
              Our total liability for any claim arising from the Service shall
              not exceed the amount you paid us in the 12 months preceding the
              claim.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              10. Termination
            </h2>
            <p className="mt-2">
              You may delete your account at any time through Settings &gt; Data &amp;
              Privacy. We may suspend or terminate your account if you violate
              these Terms or engage in activity harmful to the Service or other
              users.
            </p>
            <p className="mt-2">
              Upon termination, your right to access the Service ceases
              immediately. Data retention after termination is governed by our{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              11. Disclaimer of Warranties
            </h2>
            <p className="mt-2">
              The Service is provided &quot;as is&quot; and &quot;as available&quot; without
              warranties of any kind, either express or implied, including but
              not limited to implied warranties of merchantability, fitness for a
              particular purpose, and non-infringement.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              12. Governing Law
            </h2>
            <p className="mt-2">
              These Terms are governed by and construed in accordance with
              applicable law. Any disputes arising from these Terms shall be
              resolved in the courts of competent jurisdiction.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              13. Changes to These Terms
            </h2>
            <p className="mt-2">
              We may update these Terms from time to time. We will notify you of
              material changes by posting the updated Terms on this page and
              updating the &quot;Last updated&quot; date. Your continued use of the Service
              after changes constitutes acceptance of the revised Terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">
              14. Contact Us
            </h2>
            <p className="mt-2">
              If you have questions about these Terms, please contact us at{" "}
              <a
                href="mailto:legal@assistflow.app"
                className="font-medium text-primary hover:underline"
              >
                legal@assistflow.app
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
