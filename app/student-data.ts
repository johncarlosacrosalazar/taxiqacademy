import "server-only";

import type { Connection, RowDataPacket } from "mysql2/promise";
import { redirect } from "next/navigation";
import { readSession } from "./login/session";
import { withWordPressDatabase } from "./wordpress-db";

interface StudentRow extends RowDataPacket {
  username: string;
  displayName: string;
  email: string;
  registeredAt: string;
}

interface ProfileMeta extends RowDataPacket {
  field: string;
  value: string;
}

export type ProfileDetails = {
  displayName: string;
  firstName: string;
  lastName: string;
  bio: string;
};

interface Enrollment extends RowDataPacket {
  id: string;
  title: string;
  enrolledAt: string;
  status: "enrolled" | "finished";
  graduation: string;
}

async function studentAccount(client: Connection, prefix: string, userId: string) {
  const [rows] = await client.execute<StudentRow[]>({
    sql: `SELECT user_login AS username, display_name AS displayName, user_email AS email,
                 user_registered AS registeredAt
          FROM \`${prefix}users\`
          WHERE ID = ? AND user_status = 0`,
    timeout: 2000,
  }, [userId]);
  const student = rows[0];
  return student ? { ...student, displayName: student.displayName || student.username } : null;
}

async function currentStudentId() {
  const user = await readSession();
  if (!user || !/^[1-9][0-9]{0,19}$/.test(user.id)) redirect("/");
  return user.id;
}

export async function getStudentDashboard() {
  const userId = await currentStudentId();
  return withWordPressDatabase(async (client, prefix) => {
    const student = await studentAccount(client, prefix, userId);
    if (!student) return null;

    const items = `\`${prefix}learnpress_user_items\``;
    const [courses] = await client.execute<Enrollment[]>({
      sql: `SELECT CAST(course.ID AS CHAR) AS id, course.post_title AS title,
                   enrollment.start_time AS enrolledAt, enrollment.status, enrollment.graduation
            FROM ${items} AS enrollment
            JOIN (
              SELECT MAX(user_item_id) AS latest_id
              FROM ${items}
              WHERE user_id = ? AND item_type = 'lp_course'
              GROUP BY item_id
            ) AS latest ON latest.latest_id = enrollment.user_item_id
            JOIN \`${prefix}posts\` AS course ON course.ID = enrollment.item_id
            WHERE course.post_type = 'lp_course'
              AND course.post_status NOT IN ('trash', 'auto-draft')
              AND enrollment.status IN ('enrolled', 'finished')
            ORDER BY enrollment.start_time DESC, enrollment.user_item_id DESC`,
      timeout: 2000,
    }, [userId]);

    return { student, courses };
  });
}

export async function getStudentProfile() {
  const userId = await currentStudentId();
  return withWordPressDatabase(async (client, prefix) => {
    const student = await studentAccount(client, prefix, userId);
    if (!student) return null;

    const [rows] = await client.execute<ProfileMeta[]>({
      sql: `SELECT meta_key AS field, meta_value AS value
            FROM \`${prefix}usermeta\`
            WHERE user_id = ? AND meta_key IN
              ('first_name', 'last_name', 'description', '_lp_profile_picture')
            ORDER BY umeta_id`,
      timeout: 2000,
    }, [userId]);
    const fields = new Map(rows.map(({ field, value }) => [field, value]));
    const photoUrl = await profilePhotoUrl(client, prefix, fields.get("_lp_profile_picture"));

    return {
      ...student,
      firstName: fields.get("first_name") ?? "",
      lastName: fields.get("last_name") ?? "",
      bio: fields.get("description") ?? "",
      photoUrl,
    };
  });
}

async function profilePhotoUrl(client: Connection, prefix: string, value?: string) {
  const parts = value?.replace(/^\/+/, "").split("/");
  if (!parts || parts[0] !== "learn-press-profile" || parts.length < 2 ||
      parts.some((part) => !part || part === "." || part === ".." || /[\\\u0000-\u001f]/.test(part))) {
    return null;
  }

  const [rows] = await client.query<ProfileMeta[]>({
    sql: `SELECT option_name AS field, option_value AS value
          FROM \`${prefix}options\` WHERE option_name IN ('siteurl', 'upload_url_path')`,
    timeout: 2000,
  });
  const options = new Map(rows.map(({ field, value }) => [field, value]));
  try {
    const siteUrl = options.get("siteurl");
    const base = process.env.WORDPRESS_UPLOADS_URL || options.get("upload_url_path") ||
      (siteUrl ? siteUrl.replace(/\/+$/, "") + "/wp-content/uploads" : undefined);
    if (!base) return null;
    const url = new URL(base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      return null;
    }
    url.pathname = url.pathname.replace(/\/+$/, "") + "/" + parts.map(encodeURIComponent).join("/");
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

export async function updateStudentProfile(details: ProfileDetails) {
  const userId = await currentStudentId();
  return withWordPressDatabase(async (client, prefix) => {
    const users = `\`${prefix}users\``;
    const metadata = `\`${prefix}usermeta\``;
    await client.beginTransaction();
    try {
      const [accounts] = await client.execute<RowDataPacket[]>({
        sql: `SELECT ID FROM ${users} WHERE ID = ? AND user_status = 0 FOR UPDATE`,
        timeout: 2000,
      }, [userId]);
      if (!accounts.length) {
        await client.rollback();
        return false;
      }

      await client.execute({
        sql: `UPDATE ${users} SET display_name = ? WHERE ID = ?`,
        timeout: 2000,
      }, [details.displayName, userId]);

      const [rows] = await client.execute<ProfileMeta[]>({
        sql: `SELECT meta_key AS field, meta_value AS value FROM ${metadata}
              WHERE user_id = ? AND meta_key IN ('first_name', 'last_name', 'description')`,
        timeout: 2000,
      }, [userId]);
      const existing = new Set(rows.map(({ field }) => field));
      for (const [field, value] of [
        ["first_name", details.firstName],
        ["last_name", details.lastName],
        ["description", details.bio],
      ]) {
        if (existing.has(field)) {
          await client.execute({
            sql: `UPDATE ${metadata} SET meta_value = ? WHERE user_id = ? AND meta_key = ?`,
            timeout: 2000,
          }, [value, userId, field]);
        } else if (value) {
          await client.execute({
            sql: `INSERT INTO ${metadata} (user_id, meta_key, meta_value) VALUES (?, ?, ?)`,
            timeout: 2000,
          }, [userId, field, value]);
        }
      }
      await client.commit();
      return true;
    } catch (error) {
      await client.rollback();
      throw error;
    }
  });
}
