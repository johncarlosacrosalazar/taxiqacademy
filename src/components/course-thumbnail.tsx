"use client";

import { useState } from "react";
import Image from "next/image";

const defaultThumbnail = "/tax-iq-academy-logo.png";

export function CourseThumbnail({ src }: { src?: string }) {
  const [failedSource, setFailedSource] = useState<string>();
  const thumbnail = src && src !== failedSource ? src : undefined;

  return (
    <div className="course-thumbnail" data-default={!thumbnail}>
      <Image
        src={thumbnail ?? defaultThumbnail}
        alt=""
        fill
        unoptimized
        referrerPolicy="no-referrer"
        onError={() => {
          if (thumbnail) setFailedSource(thumbnail);
        }}
      />
    </div>
  );
}
