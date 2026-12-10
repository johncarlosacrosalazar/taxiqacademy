"use server";

import { revalidatePath } from "next/cache";
import { updateStudentProfile } from "../student-data";

type ProfileState = { message: string; success: boolean } | null;

function readField(data: FormData, key: string, limit: number) {
  const entry = data.get(key);
  if (typeof entry !== "string") return null;
  const value = entry.trim();
  return value.length <= limit && !/[<>\u0000]/.test(value) ? value : null;
}

export async function saveProfile(_state: ProfileState, data: FormData): Promise<ProfileState> {
  const displayName = readField(data, "displayName", 250);
  const firstName = readField(data, "firstName", 100);
  const lastName = readField(data, "lastName", 100);
  const bio = readField(data, "bio", 2000);
  if (!displayName || firstName === null || lastName === null || bio === null) {
    return { success: false, message: "Enter a display name and keep the profile fields within their character limits. Use plain text." };
  }

  try {
    const updated = await updateStudentProfile({ displayName, firstName, lastName, bio });
    if (!updated) return { success: false, message: "This account is unavailable." };
  } catch {
    return { success: false, message: "Your profile could not be saved. Please try again." };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { success: true, message: "Profile saved." };
}
