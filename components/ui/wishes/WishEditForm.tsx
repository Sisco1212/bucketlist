
"use client";

import { useEffect, useState, useId } from "react";

type WishEditFormProps = {
  title: string;
  description: string;
  imageUrl: string | null;
  updating: boolean;
  deleting: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onSave: (image: File | null, removeImage: boolean) => void;
  onCancel: () => void;
};

const WishEditForm = ({
  title,
  description,
  imageUrl,
  updating,
  deleting,
  onTitleChange,
  onDescriptionChange,
  onSave,
  onCancel,
}: WishEditFormProps) => {
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [imageError, setImageError] = useState("");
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

  const handleImageChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setImageError("Only JPEG, PNG and WebP images are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("Image must be smaller than 5MB.");
      e.target.value = "";
      return;
    }

    setImageError("");
    setSelectedImage(file);
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setRemoveImage(true);
    setImageError("");
  };

  const handleCancelImageRemoval = () => {
    setRemoveImage(false);
  };

  return (
    <div className="space-y-4">
      <input
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        placeholder="Wish title"
        disabled={updating || deleting}
      />

      <textarea
        value={description}
        onChange={(e) => onDescriptionChange(e.target.value)}
        placeholder="Description"
        disabled={updating || deleting}
      />

      {/* Current or selected image */}
      {!removeImage && (previewUrl || (imageUrl && !removeImage)) && (
        <div className="space-y-2">
          <img
            src={previewUrl || imageUrl || ""}
            alt="Wish preview"
            className="w-full max-h-[300px] object-contain rounded-lg"
          />

          <button
            type="button"
            disabled={updating || deleting}
            onClick={handleRemoveImage}
          >
            Remove image
          </button>
        </div>
      )}

      {removeImage && (
        <div className="space-y-2">
          <p className="text-sm text-gray-500">
            The current image will be removed when you save.
          </p>

          <button
            type="button"
            disabled={updating || deleting}
            onClick={handleCancelImageRemoval}
          >
            Keep existing image
          </button>
        </div>
      )}

      {/* Image selection */}
      <div className="space-y-2">
        <label htmlFor={imageInputId}>
          {imageUrl || selectedImage
            ? "Choose a different image"
            : "Add an image"}
        </label>

        <input
          id={imageInputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={updating || deleting}
          onChange={handleImageChange}
        />

        {imageError && (
          <p className="text-sm text-red-500">
            {imageError}
          </p>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={updating || deleting || !!imageError}
          onClick={() => onSave(selectedImage, removeImage)}
        >
          {updating ? "Saving..." : "Save"}
        </button>

        <button
          type="button"
          disabled={updating}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

export default WishEditForm;
