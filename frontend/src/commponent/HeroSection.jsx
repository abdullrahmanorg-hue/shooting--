import React, { useCallback, useEffect, useMemo, useState } from "react";
import hero2 from "../assets/hero2.jpg";
import hero22 from "../assets/hero22.jpg";
import hero4 from "../assets/hero4.jpg";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/pagination";
import { Autoplay, Pagination } from "swiper/modules";
import { useTranslation } from "react-i18next";
import { API_BASE, apiUrl } from "./api";

const HERO_CONFIG_UPDATED_EVENT = "heroConfigUpdated";

const getDefaultConfig = (t) => ({
  marquee: t("heroMarquee") || "✨ Discover Your Style — Shine Like a Shooting Star",
  slides: [
    { image: hero2,  alt: t("hero2Alt")  || "Hero 1" },
    { image: hero22, alt: t("hero22Alt") || "Hero 2" },
    { image: hero4,  alt: t("hero4Alt")  || "Hero 3" },
  ],
});

// ✅ بتحول /uploads/hero/x.jpg  →  https://domain.com/uploads/hero/x.jpg
const resolveImage = (img) => {
  if (!img) return "";
  if (img.startsWith("http") || img.startsWith("blob")) return img;
  return `${API_BASE}${img}`;
};

export default function HeroSection() {
  const { t } = useTranslation();
  const [config, setConfig] = useState(() => getDefaultConfig(t));
  const [loading, setLoading] = useState(true);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch(apiUrl("/api/hero"));
      if (!res.ok) throw new Error("Failed to load hero");
      const data = await res.json();

      const serverSlides = (data.slides || []).filter((s) => s.image);

      setConfig({
        marquee: data.marquee || getDefaultConfig(t).marquee,
        slides: serverSlides.length
          ? serverSlides.map((s) => ({
              image: resolveImage(s.image), // ✅ الإصلاح هنا
              alt:   s.alt || "",
            }))
          : getDefaultConfig(t).slides,
      });
    } catch {
      setConfig(getDefaultConfig(t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  useEffect(() => {
    window.addEventListener(HERO_CONFIG_UPDATED_EVENT, fetchConfig);
    return () => window.removeEventListener(HERO_CONFIG_UPDATED_EVENT, fetchConfig);
  }, [fetchConfig]);

  const slides = useMemo(() => {
    const withImages = (config.slides || []).filter((s) => s?.image);
    return withImages.length > 0 ? withImages : getDefaultConfig(t).slides;
  }, [config.slides, t]);

  if (loading) {
    return (
      <div className="h-dvh bg-gray-300 dark:bg-black flex items-center justify-center">
        <span className="text-gray-500 dark:text-gray-400">Loading…</span>
      </div>
    );
  }

  return (
    <div>
      <div className="h-dvh bg-gray-300 dark:bg-black">
        <Swiper
          modules={[Autoplay, Pagination]}
          autoplay={{ delay: 5000 }}
          pagination={{ clickable: true }}
          loop={true}
          className="w-full h-full"
        >
          {slides.map((slide, index) => (
            <SwiperSlide key={index} className="relative w-full h-full">
              <img
                src={slide.image}
                alt={slide.alt || "Hero slide"}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/20" />
              {(slide.title || slide.alt) && (
                <h2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white text-3xl font-bold text-center drop-shadow-lg">
                  {slide.title || slide.alt}
                </h2>
              )}
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      <marquee className="bg-black text-white p-3 font-semibold dark:text-[#fff2e1]">
        {config.marquee} &nbsp;&nbsp;&nbsp; {config.marquee} &nbsp;&nbsp;&nbsp; {config.marquee}
      </marquee>
    </div>
  );
}