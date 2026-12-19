export type Evidence = { label: string; url?: string; sourceFile?: string; verified: boolean };
export type ProjectStatus =
  | "Published"
  | "Completed research"
  | "Tested educational prototype"
  | "Prototype"
  | "Academic systems study"
  | "Course-use proposal"
  | "Exploratory"
  | "Proposal"
  | "Under development"
  | "Playground experiment"
  | "APK built";
export type ProjectMedia = { src: string; alt: string; caption?: string };
export type Project = {
  slug: string; title: string; shortDescription: string; category: string[]; status: ProjectStatus;
  yearStart?: number; yearEnd?: number | "Present"; role: string; problem: string; approach: string[];
  results: string[]; limitations?: string[]; collaborators?: string[];
  links?: { label: string; href: string }[]; featured: boolean; evidence: Evidence[];
  media?: ProjectMedia[];
  technicalHighlights?: string[];
  validation?: { status: string; summary: string; metrics: { label: string; value: string }[] };
  architecture?: ProjectMedia;
  drivetrainVisualization?: ProjectMedia;
};
export type Publication = {
  status: "published" | "working";
  title: string;
  authors: string;
  authorNames?: string[];
  venue: string;
  year: number;
  type: string;
  summary: string;
  href?: string;
  doi?: string;
  pubmed?: string;
  pmc?: string;
  correction?: { label: string; href: string };
  role?: string;
  evidence: Evidence[];
};
export type ScienceArticle = {
  title: string;
  venue: string;
  publishedAt: string;
  publishedAtISO: string;
  summary: string;
  href: string;
};
