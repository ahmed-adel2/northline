import { getPublicClinicSettings } from "@/lib/public-clinic-settings";
import TestimonialsClient from "./testimonials-client";

export default async function TestimonialsPage() {
  const settings = await getPublicClinicSettings();
  return <TestimonialsClient clinicPhone={settings.phone} />;
}
