import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import RallyHouseExperience from "./RallyHouseExperience";

export const metadata: Metadata = {
  title: "Rally House — Build a tennis club and play a match",
  description: "Build your club, challenge a member and replay your swing after the point.",
  alternates: { canonical: "/playground/rally-house" },
  openGraph: {
    type: "website", url: `${siteUrl}/playground/rally-house`,
    title: "Rally House | Arjan Singh Puniani",
    description: "Build a tennis club, play a point and replay your swing.",
    images: [{ url: "/rally-house/media/guide-club-living.webp", width: 1440, height: 960, alt: "Actual Rally House gameplay in a living miniature tennis club" }],
  },
  twitter: { card: "summary_large_image", title: "Rally House | Arjan Singh Puniani", description: "Build a tennis club, play a point and replay your swing.", images: ["/rally-house/media/guide-club-living.webp"] },
};
export default function RallyHousePage() { return <RallyHouseExperience />; }
