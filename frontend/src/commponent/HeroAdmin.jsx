import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import axios from "axios";
import { API_BASE, apiUrl } from "./api";

const HERO_CONFIG_UPDATED_EVENT = "heroConfigUpdated";

const DEFAULT_CONFIG = (t) => ({
  title: t("hero") || "Discover Your Style — Shine Like a Shooting Star",
  slides: [
    { label: "Slide 1", image: "", alt: t("hero2Alt") || "Hero Image 1" },
    { label: "Slide 2", image: "", alt: t("hero22Alt") || "Hero Image 2" },
    { label: "Slide 3", image: "", alt: t("hero4Alt") || "Hero Image 3" },
  ],
});

export default function HeroAdmin() {
  const { t } = useTranslation();
  const [config, setConfig] = useState(() => DEFAULT_CONFIG(t));
  const [filesToUpload, setFilesToUpload] = useState({});
  const [clearedSlides, setClearedSlides] = useState({});
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const fetchConfig = useCallback(async () => {
    try {
      setError(null);
      const { data } = await axios.get(apiUrl("/api/hero"), { withCredentials: true });
      setConfig({
        title: data.title ?? DEFAULT_CONFIG(t).title,
        slides: (data.slides || []).length
          ? data.slides.map((s, i) => ({
              label: `Slide ${i + 1}`,
              image: s.image ? (s.image.startsWith("http") ? s.image : `${API_BASE}${s.image}`) : "",
              alt: s.alt || "",
            }))
          : DEFAULT_CONFIG(t).slides,
      });
      setFilesToUpload({});
      setClearedSlides({});
    } catch (err) {
      setError(err.response?.status === 401 ? "Unauthorized: Please login again." : err.message);
      setConfig(DEFAULT_CONFIG(t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const onChange = (path, value) => {
    setConfig((prev) => {
      const updated = { ...prev };
      if (path === "title") {
        updated.title = value;
      } else if (path.startsWith("slides.")) {
        const [, indexStr, key] = path.split(".");
        updated.slides = [...updated.slides];
        updated.slides[Number(indexStr)] = { ...updated.slides[Number(indexStr)], [key]: value };
      }
      return updated;
    });
  };

  const onFileSelect = (index, file) => {
    if (!file) {
      setFilesToUpload((f) => ({ ...f, [index]: null }));
      onChange(`slides.${index}.image`, "");
      return;
    }
    setFilesToUpload((f) => ({ ...f, [index]: file }));
    setClearedSlides((c) => ({ ...c, [index]: false }));
    onChange(`slides.${index}.image`, URL.createObjectURL(file));
  };

  const onRemoveImage = (index) => {
    setFilesToUpload((f) => ({ ...f, [index]: null }));
    setClearedSlides((c) => ({ ...c, [index]: true }));
    onChange(`slides.${index}.image`, "");
  };

  const addSlide = () => {
    setConfig((prev) => ({
      ...prev,
      slides: [...prev.slides, { label: `Slide ${prev.slides.length + 1}`, image: "", alt: "" }],
    }));
  };

  const removeSlide = (index) => {
    if (config.slides.length <= 1) return;
    setConfig((prev) => ({ ...prev, slides: prev.slides.filter((_, i) => i !== index) }));
    setFilesToUpload((f) => { const n = { ...f }; delete n[index]; return n; });
    setClearedSlides((c) => { const n = { ...c }; delete n[index]; return n; });
  };

  const buildForm = (cfg) => {
    const form = new FormData();
    form.append("title", cfg.title);
    form.append("slideCount", String(cfg.slides.length));
    cfg.slides.forEach((slide, i) => {
      form.append(`alt${i}`, slide.alt ?? "");
      if (filesToUpload[i])  form.append(`image${i}`, filesToUpload[i]);
      if (clearedSlides[i])  form.append(`clearImage${i}`, "1");
    });
    return form;
  };

  const onSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await axios.put(apiUrl("/api/hero"), buildForm(config), {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSaved(true);
      setFilesToUpload({});
      setClearedSlides({});
      setTimeout(() => setSaved(false), 2000);
      window.dispatchEvent(new CustomEvent(HERO_CONFIG_UPDATED_EVENT));
      await fetchConfig();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const onReset = async () => {
    if (!window.confirm("Reset to default settings?")) return;
    setSaving(true);
    setError(null);
    try {
      const defaultCfg = DEFAULT_CONFIG(t);
      const form = new FormData();
      form.append("title", defaultCfg.title);
      form.append("slideCount", String(defaultCfg.slides.length));
      defaultCfg.slides.forEach((slide, i) => {
        form.append(`alt${i}`, slide.alt ?? "");
        form.append(`clearImage${i}`, "1");
      });
      await axios.put(apiUrl("/api/hero"), form, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      window.dispatchEvent(new CustomEvent(HERO_CONFIG_UPDATED_EVENT));
      await fetchConfig();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const previewSlides = useMemo(() => config.slides, [config.slides]);

  if (loading) return (
    <div className="flex items-center justify-center p-12 text-gray-500 dark:text-gray-400">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600 mr-2" />
      Loading hero settings…
    </div>
  );

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <div className="max-w-6xl mx-auto">
        <div className="py-8 lg:py-12">
          <div className="border-b border-gray-200 dark:border-gray-800 pb-8">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2">
                <h1 className="text-2xl lg:text-3xl font-light text-gray-900 dark:text-white">Hero Section</h1>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Manage your homepage hero content and images</p>
              </div>
              <div className="flex gap-3">
                <button onClick={onReset} disabled={saving}
                  className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition disabled:opacity-50">
                  Reset
                </button>
                <button onClick={onSave} disabled={saving}
                  className="px-4 py-2 text-sm bg-black dark:bg-white text-white dark:text-black rounded-lg hover:bg-gray-800 dark:hover:bg-gray-100 transition disabled:opacity-50 flex items-center gap-2">
                  {saving && <div className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />}
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          {error && <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3 text-sm text-red-800 dark:text-red-200">{error}</div>}
          {saved && <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg px-4 py-3 text-sm text-green-800 dark:text-green-200">Changes saved successfully ✓</div>}
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Content</h2>
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6 border border-gray-200 dark:border-gray-800">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Hero Title</label>
              <input value={config.title} onChange={(e) => onChange("title", e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-black dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                placeholder="Enter hero title" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">Images ({config.slides.length} slides)</h2>
              <button onClick={addSlide}
                className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition">
                + Add slide
              </button>
            </div>

            <div className="space-y-4">
              {config.slides.map((slide, index) => (
                <div key={index} className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6 border border-gray-200 dark:border-gray-800">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-medium text-gray-900 dark:text-white">{slide.label || `Slide ${index + 1}`}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Slide {index + 1} of {config.slides.length}</p>
                    </div>
                    {config.slides.length > 1 && (
                      <button onClick={() => removeSlide(index)}
                        className="text-xs text-red-500 hover:text-red-700 border border-red-200 dark:border-red-800 px-2 py-1 rounded transition">
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      {slide.image ? (
                        <div className="relative group">
                          <img src={slide.image} alt={slide.alt} className="w-full h-40 object-cover rounded-md border border-gray-200 dark:border-gray-700" />
                          <button onClick={() => onRemoveImage(index)}
                            className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition">
                            ✕ Remove
                          </button>
                        </div>
                      ) : (
                        <div className="w-full h-40 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-md flex items-center justify-center text-gray-400 dark:text-gray-500">
                          <div className="text-center">
                            <p className="text-2xl mb-1">🖼️</p>
                            <p className="text-xs">No image uploaded</p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Upload Image</label>
                        <input type="file" accept="image/*"
                          onChange={(e) => onFileSelect(index, e.target.files?.[0] || null)}
                          className="w-full text-xs text-gray-600 dark:text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-gray-100 file:text-gray-700 dark:file:bg-gray-800 dark:file:text-gray-300" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Alt Text</label>
                        <input value={slide.alt} onChange={(e) => onChange(`slides.${index}.alt`, e.target.value)}
                          className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-black dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                          placeholder="Describe the image…" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-800 pb-12">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Preview</h2>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-8 border border-gray-200 dark:border-gray-800">
            <div className="text-center space-y-6">
              <h3 className="text-xl font-light text-gray-900 dark:text-white">{config.title}</h3>
              <div className="flex justify-center gap-4 flex-wrap">
                {previewSlides.map((slide, idx) => (
                  <div key={idx} className="text-center">
                    {slide.image ? (
                      <img src={slide.image} alt={slide.alt} className="h-24 w-36 object-cover rounded-lg border border-gray-200 dark:border-gray-700 mb-2 shadow-sm" />
                    ) : (
                      <div className="h-24 w-36 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg flex items-center justify-center text-gray-400 mb-2">
                        <span className="text-xs">No image</span>
                      </div>
                    )}
                    <p className="text-xs text-gray-500 dark:text-gray-400">{slide.label || `Slide ${idx + 1}`}</p>
                    {slide.alt && <p className="text-xs text-gray-400 truncate max-w-36">{slide.alt}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}