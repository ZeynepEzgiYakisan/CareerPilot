import type { ReactNode } from "react";
import { useState } from "react";
import {
  BriefcaseBusiness,
  Compass,
  FileText,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Upload,
  X,
} from "lucide-react";
import type { NavPage } from "../types/career";

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  cvFileName: string;
  hasCv: boolean;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "cv-analyzer", label: "CV Analyzer", icon: FileText },
  { id: "job-matcher", label: "Job Matcher", icon: BriefcaseBusiness },
  { id: "career-advisor", label: "Career Advisor", icon: Compass },
  { id: "interview-coach", label: "Interview Coach", icon: MessageSquareText },
];

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: "Dashboard",
  "cv-analyzer": "CV Analyzer",
  "job-matcher": "Job Matcher",
  "career-advisor": "Career Advisor",
  "interview-coach": "Interview Coach",
};

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6D28D9] text-white shadow-[0_2px_8px_rgba(109,40,217,0.22)]">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M21 3L10 14M21 3L14 21L10 14M21 3L3 10L10 14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <span
        className="text-[17px] font-semibold tracking-tight text-[#1A172B] whitespace-nowrap shrink-0"
        style={{ fontFamily: "var(--font-display)" }}
      >
        CareerPilot
      </span>
    </div>
  );
}

export function Layout({
  activePage,
  onNavigate,
  cvFileName,
  hasCv,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#EAE6F5]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#F2EFFA]">
        <button
          type="button"
          onClick={() => handleSelect("dashboard")}
          className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          aria-label="Go to CareerPilot dashboard"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C5775] hover:bg-[#F3EEFF] hover:text-[#1A172B] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
                isActive
                  ? "bg-[#F3EEFF] text-[#5B21B6]"
                  : "text-[#5C5775] hover:bg-[#F8F7FC] hover:text-[#1A172B]"
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? "text-[#6D28D9]" : "text-[#7E7996]"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#F2EFFA] p-4">
        <div className="rounded-xl bg-[#F8F7FC] p-3.5">
          <p className="text-xs font-medium text-[#5C5775]">Active CV</p>
          <p className="mt-1 truncate text-sm font-medium text-[#1A172B]">
            {hasCv ? cvFileName || "Pasted CV text" : "No CV added yet"}
          </p>
          <button
            type="button"
            onClick={() => handleSelect("cv-analyzer")}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-medium text-[#5B21B6] border border-[#EAE6F5] transition-colors duration-150 hover:bg-[#F3EEFF] hover:border-[#DDD6FE] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>{hasCv ? "Manage CV" : "Upload CV"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#1A172B]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            className="absolute inset-0 bg-[#1A172B]/25 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-[268px] max-w-[85vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-h-screen flex-col lg:pl-[256px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#EAE6F5] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5C5775] hover:bg-[#F3EEFF] hover:text-[#1A172B] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#7E7996] sm:inline whitespace-nowrap">
                CareerPilot
              </span>
              <span className="hidden text-[#D1CBE3] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-[#1A172B]">
                {PAGE_TITLES[activePage]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              handleSelect(activePage === "cv-analyzer" ? "job-matcher" : "cv-analyzer")
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.2)] transition-colors duration-150 hover:bg-[#5B21B6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {activePage === "cv-analyzer" ? (
              <span>Match a Job</span>
            ) : (
              <span>{hasCv ? "Review CV" : "Upload CV"}</span>
            )}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
