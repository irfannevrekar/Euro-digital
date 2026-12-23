import ServiceHeroBunny from "./ServiceHeroBunny";
import ServiceHeroNativeVideo from "./ServiceHeroNativeVideo";
import { isBunnyStreamUrl } from "../utils/bunnyStream";

interface ServiceHeroVideoProps {
  videoUrl: string;
  overlayTitle: string;
  ctaLink: string;
  thumbnail?: string;
}

const ServiceHeroVideo = ({ videoUrl, overlayTitle, ctaLink, thumbnail }: ServiceHeroVideoProps) => {
  if (isBunnyStreamUrl(videoUrl)) {
    return (
      <ServiceHeroBunny videoUrl={videoUrl} overlayTitle={overlayTitle} thumbnail={thumbnail} />
    );
  }

  return (
    <ServiceHeroNativeVideo
      videoUrl={videoUrl}
      overlayTitle={overlayTitle}
      ctaLink={ctaLink}
    />
  );
};

export default ServiceHeroVideo;
