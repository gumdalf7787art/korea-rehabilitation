import Link from "next/link";
import { ChevronRight, CircleHelp, FileText, FolderOpen, Images, Megaphone, Newspaper, Shield, Video } from "lucide-react";
import { managementUrl } from "./management-url";
import { legalConsultationPage } from "../../lib/site";
import "./board-management.css";

export const boardAdmin = {
  notices: { title: "공지사항", tab: "boards", params: { board: "notices" }, icon: Megaphone },
  insurance: { title: "보험", tab: "boards", params: { board: "insurance" }, icon: Shield },
  gallery: { title: "포토갤러리", tab: "boards", params: { board: "gallery" }, icon: Images },
  lecture: { title: "학술동영상", tab: "files", params: { kind: "lecture" }, icon: Video },
  files: { title: "자료실", tab: "files", params: {}, icon: FolderOpen },
  qa: { title: "Q&A게시판", tab: "consult", params: { board: "qa" }, icon: CircleHelp },
  consult: { title: legalConsultationPage.title, tab: "consult", params: { board: "insurance" }, icon: FileText },
  medical: { title: "최근 의료계 뉴스", tab: "boards", params: { board: "medical" }, icon: Newspaper },
};

export function boardAdminUrl(board, params) {
  const item = boardAdmin[board];
  return managementUrl(item.tab, { ...item.params, ...params });
}

export default function BoardNavigation({ active }) {
  return <nav className="boardAdminNav" aria-label="게시판 관리 분류">
    {Object.entries(boardAdmin).map(([key, { title, icon: Icon }]) => (
      <Link key={key} href={boardAdminUrl(key)} aria-current={active === key ? "page" : undefined}>
        <Icon size={21} aria-hidden="true" /><strong>{title}</strong><ChevronRight size={16} aria-hidden="true" />
      </Link>
    ))}
  </nav>;
}
