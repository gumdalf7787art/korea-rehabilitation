import WritingContent from "@gumdalf7787art/website-writing-module/renderer";
import { conferenceMediaBase } from "../lib/conference-registration";

export default function ConferenceContent({ blocks }) {
  return blocks?.length > 0 && <WritingContent blocks={blocks} mediaBaseUrl={conferenceMediaBase} />;
}
