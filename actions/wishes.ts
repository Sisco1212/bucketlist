"use server";

import { revalidatePath } from "next/cache";
import { createWishSchema, updateWishSchema, deleteWishSchema, updateWishStatusSchema, shareWishSchema, toggleWishCheerSchema, copyWishSchema} from "@/lib/validations/wish";
import { createSupabaseServerClient } from "@/lib/server";
import type { WishState } from "@/types/wish";
import { WishStatus } from "@/lib/constants/wish-status";



export async function createWish(
  _prevState: WishState,
  formData: FormData
) {
  const imageValue = formData.get("image");

  const image =
    imageValue instanceof File && imageValue.size > 0
      ? imageValue
      : null;

  // Validate title and description
  const validatedFields = createWishSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
  });

  if (!validatedFields.success) {
    return {
      success: false,
      message: "Please fix the errors below.",
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  // Validate image, if one was selected
  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  if (image && !allowedTypes[image.type]) {
    return {
      success: false,
      message: "Please upload a JPEG, PNG, or WebP image.",
    };
  }

  if (image && image.size > 5 * 1024 * 1024) {
    return {
      success: false,
      message: "Image size cannot exceed 5MB.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "You must be logged in.",
    };
  }

  const { title, description } = validatedFields.data;

  // 1. Create the wish and retrieve its ID
  const { data: wish, error: wishError } = await supabase
    .from("wishes")
    .insert({
      title,
      description,
      user_id: user.id,
    })
    .select("id")
    .single();

  if (wishError || !wish) {
    console.error("Wish creation error:", wishError);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }

  // No image selected: finish creating the wish
  if (!image) {
    revalidatePath("/my-bucket");

    return {
      success: true,
      message: "Wish added successfully!",
    };
  }

  // 2. Generate a unique Storage path
  const extension = allowedTypes[image.type];
  const imagePath = `${user.id}/${wish.id}/${crypto.randomUUID()}.${extension}`;

  // 3. Upload the image
  const { error: uploadError } = await supabase.storage
    .from("bucketlist-images")
    .upload(imagePath, image, {
      contentType: image.type,
      upsert: false,
    });

  if (uploadError) {
    console.error("Image upload error:", uploadError);

    // Remove the wish because its image upload failed
    await supabase
      .from("wishes")
      .delete()
      .eq("id", wish.id)
      .eq("user_id", user.id);

    return {
      success: false,
      message: "Image upload failed. Please try again.",
    };
  }

  // 4. Save the Storage path in the database
  const { error: updateError } = await supabase
    .from("wishes")
    .update({
      image_path: imagePath,
    })
    .eq("id", wish.id)
    .eq("user_id", user.id);

  if (updateError) {
    console.error("Image path update error:", updateError);

    // Clean up the uploaded image
    await supabase.storage
      .from("bucketlist-images")
      .remove([imagePath]);

    // Remove the incomplete wish
    await supabase
      .from("wishes")
      .delete()
      .eq("id", wish.id)
      .eq("user_id", user.id);

    return {
      success: false,
      message: "Could not save your image. Please try again.",
    };
  }

  revalidatePath("/my-bucket");

  return {
    success: true,
    message: "Wish added successfully!",
  };
}


export async function updateWishStatus(
  userid: string,
  userstatus: WishStatus
){
  const validatedFields = updateWishStatusSchema.safeParse({
    id: userid,
    status: userstatus,
  });

  if (!validatedFields.success) {
    return {
      success: false,
      message: "Please select a valid status.",
    };
  }

  const { id, status } = validatedFields.data;

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "You must be logged in.",
    };
  }

  const { error } = await supabase
    .from("wishes")
    .update({
      status,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      message: "Failed to update wish status.",
    };
  }

  revalidatePath("/my-bucket");

  return {
    success: true,
    message: "Status updated successfully!",
  };
}



export async function deleteWish(id: string) {
  const validatedFields = deleteWishSchema.safeParse({
    id,
  });

  if (!validatedFields.success) {
    return {
      success: false,
      message: "Invalid wish.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "You must be logged in.",
    };
  }

  // Get the wish and its image path
  const { data: wish, error: fetchError } = await supabase
    .from("wishes")
    .select("id, image_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !wish) {
    return {
      success: false,
      message: "Wish not found.",
    };
  }

  // Delete the image from Storage first
  if (wish.image_path) {
    const { error: storageError } = await supabase.storage
      .from("bucketlist-images")
      .remove([wish.image_path]);

    if (storageError) {
      console.error("Image deletion error:", storageError);

      return {
        success: false,
        message: "Failed to delete wish image.",
      };
    }
  }

  // Delete the database record
  const { error: deleteError } = await supabase
    .from("wishes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (deleteError) {
    console.error("Wish deletion error:", deleteError);

    return {
      success: false,
      message: "Failed to delete wish.",
    };
  }

  revalidatePath("/my-bucket");
  revalidatePath("/feed");

  return {
    success: true,
    message: "Wish deleted successfully!",
  };
}


export async function updateWish(formData: FormData) {
  const imageValue = formData.get("image");

  const image =
    imageValue instanceof File && imageValue.size > 0
      ? imageValue
      : null;

  const removeImage = formData.get("removeImage") === "true";

  const validatedFields = updateWishSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title"),
    description: formData.get("description"),
  });

  if (!validatedFields.success) {
    return {
      success: false,
      message: "Please fix the errors.",
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  if (image && !allowedTypes[image.type]) {
    return {
      success: false,
      message: "Please upload a JPEG, PNG, or WebP image.",
    };
  }

  if (image && image.size > 5 * 1024 * 1024) {
    return {
      success: false,
      message: "Image size cannot exceed 5MB.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "You must be logged in.",
    };
  }

  const { id, title, description } = validatedFields.data;

  // 1. Retrieve the existing wish and verify ownership.
  const { data: wish, error: fetchError } = await supabase
    .from("wishes")
    .select("id, image_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !wish) {
    console.error("Wish lookup error:", fetchError);

    return {
      success: false,
      message: "Wish not found.",
    };
  }

  const oldImagePath = wish.image_path;
  let newImagePath: string | null = null;

  // 2. Upload a replacement image if one was selected.
  if (image) {
    const extension = allowedTypes[image.type];

    newImagePath = `${user.id}/${id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("bucketlist-images")
      .upload(newImagePath, image, {
        contentType: image.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Image upload error:", uploadError);

      return {
        success: false,
        message: "Image upload failed. Please try again.",
      };
    }
  }

  // 3. Determine which image path should be saved.
  const imagePathToSave = image
    ? newImagePath
    : removeImage
      ? null
      : oldImagePath;

  // 4. Update the wish.
  const { error: updateError } = await supabase
    .from("wishes")
    .update({
      title,
      description,
      image_path: imagePathToSave,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) {
    console.error("Wish update error:", updateError);

    // Remove the newly uploaded image if the database update fails.
    if (newImagePath) {
      const { error: cleanupError } = await supabase.storage
        .from("bucketlist-images")
        .remove([newImagePath]);

      if (cleanupError) {
        console.error("Image cleanup error:", cleanupError);
      }
    }

    return {
      success: false,
      message: "Failed to update wish. Please try again.",
    };
  }

  // 5. Remove the previous image only after the database update succeeds.
  if (oldImagePath && (image || removeImage)) {
    const { error: removeError } = await supabase.storage
      .from("bucketlist-images")
      .remove([oldImagePath]);

    if (removeError) {
      console.error("Old image cleanup error:", removeError);
    }
  }

  revalidatePath("/my-bucket");
  revalidatePath("/feed");

  return {
    success: true,
    message: "Wish updated successfully!",
  };
}


export async function shareWish(
  wishId: string,
  isPublic: boolean
) {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Unauthorized.",
    };
  }

  const validated = shareWishSchema.safeParse({
  id: wishId,
  isPublic,
});

if (!validated.success) {
  return {
    success: false,
    message: "Invalid data.",
  };
}

  const { error } = await supabase
    .from("wishes")
    .update({
      is_public: isPublic,
      published_at: isPublic
      ? new Date().toISOString()
      : null,
    })
    .eq("id", wishId)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      message: error.message,
    };
  }

  revalidatePath("/my-bucket");
  revalidatePath("/feed");

  return {
    success: true,
    message: isPublic
      ? "Wish shared successfully."
      : "Wish removed from feed.",
  };
}


export async function toggleWishCheer(wishId: string) {
  const validation = toggleWishCheerSchema.safeParse({
    wishId,
  });

  if (!validation.success) {
    return {
      success: false,
      message: "Invalid wish.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Unauthorized.",
    };
  }

  const { data: existingCheer, error: fetchError } =
    await supabase
      .from("wish_cheers")
      .select("id")
      .eq("wish_id", wishId)
      .eq("user_id", user.id)
      .maybeSingle();

  if (fetchError) {
    console.error(fetchError);

    return {
      success: false,
      message: "Couldn't check your cheer.",
    };
  }

  if (existingCheer) {
    const { error: deleteError } = await supabase
      .from("wish_cheers")
      .delete()
      .eq("id", existingCheer.id);

    if (deleteError) {
      console.error(deleteError);

      return {
        success: false,
        message: deleteError.message,
      };
    }

    revalidatePath("/feed");

    return {
      success: true,
      cheered: false,
      message: "Cheer removed.",
    };
  }

  const { error: insertError } = await supabase
    .from("wish_cheers")
    .insert({
      wish_id: wishId,
      user_id: user.id,
    });

  if (insertError) {
    console.error(insertError);

    return {
      success: false,
      message: insertError.message,
    };
  }

  revalidatePath("/feed");

  return {
    success: true,
    cheered: true,
    message: "Wish cheered.",
  };
}



export async function copyWish(wishId: string) {
  const validation = copyWishSchema.safeParse({
    wishId,
  });

  if (!validation.success) {
    return {
      success: false,
      message: "Invalid wish.",
    };
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      message: "Unauthorized.",
    };
  }

  // Get the original public wish
  const {
    data: originalWish,
    error: originalWishError,
  } = await supabase
    .from("wishes")
    .select("*")
    .eq("id", wishId)
    .eq("is_public", true)
    .single();

  if (originalWishError || !originalWish) {
    return {
      success: false,
      message: "Wish not found.",
    };
  }

  // Prevent duplicate copies
  const {
    data: existingWish,
    error: existingWishError,
  } = await supabase
    .from("wishes")
    .select("id")
    .eq("user_id", user.id)
    .eq("copied_from", wishId)
    .maybeSingle();

  if (existingWishError) {
    return {
      success: false,
      message: existingWishError.message,
    };
  }

  if (existingWish) {
    return {
      success: false,
      message: "You've already added this wish.",
    };
  }

  // Download the original image if one exists
  let originalImage: Blob | null = null;

  if (originalWish.image_path) {
    const { data: image, error: downloadError } =
      await supabase.storage
        .from("bucketlist-images")
        .download(originalWish.image_path);

    if (downloadError || !image) {
      console.error("Original image download error:", downloadError);

      return {
        success: false,
        message: "Couldn't copy the wish image.",
      };
    }

    originalImage = image;
  }

  // Create the new private wish
  const {
    data: copiedWish,
    error: insertError,
  } = await supabase
    .from("wishes")
    .insert({
      user_id: user.id,
      title: originalWish.title,
      description: originalWish.description,
      status: "dreaming",
      copied_from: originalWish.id,
      is_public: false,
    })
    .select("id")
    .single();

  if (insertError || !copiedWish) {
    console.error("Wish copy error:", insertError);

    return {
      success: false,
      message: insertError?.message ?? "Failed to copy wish.",
    };
  }

  // Copy the image into the new owner's folder
  if (originalImage && originalWish.image_path) {
    const extension =
      originalWish.image_path.split(".").pop()?.toLowerCase() ?? "jpg";

    const newImagePath = `${user.id}/${copiedWish.id}/${crypto.randomUUID()}.${extension}`;

    const contentType =
      originalImage.type ||
      (extension === "png"
        ? "image/png"
        : extension === "webp"
        ? "image/webp"
        : "image/jpeg");

    const { error: uploadError } = await supabase.storage
      .from("bucketlist-images")
      .upload(newImagePath, originalImage, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      console.error("Copied image upload error:", uploadError);

      // Remove the newly created wish
      await supabase
        .from("wishes")
        .delete()
        .eq("id", copiedWish.id)
        .eq("user_id", user.id);

      return {
        success: false,
        message: "Couldn't upload the copied wish image.",
      };
    }

    // Save the new image path
    const { error: updateError } = await supabase
      .from("wishes")
      .update({
        image_path: newImagePath,
      })
      .eq("id", copiedWish.id)
      .eq("user_id", user.id);

    if (updateError) {
      console.error("Copied image path update error:", updateError);

      // Clean up the uploaded image
      await supabase.storage
        .from("bucketlist-images")
        .remove([newImagePath]);

      // Remove the newly created wish
      await supabase
        .from("wishes")
        .delete()
        .eq("id", copiedWish.id)
        .eq("user_id", user.id);

      return {
        success: false,
        message: "Couldn't save the copied wish image.",
      };
    }
  }

  revalidatePath("/my-bucket");
  revalidatePath("/feed");

  return {
    success: true,
    message: "Wish added to your bucket!",
  };
}
