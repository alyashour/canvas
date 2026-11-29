import { getSqlite } from "./client";

export function seedDatabase() {
  const sqlite = getSqlite();
  const now = Date.now();

  const users = [
    {
      id: "user-alya",
      email: "alya@example.com",
      name: "Alya",
      avatarInitials: "AL",
      avatarColor: "#1F6E58",
    },
    {
      id: "user-sam",
      email: "sam@example.com",
      name: "Sam",
      avatarInitials: "SM",
      avatarColor: "#2B362F",
    },
    {
      id: "user-maya",
      email: "maya@example.com",
      name: "Maya",
      avatarInitials: "MY",
      avatarColor: "#5E6B62",
    },
  ];

  const insertUser = sqlite.prepare(`
    INSERT OR IGNORE INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  for (const u of users) {
    insertUser.run(u.id, u.email, u.name, u.avatarInitials, u.avatarColor, now);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase();
  console.log("Seeded Canvas database.");
}
