
"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/server";

const BUCKET = "profile-pictures.";
const MAX_SIZE = 5 * 1024 * 1024;

const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function updateProfile(formData: FormData) {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "You must be logged in." };
  }

  const username = String(formData.get("username") ?? "")
    .trim();

  const imageValue = formData.get("avatar");
  const avatar =
    imageValue instanceof File && imageValue.size > 0
      ? imageValue
      : null;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return {
      success: false,
      message: "Username must be 3–20 characters and contain only letters, numbers, and underscores.",
    };
  }

  if (avatar && !allowedTypes[avatar.type]) {
    return {
      success: false,
      message: "Please upload a JPEG, PNG, or WebP image.",
    };
  }

  if (avatar && avatar.size > MAX_SIZE) {
    return {
      success: false,
      message: "Profile picture cannot exceed 5MB.",
    };
  }

  const { data: currentProfile, error: profileError } =
    await supabase
      .from("profiles")
      .select("username, avatar_path")
      .eq("id", user.id)
      .single();

  if (profileError || !currentProfile) {
    return {
      success: false,
      message: "Could not find your profile.",
    };
  }

  let newAvatarPath: string | null = null;

  if (avatar) {
    const extension = allowedTypes[avatar.type];

    newAvatarPath =
      `${user.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(newAvatarPath, avatar, {
        contentType: avatar.type,
        upsert: false,
      });

    if (uploadError) {
      console.error(uploadError);

      return {
        success: false,
        message: "Profile picture upload failed.",
      };
    }
  }

  const updateData: {
    username: string;
    avatar_path?: string | null;
  } = { username };

  if (avatar) {
    updateData.avatar_path = newAvatarPath;
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update(updateData)
    .eq("id", user.id);

  if (updateError) {
    if (newAvatarPath) {
      await supabase.storage
        .from(BUCKET)
        .remove([newAvatarPath]);
    }

    if (updateError.code === "23505") {
      return {
        success: false,
        message: "That username is already taken.",
      };
    }

    console.error(updateError);

    return {
      success: false,
      message: "Could not update your profile.",
    };
  }

  if (avatar && currentProfile.avatar_path) {
    await supabase.storage
      .from(BUCKET)
      .remove([currentProfile.avatar_path]);
  }

  revalidatePath("/feed");
  revalidatePath("/my-bucket");
  revalidatePath(`/profile/${currentProfile.username}`);
  revalidatePath(`/profile/${username}`);

  return {
    success: true,
    message: "Profile updated successfully.",
    username,
  };
}

export async function removeProfilePicture() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "Unauthorized." };
  }

  const { data: profile, error: fetchError } = await supabase
    .from("profiles")
    .select("username, avatar_path")
    .eq("id", user.id)
    .single();

  if (fetchError || !profile) {
    return { success: false, message: "Profile not found." };
  }

  if (!profile.avatar_path) {
    return { success: true, message: "No profile picture to remove." };
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_path: null })
    .eq("id", user.id);

  if (updateError) {
    return { success: false, message: "Could not remove profile picture." };
  }

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .remove([profile.avatar_path]);

  if (storageError) {
    console.error("Profile picture cleanup error:", storageError);
  }

  revalidatePath("/feed");
  revalidatePath(`/profile/${profile.username}`);

  return {
    success: true,
    message: "Profile picture removed.",
  };
}
