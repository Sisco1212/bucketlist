
"use client";

import { useRef, useState } from "react";
import {
  removeProfilePicture,
  updateProfile,
} from "@/actions/profile";

type Props = {
  username: string;
  avatarUrl: string | null;
};

export default function ProfileEditor({
  username,
  avatarUrl,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState(avatarUrl);
  const [newUsername, setNewUsername] = useState(username);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setMessage("");

    try {
      const result = await updateProfile(formData);

      setMessage(result.message);

      if (result.success) {
        setNewUsername(result.username ?? newUsername);
        if (fileRef.current) fileRef.current.value = "";
        window.location.assign(
          `/profile/${encodeURIComponent(result.username ?? newUsername)}`
        );
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRemovePicture() {
    setLoading(true);
    setMessage("");

    try {
      const result = await removeProfilePicture();

      setMessage(result.message);

      if (result.success) {
        setPreview(null);
        window.location.reload();
      }
    } catch {
      setMessage("Could not remove your profile picture.");
    } finally {
      setLoading(false);
    }
  }

  function handleImageChange(file?: File) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Choose a JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image cannot exceed 5MB.");
      return;
    }

    setPreview(URL.createObjectURL(file));
    setMessage("");
  }

  return (
    <section className="border rounded-xl p-5 space-y-4">
      <h2 className="text-xl font-semibold">Edit profile</h2>

      <form action={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          {preview ? (
            <img
              src={preview}
              alt="Profile picture preview"
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div className="h-20 w-20 rounded-full bg-gray-200 flex items-center justify-center text-2xl">
              {newUsername.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="space-y-2">
            <input
              ref={fileRef}
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleImageChange(e.target.files?.[0])}
            />

            {avatarUrl && (
              <button
                type="button"
                onClick={handleRemovePicture}
                disabled={loading}
                className="text-sm text-red-600"
              >
                Remove profile picture
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="username" className="block text-sm font-medium">
            Username
          </label>

          <input
            id="username"
            name="username"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            minLength={3}
            maxLength={20}
            required
            className="w-full border rounded-md p-2"
          />

          <p className="text-xs text-gray-500">
            3–20 characters. Letters, numbers and underscores only.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-black text-white px-4 py-2 disabled:opacity-50"
        >
          {loading ? "Saving..." : "Save changes"}
        </button>
      </form>

      {message && (
        <p className="text-sm" aria-live="polite">
          {message}
        </p>
      )}
    </section>
  );
}
