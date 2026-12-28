import type { Metadata } from "next";
import { WallpaperPage } from "@/views/wallpaper";

const title = "To-Do List Wallpaper Maker - Todobee";
const description =
  "Turn your screen into a space for productivity. Create beautiful, personalized to-do list wallpapers for your desktop or mobile device to stay organized, focused, and inspired every day.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/wallpaper" },
  openGraph: {
    title,
    description,
    url: "/wallpaper",
    type: "website",
    siteName: "Todobee",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

function siteUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://todobee.com"
  ).replace(/\/+$/, "");
}

export default function Page() {
  const baseUrl = siteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${baseUrl}/wallpaper#webpage`,
    url: `${baseUrl}/wallpaper`,
    name: title,
    description,
    isPartOf: { "@id": `${baseUrl}/#website` },
    about: {
      "@type": "WebApplication",
      name: "Todobee",
      url: baseUrl,
      description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <WallpaperPage />
    </>
  );
}
