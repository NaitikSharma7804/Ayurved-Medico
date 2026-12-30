import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { INSTITUTION_FACTS } from "@pamch/shared-types";

export const metadata: Metadata = {
  title: "Punjab Ayurved College’s Pharmacy | Online Ayurvedic Care",
  description:
    "Request a free video consultation with an Ayurveda doctor, find your prescription and check medicine delivery to your PIN code from Sri Ganganagar, Rajasthan.",
};

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MedicalBusiness",
    name: `${INSTITUTION_FACTS.name} â€” Online Consultation & Ayurvedic Pharmacy`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar",
      addressLocality: "Sri Ganganagar",
      addressRegion: "Rajasthan",
      postalCode: "335037",
      addressCountry: "IN",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <HomeContent />
    </>
  );
}
