"use client";

import { Camera, ImagePlus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileAvatar } from "./profile-avatar";

const maxBytes = 3 * 1024 * 1024;
const imageTypes = ["image/jpeg", "image/png", "image/webp"];

export function ProfilePhotoForm({
  name,
  photo,
}: {
  name: string;
  photo: string | null;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [operation, setOperation] = useState<"PUT" | "DELETE" | null>(null);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const url = selection?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [selection]);

  function resetEditor() {
    setSelection(null);
    setConfirmRemoval(false);
    setDragging(false);
    setError("");
  }

  function choosePhoto(file?: File) {
    if (!file) return;
    setError("");
    if (!imageTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (!file.size || file.size > maxBytes) {
      setError("Choose an image between 1 byte and 3 MB.");
      return;
    }
    setSelection({ file, url: URL.createObjectURL(file) });
  }

  async function changePhoto(method: "PUT" | "DELETE") {
    if (operation || (method === "PUT" && !selection)) return;
    setError("");
    setOperation(method);
    try {
      const response = await fetch("/api/profile-photo", {
        method,
        body: method === "PUT" ? selection?.file : undefined,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Could not update your photo.");
      }
      setMessage(
        method === "PUT" ? "Profile photo saved." : "Profile photo removed.",
      );
      dialog.current?.close();
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not update your photo.",
      );
    } finally {
      setOperation(null);
    }
  }

  return (
    <div className="profile-photo-control">
      <ProfileAvatar name={name} photo={photo} size={76} />
      <div>
        <button
          className="outline-button small-button profile-photo-trigger"
          type="button"
          onClick={() => {
            setMessage("");
            dialog.current?.showModal();
          }}
        >
          <Camera size={16} aria-hidden="true" />
          {photo ? "Change photo" : "Add photo"}
        </button>
        <span className="profile-photo-status small" role="status">
          {message}
        </span>
      </div>
      <dialog
        ref={dialog}
        className="photo-editor"
        aria-labelledby="photo-editor-title"
        aria-describedby="photo-editor-description"
        onClose={resetEditor}
        onCancel={(event) => {
          if (operation) event.preventDefault();
        }}
      >
        <header className="photo-editor-header">
          <div>
            <h2 id="photo-editor-title">
              {confirmRemoval ? "Remove profile photo?" : "Profile photo"}
            </h2>
            <p id="photo-editor-description" className="small muted">
              {confirmRemoval
                ? "Your initials will appear in place of your photo."
                : "Course creators’ photos appear on their public course pages."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close photo editor"
            className="photo-editor-close"
            disabled={operation !== null}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {!confirmRemoval && (
          <div
            className="photo-editor-preview"
            data-dragging={dragging}
            onDragOver={(event) => {
              event.preventDefault();
              if (!operation) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (!operation) choosePhoto(event.dataTransfer.files[0]);
            }}
          >
            <ProfileAvatar
              name={name}
              photo={selection?.url ?? photo}
              size={112}
            />
            <input
              ref={input}
              type="file"
              accept={imageTypes.join(",")}
              hidden
              onChange={(event) => {
                choosePhoto(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            <button
              className="outline-button small-button"
              type="button"
              onClick={() => input.current?.click()}
              disabled={operation !== null}
            >
              <ImagePlus size={16} aria-hidden="true" />
              {selection ? "Choose another photo" : "Choose photo"}
            </button>
            <p className="small muted">
              {selection
                ? selection.file.name
                : "Or drag and drop a JPG, PNG, or WebP up to 3 MB."}
            </p>
          </div>
        )}
        {error && (
          <p className="photo-editor-error small error" role="alert">
            {error}
          </p>
        )}
        <footer className="photo-editor-actions">
          {photo && !confirmRemoval && (
            <button
              type="button"
              className="photo-editor-remove"
              disabled={operation !== null}
              onClick={() => {
                setError("");
                setConfirmRemoval(true);
              }}
            >
              <Trash2 size={16} aria-hidden="true" /> Remove
            </button>
          )}
          <div>
            <button
              className="outline-button small-button"
              type="button"
              disabled={operation !== null}
              onClick={() => {
                if (confirmRemoval) {
                  setError("");
                  setConfirmRemoval(false);
                } else {
                  dialog.current?.close();
                }
              }}
            >
              Cancel
            </button>
            {confirmRemoval ? (
              <button
                className="button small-button photo-editor-confirm"
                type="button"
                disabled={operation !== null}
                onClick={() => void changePhoto("DELETE")}
              >
                {operation === "DELETE" ? "Removing…" : "Remove photo"}
              </button>
            ) : (
              <button
                className="button small-button"
                type="button"
                disabled={!selection || operation !== null}
                onClick={() => void changePhoto("PUT")}
              >
                {operation === "PUT" ? "Saving…" : "Save photo"}
              </button>
            )}
          </div>
        </footer>
      </dialog>
    </div>
  );
}
