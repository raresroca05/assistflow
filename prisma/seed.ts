import "dotenv/config";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import argon2 from "argon2";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DEFAULT_TOOLKITS = [
  { slug: "gmail", name: "Gmail", category: "communication", description: "Send and manage emails" },
  { slug: "github", name: "GitHub", category: "dev_tools", description: "Manage repositories, issues, and pull requests" },
  { slug: "notion", name: "Notion", category: "productivity", description: "Create and manage Notion pages and databases" },
  { slug: "slack", name: "Slack", category: "communication", description: "Send messages and manage channels" },
  { slug: "google-drive", name: "Google Drive", category: "productivity", description: "Manage files and folders in Google Drive" },
  { slug: "linkedin", name: "LinkedIn", category: "communication", description: "Post updates and manage your LinkedIn profile" },
  { slug: "google-calendar", name: "Google Calendar", category: "productivity", description: "Create and manage calendar events" },
  { slug: "trello", name: "Trello", category: "productivity", description: "Manage Trello boards, lists, and cards" },
  { slug: "jira", name: "Jira", category: "dev_tools", description: "Manage Jira issues and projects" },
  { slug: "asana", name: "Asana", category: "productivity", description: "Manage Asana tasks and projects" },
];

async function main() {
  console.log("Seeding database...");

  // Create admin user with argon2id hashed password
  const hashedPassword = await argon2.hash("ChangeMe123456", {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const admin = await prisma.user.upsert({
    where: { email: "admin@assistflow.local" },
    update: {},
    create: {
      email: "admin@assistflow.local",
      name: "Admin",
      hashedPassword,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log(`Admin user created: ${admin.email} (ID: ${admin.id})`);

  // Create default toolkit configs (all disabled by default — admin enables them)
  for (const toolkit of DEFAULT_TOOLKITS) {
    await prisma.toolkitConfig.upsert({
      where: { slug: toolkit.slug },
      update: {},
      create: {
        slug: toolkit.slug,
        name: toolkit.name,
        category: toolkit.category,
        description: toolkit.description,
        enabled: false,
      },
    });
  }

  console.log(`${DEFAULT_TOOLKITS.length} toolkit configs created`);
  console.log("\nSeed complete!");
  console.log("Admin credentials: admin@assistflow.local / ChangeMe123456");
  console.log("WARNING: Change the admin password immediately after first login.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
