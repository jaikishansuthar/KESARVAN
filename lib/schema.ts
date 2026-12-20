import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
const id = () => text("id").primaryKey();
const dates = () => ({
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
});
const userId = () =>
  text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
export const user = pgTable("user", {
  id: id(),
  name: text().notNull(),
  email: text().unique().notNull(),
  emailVerified: boolean().notNull(),
  image: text(),
  ...dates(),
});
export const session = pgTable("session", {
  id: id(),
  token: text().unique().notNull(),
  expiresAt: timestamp().notNull(),
  ipAddress: text(),
  userAgent: text(),
  userId: userId(),
  ...dates(),
});
export const account = pgTable("account", {
  id: id(),
  userId: userId(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  password: text(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  scope: text(),
  accessTokenExpiresAt: timestamp(),
  refreshTokenExpiresAt: timestamp(),
  ...dates(),
});
export const verification = pgTable("verification", {
  id: id(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp().notNull(),
  ...dates(),
});
