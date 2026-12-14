
import { createSupabaseServerClient } from "@/lib/server";
import { addWishImageUrls } from "./wish-images";

export async function getProfile(username: string) {
  const supabase = await createSupabaseServerClient();

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, username, created_at, avatar_path")
    .eq("username", username)
    .maybeSingle();

  if (error || !profile) {
    return null;
  }

  const avatarUrl = profile.avatar_path
    ? supabase.storage
        .from("profile-pictures.")
        .getPublicUrl(profile.avatar_path).data.publicUrl
    : null;

  const { data: wishes, error: wishesError } = await supabase
    .from("wishes")
    .select("*")
    .eq("user_id", profile.id)
    .eq("is_public", true)
    .order("published_at", {
      ascending: false,
      nullsFirst: false,
    });

  if (wishesError) {
    console.error(wishesError);
  }

  const publicWishes = await addWishImageUrls(
    supabase,
    wishes ?? []
  );

  return {
    ...profile,
    avatarUrl,
    wishes: publicWishes,
  };
}
