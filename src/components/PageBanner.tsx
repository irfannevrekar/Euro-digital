import Breadcrumbs, { type BreadcrumbItem } from "./Breadcrumbs";
import { phoneTitle } from "./industry/phone/headingSize";

type PageBannerProps = {
  title: string;
  breadcrumbs: BreadcrumbItem[];
};

function PageBanner({ title, breadcrumbs }: PageBannerProps) {
  return (
    <section
      className="relative isolate overflow-hidden bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/backgroundImages/presence-banner.jpg')" }}
    >
      <div className="absolute inset-0 -z-10 bg-[#0b1538]/75" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl flex-col items-center px-6 py-16 text-center max-md:items-start max-md:px-5 max-md:py-10 md:px-12 md:py-26.5">
        <Breadcrumbs items={breadcrumbs} tone="light" className="mb-5 max-md:mb-3" />
        <h1 className="ph-title text-4xl font-bold leading-tight text-white md:text-5xl" style={phoneTitle(title)}>{title}</h1>
      </div>
    </section>
  );
}

export default PageBanner;
