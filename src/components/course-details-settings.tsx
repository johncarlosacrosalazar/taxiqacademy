"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { CourseThumbnail } from "./course-thumbnail";
import {
  courseThumbnailSchema,
  certificateBackgroundMaxBytes,
} from "@/lib/course-settings";
import type { CourseSettings } from "@/lib/course-settings";
import { CertificateArtwork } from "./certificate-artwork";

export function CourseDetailsSettings({
  settings,
  onChange,
}: {
  settings: CourseSettings;
  onChange: (settings: CourseSettings) => void;
}) {
  const [backgroundError, setBackgroundError] = useState("");
  const certificate = settings.certificate;
  const background = certificate?.background;
  const thumbnail = courseThumbnailSchema.safeParse(settings.thumbnail ?? "");
  return (
    <>
      <div className="form-grid">
        <label>
          Course thumbnail
          <input
            type="text"
            inputMode="url"
            maxLength={2048}
            value={settings.thumbnail ?? ""}
            placeholder="https://example.com/course-thumbnail.webp"
            onChange={(event) =>
              onChange({ ...settings, thumbnail: event.currentTarget.value })
            }
          />
          <small>
            Enter an HTTPS image URL or leave it blank to use the default
            thumbnail.
          </small>
          {!thumbnail.success && (
            <small className="error">{thumbnail.error.issues[0].message}</small>
          )}
        </label>
        <div
          className="course-thumbnail-editor-preview"
          aria-label="Thumbnail preview"
        >
          <CourseThumbnail
            src={thumbnail.success ? thumbnail.data : undefined}
          />
        </div>
      </div>
      <div className="form-grid">
        <label>
          Content release
          <select
            value={settings.sequentialRelease ? "sequential" : "all"}
            onChange={(event) =>
              onChange({
                ...settings,
                sequentialRelease: event.currentTarget.value === "sequential",
              })
            }
          >
            <option value="all">All activities available</option>
            <option value="sequential">Unlock in curriculum order</option>
          </select>
          <small>Finish required lessons and pass required quizzes to unlock later activities.</small>
        </label>
        <label>
          Language options
          <input
            maxLength={60}
            value={settings.language}
            onChange={(e) =>
              onChange({ ...settings, language: e.target.value })
            }
            placeholder={"e.g. English, Espa\u00f1ol & Fran\u00e7ais"}
          />
          <small>Displayed on the course page.</small>
        </label>
        <label>
          Tags (one per line)
          <textarea
            rows={3}
            value={settings.tags.join("\n")}
            onChange={(e) =>
              onChange({ ...settings, tags: e.target.value.split("\n") })
            }
            placeholder={"Web development\nNext.js"}
          />
          <small>Up to 12 tags, shown on the course page.</small>
        </label>
      </div>
      <div className="form-grid">
        {(
          [
            ["fieldOfStudy", "Field of study", "Federal Tax Law Topics"],
            ["downloadableMaterials", "Downloadable materials", "PDF"],
            ["ceReporting", "CE reporting schedule", "Every Wednesday"],
          ] as const
        ).map(([key, label, placeholder]) => (
          <label key={key}>
            {label}
            <input
              value={settings.information?.[key] ?? ""}
              maxLength={120}
              placeholder={placeholder}
              onChange={(event) =>
                onChange({
                  ...settings,
                  information: {
                    ...settings.information,
                    [key]: event.currentTarget.value,
                  },
                })
              }
            />
          </label>
        ))}
        <label>
          Open book
          <select
            value={
              settings.information?.openBook === undefined
                ? ""
                : String(settings.information.openBook)
            }
            onChange={(event) => {
              const value = event.currentTarget.value;
              onChange({
                ...settings,
                information: {
                  ...settings.information,
                  openBook: value === "" ? undefined : value === "true",
                },
              });
            }}
          >
            <option value="">Not specified</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
      </div>
      <label className="editor-toggle">
        <span>
          <strong>Feature this course</strong>
          <small>
            Add a Featured badge to the published course and its catalog card.
          </small>
        </span>
        <input
          type="checkbox"
          checked={settings.featured}
          onChange={(e) =>
            onChange({ ...settings, featured: e.target.checked })
          }
        />
      </label>
      <label className="editor-toggle">
        <span>
          <strong>Award a completion certificate</strong>
          <small>
            Learners earn it when they pass this published course revision.
          </small>
        </span>
        <input
          type="checkbox"
          checked={settings.certificate !== null}
          onChange={(e) =>
            onChange({
              ...settings,
              certificate: e.target.checked
                ? {
                    issuer: "Tax IQ Academy",
                    providerNumber: "",
                    programNumber: "",
                    creditHours: null,
                  }
                : null,
            })
          }
        />
      </label>
      {settings.certificate && (
        <div className="form-grid">
          {(
            [
              ["issuer", "Certificate issuer", 120],
              ["providerNumber", "CE provider number", 60],
              ["programNumber", "CE program number", 80],
            ] as const
          ).map(([key, label, maxLength]) => (
            <label key={key}>
              {label}
              <input
                maxLength={maxLength}
                value={settings.certificate?.[key] ?? ""}
                onChange={(e) => {
                  if (settings.certificate)
                    onChange({
                      ...settings,
                      certificate: {
                        ...settings.certificate,
                        [key]: e.target.value,
                      },
                    });
                }}
              />
            </label>
          ))}
          <label>
            CE credit hours
            <input
              type="number"
              min="0"
              max="1000"
              step="any"
              value={settings.certificate.creditHours ?? ""}
              onChange={(e) => {
                if (settings.certificate)
                  onChange({
                    ...settings,
                    certificate: {
                      ...settings.certificate,
                      creditHours:
                        e.target.value === "" ? null : Number(e.target.value),
                    },
                  });
              }}
            />
            <small>
              When blank, the course page uses a CE tag such as 2 CE if one is
              set.
            </small>
          </label>
        </div>
      )}
      {certificate && (
        <div className="form-grid">
          <label className="span-two">
            Certificate background
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!file) return;
                if (
                  !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
                  file.size > certificateBackgroundMaxBytes
                ) {
                  setBackgroundError("Choose a PNG, JPEG, or WebP up to 400 KB.");
                  return;
                }
                setBackgroundError("");
                const reader = new FileReader();
                reader.onerror = () =>
                  setBackgroundError("Could not read the image.");
                reader.onload = () => {
                  const image = String(reader.result);
                  const preview = new Image();
                  preview.onerror = () =>
                    setBackgroundError("Could not open the image.");
                  preview.onload = () =>
                    onChange({
                      ...settings,
                      certificate: {
                        ...certificate,
                        background: {
                          name: background?.name ?? { x: 50, y: 50, size: 4 },
                          date: background?.date ?? { x: 50, y: 75, size: 2 },
                          image,
                        },
                      },
                    });
                  preview.src = image;
                };
                reader.readAsDataURL(file);
              }}
            />
            <small>
              PNG, JPEG, or WebP up to 400 KB. Include fixed text and CE details in the
              artwork. Leave space for the learner name and completion date.
            </small>
          </label>
          {backgroundError && <p role="alert">{backgroundError}</p>}
          {background && (
            <>
              <div className="span-two">
                <CertificateArtwork
                  background={background}
                  name="Sample Learner"
                  date="June 1, 2027"
                />
              </div>
              {(["name", "date"] as const).map((field) => (
                <fieldset key={field}>
                  <legend>
                    {field === "name" ? "Learner name" : "Completion date"}
                  </legend>
                  {(
                    [
                      ["x", "Horizontal position (%)", 0, 100],
                      ["y", "Vertical position (%)", 0, 100],
                      ["size", "Text size (% of width)", 1, 10],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <label key={key}>
                      {label}
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={0.5}
                        value={background[field][key]}
                        onChange={(e) =>
                          onChange({
                            ...settings,
                            certificate: {
                              ...certificate,
                              background: {
                                ...background,
                                [field]: {
                                  ...background[field],
                                  [key]: Number(e.target.value),
                                },
                              },
                            },
                          })
                        }
                      />
                      <output>{background[field][key]}%</output>
                    </label>
                  ))}
                </fieldset>
              ))}
              <button
                type="button"
                className="outline-button"
                onClick={() => {
                  onChange({
                    ...settings,
                    certificate: {
                      issuer: certificate.issuer,
                      providerNumber: certificate.providerNumber,
                      programNumber: certificate.programNumber,
                      creditHours: certificate.creditHours,
                    },
                  });
                }}
              >
                Remove background
              </button>
            </>
          )}
        </div>
      )}
      <div className="editor-faq-heading">
        <div>
          <h3>Frequently asked questions</h3>
          <p className="small muted">
            Help learners decide if this course is right for them.
          </p>
        </div>
        <span className="tag sage">{settings.faqs.length} / 20</span>
      </div>
      {!settings.faqs.length && (
        <div className="editor-empty">
          <h3>A little clarity goes a long way.</h3>
          <p>
            Explain the tools learners need, the time commitment, or the support
            they can expect.
          </p>
        </div>
      )}
      {settings.faqs.map((faq, index) => (
        <div key={index} className="editor-faq">
          <div className="row between">
            <strong>Question {index + 1}</strong>
            <button
              type="button"
              className="text-button"
              aria-label={`Remove FAQ ${index + 1}`}
              onClick={() =>
                onChange({
                  ...settings,
                  faqs: settings.faqs.filter((_, i) => i !== index),
                })
              }
            >
              <Trash2 size={15} /> Remove
            </button>
          </div>
          <label>
            Question
            <input
              maxLength={200}
              value={faq.question}
              onChange={(e) =>
                onChange({
                  ...settings,
                  faqs: settings.faqs.map((f, i) =>
                    i === index ? { ...f, question: e.target.value } : f,
                  ),
                })
              }
              placeholder="Do I need any prior experience?"
            />
          </label>
          <label>
            Answer
            <textarea
              maxLength={2000}
              rows={3}
              value={faq.answer}
              onChange={(e) =>
                onChange({
                  ...settings,
                  faqs: settings.faqs.map((f, i) =>
                    i === index ? { ...f, answer: e.target.value } : f,
                  ),
                })
              }
            />
          </label>
        </div>
      ))}
      <button
        type="button"
        className="outline-button small-button"
        disabled={settings.faqs.length >= 20}
        onClick={() =>
          onChange({
            ...settings,
            faqs: [...settings.faqs, { question: "", answer: "" }],
          })
        }
      >
        <Plus size={16} /> Add FAQ
      </button>
    </>
  );
}
