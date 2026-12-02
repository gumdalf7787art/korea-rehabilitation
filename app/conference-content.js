import WritingContent from "@gumdalf7787art/website-writing-module/renderer";
import { noticeImageAlt } from "@gumdalf7787art/website-writing-module/content";
import { conferenceMediaBase } from "../lib/conference-registration";

export default function ConferenceContent({ blocks }) {
  if (!blocks?.length) return null;
  const content = blocks.map((block) => block.type === "image" ? {
    ...block,
    alt: !block.alt || block.alt === noticeImageAlt ? "학술대회 안내 이미지" : block.alt,
    caption: block.caption === noticeImageAlt ? "" : block.caption,
  } : block);
  return <WritingContent blocks={content} mediaBaseUrl={conferenceMediaBase} />;
}
