
import { createSupabaseServerClient } from "@/lib/server";
import { addWishImageUrls } from "./wish-images";

export async function getPublicWishes(
  currentUserId: string | null
) {
  const supabase = await createSupabaseServerClient();

  const { data: wishes, error } = await supabase
    .from("wishes")
    .select(`
      *,
      profiles (
  username,
  avatar_path
),
      wish_cheers (
        user_id
      )
    `)
    .eq("is_public", true)
    .order("published_at", {
      ascending: false,
      nullsFirst: false,
    });

  if (error) {
    console.error(error);
    return [];
  }

  const safeWishes = wishes ?? [];

  // Generate temporary URLs for public wish images
  const wishesWithImageUrls = await addWishImageUrls(
    supabase,
    safeWishes
  );

   const wishesWithProfileImages = wishesWithImageUrls.map((wish) => ({
  ...wish,
  profiles: wish.profiles
    ? {
        ...wish.profiles,
        avatarUrl: wish.profiles.avatar_path
          ? supabase.storage
              .from("profile-pictures.")
              .getPublicUrl(wish.profiles.avatar_path).data.publicUrl
          : null,
      }
    : null,
}));

  let copiedIdsByUser = new Set();

  if (currentUserId) {
    const { data: copiedWishes } = await supabase
      .from("wishes")
      .select("copied_from")
      .eq("user_id", currentUserId);

    copiedIdsByUser = new Set(
      copiedWishes
        ?.map((wish) => wish.copied_from)
        .filter(Boolean)
    );
  }

  const copiedIds = safeWishes
    .map((wish) => wish.copied_from)
    .filter(Boolean);

  if (copiedIds.length === 0) {
    return wishesWithProfileImages.map((wish) => ({
      ...wish,
      hasCopied: copiedIdsByUser.has(wish.id),
      isOwner: wish.user_id === currentUserId,
      inspiredBy: null,
    }));
  }

  const { data: originals, error: originalsError } =
    await supabase
      .from("wishes")
      .select(`
        id,
        profiles (
          username,
          avatar_path
        )
      `)
      .in("id", copiedIds) as {
        data: {
          id: string;
          profiles: {
            username: string;
          } | null;
        }[] | null;
        error: any;
      };

if (originalsError) {
  console.error(originalsError);

  return wishesWithProfileImages.map((wish) => ({
    ...wish,
    hasCopied: copiedIdsByUser.has(wish.id),
    isOwner: wish.user_id === currentUserId,
    inspiredBy: null,
  }));
}

  const originalMap = new Map(
    (originals ?? []).map((wish) => [
      wish.id,
      wish.profiles?.username ?? null,
    ])
  );

  return wishesWithProfileImages.map((wish) => ({
    ...wish,
    hasCopied: copiedIdsByUser.has(wish.id),
    isOwner: wish.user_id === currentUserId,
    inspiredBy: wish.copied_from
      ? originalMap.get(wish.copied_from) ?? null
      : null,
  }));

  
}
