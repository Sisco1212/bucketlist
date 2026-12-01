
import { createSupabaseServerClient } from "@/lib/server";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;

type WishWithImagePath = {
  image_path: string | null;
};

const SIGNED_URL_EXPIRY = 300; // 5 minutes

export async function addWishImageUrls<
  T extends WishWithImagePath
>(
  supabase: ServerSupabaseClient,
  wishes: T[]
) {
  return Promise.all(
    wishes.map(async (wish) => {
      // Wishes without images don't need a signed URL.
      if (!wish.image_path) {
        return {
          ...wish,
          imageUrl: null,
        };
      }

      const { data, error } = await supabase.storage
        .from("bucketlist-images")
        .createSignedUrl(
          wish.image_path,
          SIGNED_URL_EXPIRY
        );

      if (error) {
        console.error("Image URL generation error:", error);

        return {
          ...wish,
          imageUrl: null,
        };
      }

      return {
        ...wish,
        imageUrl: data.signedUrl,
      };
    })
  );
}
