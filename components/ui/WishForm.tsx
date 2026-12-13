"use client";

import { useActionState, useEffect, useRef, useState, useId } from "react";
import { createWish } from "@/actions/wishes";
import type { WishState } from "@/types/wish";

const initialState: WishState = {
  success: false,
  message: "",
};

const WishForm = () => {
  const [state, formAction, isPending] = useActionState(
    createWish,
    initialState
  );
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const imageInputId = useId();

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedImage);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  useEffect(() => {
    if (!state.success) return;

    formRef.current?.reset();
    setSelectedImage(null);
    setImageError("");
  }, [state]);

  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedImage(null);
      setImageError("");
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setSelectedImage(null);
      setImageError("Only JPEG, PNG and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setSelectedImage(null);
      setImageError("Image must not exceed 5MB.");
      event.target.value = "";
      return;
    }

    setImageError("");
    setSelectedImage(file);
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImageError("");

    const imageInput = formRef.current?.elements.namedItem("image");
    if (imageInput instanceof HTMLInputElement) {
      imageInput.value = "";
    }
  };

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4"
    >
      <div className="space-y-2">
        <input
          name="title"
          type="text"
          placeholder="Wish title"
          maxLength={100}
          required
          disabled={isPending}
          aria-invalid={!!state.errors?.title}
          className="w-full border rounded px-3 py-2"
        />
        {state.errors?.title && (
          <p className="text-sm text-red-500">
            {state.errors.title[0]}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <textarea
          name="description"
          placeholder="Description"
          maxLength={500}
          disabled={isPending}
          aria-invalid={!!state.errors?.description}
          className="w-full border rounded px-3 py-2"
        />
        {state.errors?.description && (
          <p className="text-sm text-red-500">
            {state.errors.description[0]}
          </p>
        )}
      </div>

      {previewUrl && (
        <div className="space-y-2">
          <img
            src={previewUrl}
            alt="Selected wish preview"
            className="w-full max-h-[300px] object-contain rounded-lg"
          />
          <button
            type="button"
            disabled={isPending}
            onClick={clearImage}
          >
            Remove image
          </button>
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor={imageInputId}>Add an image</label>
        <input
          id={imageInputId}
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isPending}
          onChange={handleImageChange}
        />
        {imageError && (
          <p className="text-sm text-red-500" role="alert">
            {imageError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending || !!imageError}
        className="bg-blue-500 text-white py-2 px-4 rounded disabled:opacity-50"
      >
        {isPending ? "Creating wish..." : "Create wish"}
      </button>

      {state.message && (
        <p
          className={state.success ? "text-green-600" : "text-red-500"}
          role={state.success ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
};

export default WishForm;