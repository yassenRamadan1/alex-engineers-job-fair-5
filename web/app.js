/* ==========================================================================
   Bilingual Glassdoor-Style Engineering Job Finder
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.JOB_FAIR_DATA;
  if (!DATA) {
    console.error("JOB_FAIR_DATA not found. Run enrich_and_export.py first.");
    return;
  }

  const Analytics = window.JobFairAnalytics || {
    track: () => {},
    setUserProps: () => {},
  };
  let searchTrackTimer = null;

  const I18N = {
    ar: {
      pageTitle: "وظائف ملتقى سوق العمل الهندسي الخامس | نقابة المهندسين بالإسكندرية",
      brandTitle: "وظائف الملتقى الهندسي 5",
      brandSubtitle: "نقابة المهندسين بالإسكندرية",
      eventDate: "الجمعة 11 ديسمبر 2026",
      fieldLabel: "المجال الهندسي",
      expLabel: "سنوات الخبرة",
      searchLabel: "بحث بالمسمى أو الشركة",
      searchPlaceholder: "مثال: BIM، كهرباء، تبارك، KAHRABA...",
      allFields: "كل المجالات الهندسية",
      chipExactExp: "خبرة محددة فقط",
      chipInternships: "تدريب طلاب",
      chipShortlisted: "Shortlisted",
      resetFilters: "مسح الفلاتر",
      emptyTitle: "لا توجد وظائف مطابقة لهذا الاختيار",
      emptyDesc: "جرّب توسيع سنوات الخبرة أو اختيار مجال آخر أو إزالة كلمة البحث.",
      emptyReset: "عرض جميع الوظائف",
      backToJobs: "العودة للوظائف",
      expUnspecified: "الخبرة غير محددة",
      expInternship: "تدريب للطلاب",
      expFitShort: "مطابق لخبرتك",
      expFitBanner: "مناسب لمستوى خبرتك",
      tierLabels: {
        Platinum: "شريك بلاتيني",
        Gold: "شريك ذهبي",
        Silver: "شريك فضي",
        Participating: "شركة مشاركة",
      },
      viewOnPortal: "صفحة الشركة على موقع النقابة",
      viewOnPortalShort: "موقع النقابة",
      factExperience: "الخبرة المطلوبة",
      factField: "التخصص / المجال",
      factDepartment: "القسم / الإدارة",
      factStatus: "الحالة",
      statusOpen: "متاح للتقديم في الملتقى",
      statusShortlisted: "قائمة مختصرة (Shortlisted)",
      statusInternship: "فرصة تدريب",
      aboutCompany: "عن الشركة",
      noDescription: "لا يوجد وصف إضافي مسجل للشركة على موقع النقابة.",
      howToApplyTitle: "طريقة التقديم في الملتقى",
      howToApplyBody:
        "احفظ سيرتك الذاتية بصيغة PDF على هاتفك، وسجّل الحضور يوم الجمعة 11 ديسمبر 2026 (1:00 ظهرًا – 5:30 مساءً) بنادي المهندسين بالإسكندرية للحصول على كود التسجيل والتقديم مباشرة لدى ممثلي الشركة.",
      otherRolesTitle: "وظائف أخرى في",
      allCompanyRolesCount: (n) => `${n} وظيفة`,
      makeCvFitBtn: "طوّر الـ CV لهذه الوظيفة",
      makeCvFitBtnMobile: "طوّر الـ CV للوظيفة",
      cvDrawerTitle: "طوّر الـ CV ليناسب الوظيفة",
      cvDrawerSub: "تحليل ذكي عبر OCR + Google Gemini لمطابقة سيرتك الذاتية مع هذه الوظيفة",
      cvApiKeyLabel: "مفتاح Google Gemini API",
      cvGetApiKey: "احصل على مفتاح مجاني ↗",
      cvRememberKey: "حفظ المفتاح محليًا في هذا المتصفح فقط (لا يُخزّن على أي خادم)",
      cvUploadLabel: "ارفع سيرتك الذاتية (PDF / صورة / DOCX)",
      cvDropzoneMain: "اختر ملف الـ CV أو اسحبه هنا",
      cvDropzoneHint: "يدعم PDF (النصي والممسوح ضوئيًا عبر RapidOCR) وPNG/JPG وDOCX",
      cvViewEditText: "عرض / تعديل نص الـ CV المستخرج (أو اللصق مباشرة)",
      cvTextPlaceholder: "سيظهر هنا النص المستخرج من سيرتك الذاتية عبر OCR، أو يمكنك لصق النص مباشرة...",
      cvAnalyzeBtn: "تحليل الـ CV واقتراح التعديلات",
      cvAnalyzing: "جارٍ تحليل سيرتك الذاتية ومقارنتها بمتطلبات الوظيفة...",
      cvExtracting: "جارٍ استخراج النص من الملف باستخدام OCR...",
      cvExtractedOk: (meta) =>
        `✓ تم استخراج النص بنجاح (${meta.filename} — ${meta.ocr_engine} — ${meta.char_count} حرف)`,
      cvAttachedStaticOk: (name) =>
        `✓ تم إرفاق الملف (${name}) — سيُقرأ مباشرة عبر Gemini OCR عند الضغط على التحليل`,
      cvErrNoKey: "يرجى إدخال مفتاح Google Gemini API أولًا.",
      cvErrNoCv: "يرجى رفع ملف الـ CV (أو لصق نص السيرة الذاتية) أولًا.",
      cvErrBackendOffline:
        "للمعالجة عبر OCR وGemini، شغّل الخادم المحلي (serve.py) وافتح الصفحة عبر http://127.0.0.1:8765.",
      reportOverallTitle: "نصائح عامة شاملة لتحسين الـ CV",
      reportSectionsHeading: "تعديلات محددة لكل قسم في الـ CV",
      reportMustAdd: "ما يجب إضافته في هذا القسم:",
      reportExampleLabel: "مثال جاهز للنسخ والتعديل",
      reportCopy: "نسخ",
      reportCopied: "تم النسخ ✓",
      reportKeywordsTitle: "كلمات مفتاحية مهمة لأنظمة الفرز (ATS)",
      reportPitchTitle: "نصيحة سريعة عند التقديم في بوث الشركة بالملتقى",
      secStatuses: {
        strong: "قوي",
        needs_update: "يحتاج تطوير",
        missing: "ناقص",
      },
      aboutNavBtn: "عن المطوّر",
      footerCraftedBy: "صُمّم وطُوّر ببصمة",
      creatorName: "ياسين رمضان حسن",
      creatorTaglineShort: "مهندس برمجيات — Android & Flutter وأنظمة IT",
      linkPortfolio: "البورتفوليو",
      footerFullAbout: "عن المطوّر",
      aboutEyebrow: "بصمة المطوّر",
      aboutDrawerTitle: "عن ياسين رمضان حسن",
      resultsSummary: (jobs, companies, exactCount, expActive) => {
        const base = `عرض <strong>${jobs}</strong> وظيفة في <strong>${companies}</strong> شركة`;
        if (expActive && exactCount > 0 && exactCount < jobs) {
          return `${base} — <strong>${exactCount}</strong> مطابقة تمامًا لخبرتك`;
        }
        return base;
      },
      expOptions: [
        { value: "all", label: "كل سنوات الخبرة" },
        { value: "student", label: "طالب (تدريب عملي)" },
        { value: "0", label: "حديث تخرج (0 سنة)" },
        { value: "1", label: "سنة واحدة (1)" },
        { value: "2", label: "سنتان (2)" },
        { value: "3", label: "3 سنوات" },
        { value: "4", label: "4 سنوات" },
        { value: "5", label: "5 سنوات" },
        { value: "6-7", label: "6 – 7 سنوات" },
        { value: "8-10", label: "8 – 10 سنوات" },
        { value: "10+", label: "أكثر من 10 سنوات" },
      ],
    },
    en: {
      pageTitle: "5th Engineering Job Fair | Alexandria Engineers Syndicate",
      brandTitle: "Engineers Fair 5 Jobs",
      brandSubtitle: "Alexandria Engineers Syndicate",
      eventDate: "Friday, Dec 11, 2026",
      fieldLabel: "Engineering Field",
      expLabel: "Years of Experience",
      searchLabel: "Title or Company",
      searchPlaceholder: "e.g. Electrical, BIM, KAHRABA, Rowad...",
      allFields: "All Engineering Fields",
      chipExactExp: "Specified experience only",
      chipInternships: "Internships",
      chipShortlisted: "Shortlisted",
      resetFilters: "Reset filters",
      emptyTitle: "No positions match these filters",
      emptyDesc: "Try widening your years of experience, switching fields, or clearing your search.",
      emptyReset: "Show all positions",
      backToJobs: "Back to jobs",
      expUnspecified: "Any experience",
      expInternship: "Student Internship",
      expFitShort: "Fits your experience",
      expFitBanner: "Matches your selected experience",
      tierLabels: {
        Platinum: "Platinum Partner",
        Gold: "Gold Partner",
        Silver: "Silver Partner",
        Participating: "Participating",
      },
      viewOnPortal: "View Company on Syndicate Portal",
      viewOnPortalShort: "Portal",
      factExperience: "Required Experience",
      factField: "Engineering Field",
      factDepartment: "Department",
      factStatus: "Listing Status",
      statusOpen: "Open at Job Fair",
      statusShortlisted: "قائمة مختصرة (Shortlisted)",
      statusInternship: "Internship",
      aboutCompany: "About the Company",
      noDescription: "No additional company description is listed on the syndicate portal.",
      howToApplyTitle: "How to Apply at the Fair",
      howToApplyBody:
        "Save your CV as a PDF on your phone, check in on Friday, December 11, 2026 (1:00 PM – 5:30 PM) at the Alexandria Engineers Club to get your registration code, and submit directly at the company booth.",
      otherRolesTitle: "More open roles at",
      allCompanyRolesCount: (n) => `${n} roles`,
      makeCvFitBtn: "Make My CV Fit This Position",
      makeCvFitBtnMobile: "Tailor My CV",
      cvDrawerTitle: "Make My CV Fit This Position",
      cvDrawerSub: "Local OCR extraction + Google Gemini analysis tailored to this role",
      cvApiKeyLabel: "Google Gemini API Key",
      cvGetApiKey: "Get a free key ↗",
      cvRememberKey: "Remember key locally in this browser only (never stored on a server)",
      cvUploadLabel: "Upload your CV (PDF / Image / DOCX)",
      cvDropzoneMain: "Choose CV file or drag & drop here",
      cvDropzoneHint: "Supports text & scanned PDFs (via RapidOCR), PNG/JPG images, and DOCX",
      cvViewEditText: "View / edit extracted CV text (or paste directly)",
      cvTextPlaceholder: "Extracted CV text from OCR will appear here, or paste your CV text directly...",
      cvAnalyzeBtn: "Analyze & Tailor My CV",
      cvAnalyzing: "Analyzing your CV against this company and role requirements...",
      cvExtracting: "Extracting CV text with local OCR...",
      cvExtractedOk: (meta) =>
        `✓ Extracted successfully (${meta.filename} — ${meta.ocr_engine} — ${meta.char_count} chars)`,
      cvAttachedStaticOk: (name) =>
        `✓ File attached (${name}) — will be read directly via Gemini OCR when you analyze`,
      cvErrNoKey: "Please enter your Google Gemini API key first.",
      cvErrNoCv: "Please upload your CV file (or paste your CV text) first.",
      cvErrBackendOffline:
        "To use OCR extraction and Gemini analysis, run serve.py and open http://127.0.0.1:8765.",
      reportOverallTitle: "Overall Strategic Suggestions",
      reportSectionsHeading: "Specific Section-by-Section Suggestions",
      reportMustAdd: "Must add in this section:",
      reportExampleLabel: "Ready-to-use tailored example",
      reportCopy: "Copy",
      reportCopied: "Copied ✓",
      reportKeywordsTitle: "High-Impact ATS Keywords to Add",
      reportPitchTitle: "Job Fair Booth Pitch Tip",
      secStatuses: {
        strong: "Strong",
        needs_update: "Needs Update",
        missing: "Missing",
      },
      aboutNavBtn: "About",
      footerCraftedBy: "Crafted by",
      creatorName: "Yassen Ramadan Hassan",
      creatorTaglineShort: "Software Engineer — Android, Flutter & IT Systems",
      linkPortfolio: "Portfolio",
      footerFullAbout: "About Me",
      aboutEyebrow: "Creator Fingerprint",
      aboutDrawerTitle: "About Yassen Ramadan Hassan",
      resultsSummary: (jobs, companies, exactCount, expActive) => {
        const base = `Showing <strong>${jobs}</strong> ${jobs === 1 ? "position" : "positions"} across <strong>${companies}</strong> ${companies === 1 ? "company" : "companies"}`;
        if (expActive && exactCount > 0 && exactCount < jobs) {
          return `${base} — <strong>${exactCount}</strong> exact experience matches`;
        }
        return base;
      },
      expOptions: [
        { value: "all", label: "Any experience" },
        { value: "student", label: "Student (Internship)" },
        { value: "0", label: "Fresh Graduate (0 yrs)" },
        { value: "1", label: "1 year" },
        { value: "2", label: "2 years" },
        { value: "3", label: "3 years" },
        { value: "4", label: "4 years" },
        { value: "5", label: "5 years" },
        { value: "6-7", label: "6 – 7 years" },
        { value: "8-10", label: "8 – 10 years" },
        { value: "10+", label: "10+ years" },
      ],
    },
  };

  // Muted, refined avatar palette (no harsh neon)
  const AVATAR_PALETTE = [
    { bg: "#E8F5EC", fg: "#0A6D2C" },
    { bg: "#EAF1FB", fg: "#1D4E89" },
    { bg: "#F4EEF9", fg: "#5B348A" },
    { bg: "#FDF3E7", fg: "#9A520B" },
    { bg: "#EBF5F5", fg: "#0F6266" },
    { bg: "#FBECEE", fg: "#9E2A3A" },
    { bg: "#EEF1F5", fg: "#334155" },
  ];

  // Build quick lookup maps
  const companiesById = new Map(DATA.companies.map((c) => [c.id, c]));
  const fieldsById = new Map(DATA.fields.map((f) => [f.id, f]));
  const positionsByCompany = new Map();
  for (const pos of DATA.positions) {
    if (!positionsByCompany.has(pos.company_id)) {
      positionsByCompany.set(pos.company_id, []);
    }
    positionsByCompany.get(pos.company_id).push(pos);
  }

  // Application State (Arabic-first by default)
  const state = {
    lang: localStorage.getItem("jobfair_lang") === "en" ? "en" : "ar",
    field: "all",
    exp: "all",
    query: "",
    exactExpOnly: false,
    internshipsOnly: false,
    shortlistedOnly: false,
    selectedId: null,
    cvText: "",
    cvFileMeta: null,
    cvInlineFile: null,
    cvReportsByPosId: {},
  };

  // DOM References
  const el = {
    html: document.documentElement,
    brandHome: document.getElementById("brandHome"),
    langBtns: document.querySelectorAll(".lang-btn"),
    fieldSelect: document.getElementById("fieldSelect"),
    expSelect: document.getElementById("expSelect"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    resultsSummary: document.getElementById("resultsSummary"),
    chipExactExp: document.getElementById("chipExactExp"),
    chipInternships: document.getElementById("chipInternships"),
    chipShortlisted: document.getElementById("chipShortlisted"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    jobList: document.getElementById("jobList"),
    emptyState: document.getElementById("emptyState"),
    emptyResetBtn: document.getElementById("emptyResetBtn"),
    detailPane: document.getElementById("detailPane"),
    jobDetailContent: document.getElementById("jobDetailContent"),
    mobileBackBtn: document.getElementById("mobileBackBtn"),
    mobileDetailCompany: document.getElementById("mobileDetailCompany"),
    mobileDetailFooter: document.getElementById("mobileDetailFooter"),
    // CV Tailor Drawer elements
    cvDrawerBackdrop: document.getElementById("cvDrawerBackdrop"),
    cvDrawer: document.getElementById("cvDrawer"),
    closeCvDrawerBtn: document.getElementById("closeCvDrawerBtn"),
    cvTargetCard: document.getElementById("cvTargetCard"),
    geminiApiKeyInput: document.getElementById("geminiApiKeyInput"),
    toggleApiKeyBtn: document.getElementById("toggleApiKeyBtn"),
    geminiModelSelect: document.getElementById("geminiModelSelect"),
    rememberApiKeyCheck: document.getElementById("rememberApiKeyCheck"),
    cvDropzone: document.getElementById("cvDropzone"),
    cvFileInput: document.getElementById("cvFileInput"),
    ocrStatusBar: document.getElementById("ocrStatusBar"),
    cvTextDetails: document.getElementById("cvTextDetails"),
    cvTextArea: document.getElementById("cvTextArea"),
    runCvTailorBtn: document.getElementById("runCvTailorBtn"),
    cvErrorBox: document.getElementById("cvErrorBox"),
    cvLoadingBox: document.getElementById("cvLoadingBox"),
    cvReportContainer: document.getElementById("cvReportContainer"),
    // Creator About Drawer elements
    openAboutNavBtn: document.getElementById("openAboutNavBtn"),
    openAboutFooterBtn: document.getElementById("openAboutFooterBtn"),
    openAboutFooterNameBtn: document.getElementById("openAboutFooterNameBtn"),
    aboutDrawerBackdrop: document.getElementById("aboutDrawerBackdrop"),
    aboutDrawer: document.getElementById("aboutDrawer"),
    closeAboutDrawerBtn: document.getElementById("closeAboutDrawerBtn"),
    aboutDrawerBody: document.getElementById("aboutDrawerBody"),
  };

  function t(key) {
    return I18N[state.lang][key];
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function detectDir(str) {
    const s = String(str ?? "").trim();
    if (!s) return state.lang === "ar" ? "rtl" : "ltr";
    // Count Arabic vs Latin letters to determine natural reading direction
    const arCount = (s.match(/[\u0600-\u06FF]/g) || []).length;
    const latCount = (s.match(/[A-Za-z]/g) || []).length;
    if (arCount === 0 && latCount > 0) return "ltr";
    if (latCount === 0 && arCount > 0) return "rtl";
    return arCount >= latCount ? "rtl" : "ltr";
  }

  function bidiSpan(str) {
    const dir = detectDir(str);
    return `<span dir="${dir}" class="bidi-isolate">${escapeHtml(str)}</span>`;
  }

  function getAvatarInfo(company) {
    const color = AVATAR_PALETTE[(company.id - 1) % AVATAR_PALETTE.length];
    const clean = company.name
      .replace(/^(شركة|مجموعة شركات|مجموعة|الشركة|جهاز)\s+/u, "")
      .trim();
    const words = clean.split(/\s+/).filter(Boolean);
    let initials = "";
    if (/^[A-Za-z0-9]/.test(clean)) {
      initials =
        words.length >= 2
          ? (words[0][0] + words[1][0]).toUpperCase()
          : clean.slice(0, 2).toUpperCase();
    } else {
      initials = words[0] ? words[0].slice(0, 2) : "ش";
    }
    return { ...color, initials };
  }

  function renderCompanyLogo(company, extraClass = "") {
    const avatar = getAvatarInfo(company);
    const cls = extraClass ? `company-avatar ${extraClass}` : "company-avatar";
    if (company.logo_path) {
      return `
        <span
          class="${cls} company-logo-box"
          style="background:${avatar.bg};color:${avatar.fg}"
          data-fallback="${escapeHtml(avatar.initials)}"
        >
          <img
            src="${escapeHtml(company.logo_path)}"
            alt="${escapeHtml(company.name)}"
            class="company-logo-img"
            loading="lazy"
            onerror="const p=this.parentElement;p.classList.remove('company-logo-box');p.textContent=p.dataset.fallback||'';"
          />
        </span>
      `;
    }
    return `<span class="${cls}" style="background:${avatar.bg};color:${avatar.fg}">${escapeHtml(avatar.initials)}</span>`;
  }

  function parseUserExpRange(expVal) {
    if (expVal === "all" || expVal === "student") return null;
    if (expVal === "6-7") return [6, 7];
    if (expVal === "8-10") return [8, 10];
    if (expVal === "10+") return [10, 40];
    const n = Number(expVal);
    return Number.isFinite(n) ? [n, n] : null;
  }

  /**
   * Evaluates how well a position fits the selected experience filter.
   * Returns: 'exact' | 'open' | 'none'
   */
  function evaluateExperienceMatch(pos, expVal) {
    if (expVal === "all") return "all";

    if (expVal === "student") {
      return pos.is_internship || pos.exp_kind === "internship" ? "exact" : "none";
    }

    const range = parseUserExpRange(expVal);
    if (!range) return "all";
    const [uMin, uMax] = range;

    if (!pos.exp_specified) {
      return state.exactExpOnly ? "none" : "open";
    }

    // Student-only internships fit 0 years (fresh grad), not experienced engineers
    if (pos.is_internship && pos.max_years === 0) {
      return uMin === 0 ? "exact" : "none";
    }

    const pMin = pos.min_years ?? 0;
    const pMax = pos.max_years ?? 40;
    const overlaps = uMax >= pMin && uMin <= pMax;
    return overlaps ? "exact" : "none";
  }

  function getFilteredResults() {
    const q = state.query.trim().toLowerCase();
    const results = [];

    for (const pos of DATA.positions) {
      const comp = companiesById.get(pos.company_id);

      // 1. Field filter
      if (state.field !== "all" && !pos.fields.includes(state.field)) {
        continue;
      }

      // 2. Quick toggle filters
      if (state.internshipsOnly && !pos.is_internship) {
        continue;
      }
      if (state.shortlistedOnly && !pos.is_shortlisted) {
        continue;
      }

      // 3. Years of experience filter
      const expMatch = evaluateExperienceMatch(pos, state.exp);
      if (expMatch === "none") {
        continue;
      }

      // 4. Keyword search (title, company name, page heading, department, experience)
      if (q) {
        const haystack = [
          pos.title,
          pos.raw_text,
          pos.department || "",
          comp.name,
          comp.page_heading || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) {
          continue;
        }
      }

      results.push({ pos, comp, expMatch });
    }

    // Sort: when an experience level is active, prioritize exact matches first,
    // then Platinum -> Gold -> Silver, preserving directory order.
    const tierOrder = { Platinum: 1, Gold: 2, Silver: 3 };
    results.sort((a, b) => {
      if (state.exp !== "all") {
        const aScore = a.expMatch === "exact" ? 0 : 1;
        const bScore = b.expMatch === "exact" ? 0 : 1;
        if (aScore !== bScore) return aScore - bScore;
      }
      const ta = tierOrder[a.comp.partner_tier] || 4;
      const tb = tierOrder[b.comp.partner_tier] || 4;
      if (ta !== tb) return ta - tb;
      if (a.comp.id !== b.comp.id) return a.comp.id - b.comp.id;
      return a.pos.id - b.pos.id;
    });

    return results;
  }

  function populateSelects() {
    // Field counts across entire dataset
    const fieldCounts = {};
    for (const pos of DATA.positions) {
      for (const fid of pos.fields) {
        fieldCounts[fid] = (fieldCounts[fid] || 0) + 1;
      }
    }

    const fieldOptions = [
      `<option value="all">${escapeHtml(t("allFields"))} (${DATA.positions.length})</option>`,
      ...DATA.fields.map((f) => {
        const label = state.lang === "ar" ? f.ar : f.en;
        const cnt = fieldCounts[f.id] || 0;
        return `<option value="${f.id}">${escapeHtml(label)} (${cnt})</option>`;
      }),
    ];
    el.fieldSelect.innerHTML = fieldOptions.join("");
    el.fieldSelect.value = state.field;

    const expOptions = t("expOptions").map(
      (opt) => `<option value="${opt.value}">${escapeHtml(opt.label)}</option>`
    );
    el.expSelect.innerHTML = expOptions.join("");
    el.expSelect.value = state.exp;
  }

  function applyLanguage() {
    const isAr = state.lang === "ar";
    el.html.lang = state.lang;
    el.html.dir = isAr ? "rtl" : "ltr";
    document.title = t("pageTitle");

    el.langBtns.forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (typeof t(key) === "string") {
        node.textContent = t(key);
      }
    });

    el.searchInput.placeholder = t("searchPlaceholder");
    if (el.cvTextArea) {
      el.cvTextArea.placeholder = t("cvTextPlaceholder");
    }
    if (state.cvFileMeta && el.ocrStatusBar && !el.ocrStatusBar.classList.contains("hidden")) {
      el.ocrStatusBar.textContent = state.cvFileMeta.isStaticFallback
        ? t("cvAttachedStaticOk")(state.cvFileMeta.filename)
        : t("cvExtractedOk")(state.cvFileMeta);
    }
    populateSelects();
    render();
    if (el.cvDrawer && !el.cvDrawer.classList.contains("hidden")) {
      renderCvDrawerTarget();
      renderSavedReportIfAny();
    }
    if (el.aboutDrawer && !el.aboutDrawer.classList.contains("hidden")) {
      renderAboutDrawer();
    }
  }

  function formatExpLabel(pos) {
    if (pos.experience) return pos.experience;
    if (pos.is_internship) return t("expInternship");
    return t("expUnspecified");
  }

  function getFieldLabel(fid) {
    const f = fieldsById.get(fid);
    if (!f) return fid;
    return state.lang === "ar" ? f.ar : f.en;
  }

  function renderJobList(results) {
    const expActive = state.exp !== "all";
    const uniqueCompanies = new Set(results.map((r) => r.comp.id)).size;
    const exactCount = results.filter((r) => r.expMatch === "exact").length;

    el.resultsSummary.innerHTML = t("resultsSummary")(
      results.length,
      uniqueCompanies,
      exactCount,
      expActive
    );

    // Show/hide exact-experience chip only when a numeric experience level is selected
    const showExactChip = state.exp !== "all" && state.exp !== "student";
    el.chipExactExp.classList.toggle("hidden", !showExactChip);
    if (!showExactChip && state.exactExpOnly) {
      state.exactExpOnly = false;
      el.chipExactExp.classList.remove("active");
      el.chipExactExp.setAttribute("aria-pressed", "false");
    }

    const hasAnyFilter =
      state.field !== "all" ||
      state.exp !== "all" ||
      state.query.trim() !== "" ||
      state.exactExpOnly ||
      state.internshipsOnly ||
      state.shortlistedOnly;
    el.resetFiltersBtn.classList.toggle("hidden", !hasAnyFilter);
    el.clearSearchBtn.classList.toggle("hidden", state.query.trim() === "");

    if (results.length === 0) {
      el.jobList.innerHTML = "";
      el.emptyState.classList.remove("hidden");
      el.jobDetailContent.innerHTML = "";
      el.detailPane.classList.add("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");
    el.detailPane.classList.remove("hidden");

    // Ensure a valid selected position
    const exists = results.some((r) => r.pos.id === state.selectedId);
    if (!exists) {
      state.selectedId = results[0].pos.id;
    }

    const tierLabels = t("tierLabels");
    const cardsHtml = results
      .map(({ pos, comp, expMatch }) => {
        const isSelected = pos.id === state.selectedId;
        const tierLabel = tierLabels[comp.partner_tier] || comp.partner_tier;
        const expText = formatExpLabel(pos);

        let expPillClass = "pill-exp-neutral";
        if (expActive && expMatch === "exact") {
          expPillClass = "pill-exp-fit";
        } else if (!pos.exp_specified) {
          expPillClass = "pill-exp-open";
        }

        const primaryFields = pos.fields.slice(0, 2);

        return `
          <button
            type="button"
            class="job-card${isSelected ? " selected" : ""}"
            role="option"
            aria-selected="${isSelected}"
            data-pos-id="${pos.id}"
          >
            <div class="card-top">
              ${renderCompanyLogo(comp)}
              <div class="card-company-wrap">
                <span class="card-company">${bidiSpan(comp.name)}</span>
                <span class="tier-badge tier-${escapeHtml(comp.partner_tier)}">${escapeHtml(tierLabel)}</span>
              </div>
            </div>
            <div class="card-title-row">
              <h3 class="card-title" dir="${detectDir(pos.title)}">${escapeHtml(pos.title)}</h3>
              <span class="card-chevron" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </span>
            </div>
            <div class="card-meta">
              <span class="meta-pill ${expPillClass}">
                ${expActive && expMatch === "exact" ? '<span aria-hidden="true">✓</span> ' : ""}${bidiSpan(expText)}
              </span>
              ${primaryFields
                .map(
                  (fid) =>
                    `<span class="meta-pill pill-field">${escapeHtml(getFieldLabel(fid))}</span>`
                )
                .join("")}
              ${
                pos.is_internship
                  ? `<span class="meta-pill pill-internship">${escapeHtml(t("statusInternship"))}</span>`
                  : ""
              }
              ${
                pos.is_shortlisted
                  ? `<span class="meta-pill pill-shortlisted">Shortlisted</span>`
                  : ""
              }
            </div>
          </button>
        `;
      })
      .join("");

    el.jobList.innerHTML = cardsHtml;
  }

  function renderDetail(results) {
    const active = results.find((r) => r.pos.id === state.selectedId);
    if (!active) return;

    const { pos, comp, expMatch } = active;
    const avatar = getAvatarInfo(comp);
    const tierLabel = t("tierLabels")[comp.partner_tier] || comp.partner_tier;
    const expText = formatExpLabel(pos);
    const expActive = state.exp !== "all";

    const descParagraphs = (comp.description || "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const statusLabel = pos.is_shortlisted
      ? t("statusShortlisted")
      : pos.is_internship
      ? t("statusInternship")
      : t("statusOpen");

    // Other roles at this company (exclude current role)
    const companyRoles = (positionsByCompany.get(comp.id) || []).filter(
      (p) => p.id !== pos.id
    );

    const otherRolesHtml =
      companyRoles.length > 0
        ? `
        <section>
          <h3 class="detail-section-title">
            ${escapeHtml(t("otherRolesTitle"))} ${bidiSpan(comp.name)}
            <span style="font-weight:500;color:var(--ink-muted)">(${escapeHtml(t("allCompanyRolesCount")(companyRoles.length))})</span>
          </h3>
          <div class="other-roles-list">
            ${companyRoles
              .slice(0, 12)
              .map(
                (other) => `
              <button type="button" class="other-role-item" data-jump-pos="${other.id}">
                <span class="other-role-title" dir="${detectDir(other.title)}">${escapeHtml(other.title)}</span>
                <span class="other-role-exp">${bidiSpan(formatExpLabel(other))}</span>
              </button>
            `
              )
              .join("")}
          </div>
        </section>
      `
        : "";

    el.jobDetailContent.innerHTML = `
      <div class="detail-header">
        <div class="detail-company-row">
          ${renderCompanyLogo(comp, "detail-avatar")}
          <div>
            <h2 class="detail-company-name">${bidiSpan(comp.name)}</h2>
            <div class="detail-company-sub">
              <span class="tier-badge tier-${escapeHtml(comp.partner_tier)}">${escapeHtml(tierLabel)}</span>
              <span>•</span>
              <span>${escapeHtml(t("allCompanyRolesCount")(comp.positions_count))}</span>
            </div>
          </div>
        </div>

        <h1 class="detail-title" dir="${detectDir(pos.title)}">${escapeHtml(pos.title)}</h1>

        <div class="detail-badges">
          ${pos.fields
            .map((fid) => `<span class="meta-pill pill-field">${escapeHtml(getFieldLabel(fid))}</span>`)
            .join("")}
          ${
            pos.is_internship
              ? `<span class="meta-pill pill-internship">${escapeHtml(t("statusInternship"))}</span>`
              : ""
          }
          ${
            pos.is_shortlisted
              ? `<span class="meta-pill pill-shortlisted">Shortlisted</span>`
              : ""
          }
        </div>

        <div class="detail-cta-row">
          <button type="button" class="btn-primary" id="openCvTailorBtn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="9" y1="15" x2="15" y2="15"></line>
              <line x1="12" y1="12" x2="12" y2="18"></line>
            </svg>
            <span>${escapeHtml(t("makeCvFitBtn"))}</span>
          </button>
          <a
            href="${escapeHtml(comp.source_url)}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-secondary"
          >
            <span>${escapeHtml(t("viewOnPortal"))}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
              <polyline points="15 3 21 3 21 9"></polyline>
              <line x1="10" y1="14" x2="21" y2="3"></line>
            </svg>
          </a>
          ${
            expActive && expMatch === "exact"
              ? `<span class="fit-banner">✓ ${escapeHtml(t("expFitBanner"))}</span>`
              : ""
          }
        </div>
      </div>

      <div class="detail-body">
        <div class="detail-facts">
          <div class="fact-box">
            <div class="fact-label">${escapeHtml(t("factExperience"))}</div>
            <div class="fact-value">${bidiSpan(expText)}</div>
          </div>
          <div class="fact-box">
            <div class="fact-label">${escapeHtml(t("factField"))}</div>
            <div class="fact-value">${escapeHtml(pos.fields.map(getFieldLabel).join(" • "))}</div>
          </div>
          ${
            pos.department
              ? `
            <div class="fact-box">
              <div class="fact-label">${escapeHtml(t("factDepartment"))}</div>
              <div class="fact-value">${escapeHtml(pos.department)}</div>
            </div>
          `
              : ""
          }
          <div class="fact-box">
            <div class="fact-label">${escapeHtml(t("factStatus"))}</div>
            <div class="fact-value">${escapeHtml(statusLabel)}</div>
          </div>
        </div>

        <section>
          <h3 class="detail-section-title">${escapeHtml(t("aboutCompany"))}</h3>
          <div class="about-text">
            ${
              descParagraphs.length > 0
                ? descParagraphs
                    .map((p) => `<p dir="${detectDir(p)}">${escapeHtml(p)}</p>`)
                    .join("")
                : `<p>${escapeHtml(t("noDescription"))}</p>`
            }
          </div>
        </section>

        <div class="fair-note">
          <strong>${escapeHtml(t("howToApplyTitle"))}:</strong>
          ${escapeHtml(t("howToApplyBody"))}
        </div>

        ${otherRolesHtml}
      </div>
    `;

    el.jobDetailContent.scrollTop = 0;

    if (el.mobileDetailCompany) {
      el.mobileDetailCompany.innerHTML = bidiSpan(comp.name);
    }
    if (el.mobileDetailFooter) {
      el.mobileDetailFooter.innerHTML = `
        <button type="button" class="btn-primary" id="mobileOpenCvTailorBtn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="9" y1="15" x2="15" y2="15"></line>
            <line x1="12" y1="12" x2="12" y2="18"></line>
          </svg>
          <span>${escapeHtml(t("makeCvFitBtnMobile"))}</span>
        </button>
        <a
          href="${escapeHtml(comp.source_url)}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-secondary"
          id="mobilePortalLinkBtn"
        >
          <span>${escapeHtml(t("viewOnPortalShort"))}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </a>
      `;
    }
  }

  let lastResults = [];

  function render() {
    lastResults = getFilteredResults();
    renderJobList(lastResults);
    renderDetail(lastResults);
  }

  function resetAllFilters() {
    state.field = "all";
    state.exp = "all";
    state.query = "";
    state.exactExpOnly = false;
    state.internshipsOnly = false;
    state.shortlistedOnly = false;
    state.selectedId = null;

    el.fieldSelect.value = "all";
    el.expSelect.value = "all";
    el.searchInput.value = "";

    [el.chipExactExp, el.chipInternships, el.chipShortlisted].forEach((chip) => {
      chip.classList.remove("active");
      chip.setAttribute("aria-pressed", "false");
    });

    closeMobileDetail();
    render();
  }

  function syncBodyScrollLock() {
    const anyOverlayOpen =
      el.detailPane.classList.contains("mobile-open") ||
      !el.cvDrawer.classList.contains("hidden") ||
      !el.aboutDrawer.classList.contains("hidden");
    const val = anyOverlayOpen ? "hidden" : "";
    document.documentElement.style.overflow = val;
    document.body.style.overflow = val;
  }

  function openMobileDetail() {
    if (window.innerWidth <= 960) {
      el.detailPane.classList.add("mobile-open");
      syncBodyScrollLock();
    }
  }

  function closeMobileDetail() {
    el.detailPane.classList.remove("mobile-open");
    syncBodyScrollLock();
  }

  // Event Listeners
  el.langBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextLang = btn.dataset.lang;
      if (nextLang !== state.lang) {
        const prevLang = state.lang;
        state.lang = nextLang;
        localStorage.setItem("jobfair_lang", nextLang);
        Analytics.setUserProps({ app_language: nextLang });
        Analytics.track("language_switch", { from_lang: prevLang, to_lang: nextLang });
        applyLanguage();
      }
    });
  });

  el.brandHome.addEventListener("click", (e) => {
    e.preventDefault();
    resetAllFilters();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  el.fieldSelect.addEventListener("change", () => {
    state.field = el.fieldSelect.value;
    state.selectedId = null;
    render();
    Analytics.track("filter_field", {
      field_id: state.field,
      field_label: state.field === "all" ? "All" : getFieldLabel(state.field),
      result_count: lastResults.length,
      lang: state.lang,
    });
  });

  el.expSelect.addEventListener("change", () => {
    state.exp = el.expSelect.value;
    state.selectedId = null;
    if (state.exp === "student") {
      state.internshipsOnly = false;
      el.chipInternships.classList.remove("active");
      el.chipInternships.setAttribute("aria-pressed", "false");
    }
    render();
    Analytics.track("filter_experience", {
      exp_value: state.exp,
      result_count: lastResults.length,
      lang: state.lang,
    });
  });

  el.searchInput.addEventListener("input", () => {
    state.query = el.searchInput.value;
    state.selectedId = null;
    render();
    clearTimeout(searchTrackTimer);
    const term = state.query.trim();
    if (term.length >= 2) {
      searchTrackTimer = setTimeout(() => {
        Analytics.track("search_jobs", {
          search_term: term,
          result_count: lastResults.length,
          lang: state.lang,
        });
      }, 900);
    }
  });

  el.clearSearchBtn.addEventListener("click", () => {
    state.query = "";
    state.selectedId = null;
    el.searchInput.value = "";
    el.searchInput.focus();
    render();
  });

  function bindToggleChip(chipEl, stateKey, analyticsChipName) {
    chipEl.addEventListener("click", () => {
      state[stateKey] = !state[stateKey];
      state.selectedId = null;
      chipEl.classList.toggle("active", state[stateKey]);
      chipEl.setAttribute("aria-pressed", String(state[stateKey]));
      render();
      Analytics.track("filter_chip_toggle", {
        chip_name: analyticsChipName,
        enabled: state[stateKey],
        result_count: lastResults.length,
      });
    });
  }

  bindToggleChip(el.chipExactExp, "exactExpOnly", "exact_experience");
  bindToggleChip(el.chipInternships, "internshipsOnly", "internships");
  bindToggleChip(el.chipShortlisted, "shortlistedOnly", "shortlisted");

  el.resetFiltersBtn.addEventListener("click", () => {
    resetAllFilters();
    Analytics.track("filters_reset", { trigger: "utility_bar" });
  });
  el.emptyResetBtn.addEventListener("click", () => {
    resetAllFilters();
    Analytics.track("filters_reset", { trigger: "empty_state" });
  });
  el.mobileBackBtn.addEventListener("click", closeMobileDetail);

  if (el.mobileDetailFooter) {
    el.mobileDetailFooter.addEventListener("click", (e) => {
      if (e.target.closest("#mobileOpenCvTailorBtn")) {
        openCvDrawer();
        return;
      }
      if (e.target.closest("#mobilePortalLinkBtn")) {
        const active = getActiveEntry();
        if (active) {
          Analytics.track("company_portal_click", {
            company_name: active.comp.name,
            partner_tier: active.comp.partner_tier,
            position_title: active.pos.title,
            url: active.comp.source_url,
          });
        }
      }
    });
  }

  // Select job card in list
  el.jobList.addEventListener("click", (e) => {
    const card = e.target.closest(".job-card");
    if (!card) return;
    const posId = Number(card.dataset.posId);
    state.selectedId = posId;
    renderJobList(lastResults);
    renderDetail(lastResults);
    openMobileDetail();
    const selected = lastResults.find((r) => r.pos.id === posId);
    if (selected) {
      Analytics.track("job_select", {
        position_id: selected.pos.id,
        position_title: selected.pos.title,
        company_name: selected.comp.name,
        partner_tier: selected.comp.partner_tier,
        exp_match: selected.expMatch,
        source: "list",
      });
    }
  });

  // Jump to another role, track portal clicks, OR open CV Tailor drawer from detail pane
  el.jobDetailContent.addEventListener("click", (e) => {
    if (e.target.closest("#openCvTailorBtn")) {
      openCvDrawer();
      return;
    }
    const portalLink = e.target.closest("a.btn-secondary");
    if (portalLink) {
      const active = getActiveEntry();
      if (active) {
        Analytics.track("company_portal_click", {
          company_name: active.comp.name,
          partner_tier: active.comp.partner_tier,
          position_title: active.pos.title,
          url: active.comp.source_url,
        });
      }
      return;
    }
    const item = e.target.closest("[data-jump-pos]");
    if (!item) return;
    const targetId = Number(item.dataset.jumpPos);
    // If the role isn't in current filtered list, show it cleanly by clearing filters or switching directly
    const inFiltered = lastResults.some((r) => r.pos.id === targetId);
    if (!inFiltered) {
      state.field = "all";
      state.exp = "all";
      state.query = "";
      state.exactExpOnly = false;
      state.internshipsOnly = false;
      state.shortlistedOnly = false;
      el.fieldSelect.value = "all";
      el.expSelect.value = "all";
      el.searchInput.value = "";
      [el.chipExactExp, el.chipInternships, el.chipShortlisted].forEach((c) => {
        c.classList.remove("active");
        c.setAttribute("aria-pressed", "false");
      });
    }
    state.selectedId = targetId;
    render();
    const selected = lastResults.find((r) => r.pos.id === targetId);
    if (selected) {
      Analytics.track("job_select", {
        position_id: selected.pos.id,
        position_title: selected.pos.title,
        company_name: selected.comp.name,
        partner_tier: selected.comp.partner_tier,
        source: "other_roles",
      });
    }
    const activeCard = el.jobList.querySelector(`.job-card[data-pos-id="${targetId}"]`);
    if (activeCard) {
      activeCard.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });

  // Keyboard navigation (ArrowUp / ArrowDown / Escape)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (el.aboutDrawer && !el.aboutDrawer.classList.contains("hidden")) {
        closeAboutDrawer();
        return;
      }
      if (el.cvDrawer && !el.cvDrawer.classList.contains("hidden")) {
        closeCvDrawer();
        return;
      }
      if (el.detailPane.classList.contains("mobile-open")) {
        closeMobileDetail();
        return;
      }
    }
    if (
      document.activeElement &&
      ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)
    ) {
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && lastResults.length > 0) {
      e.preventDefault();
      const idx = lastResults.findIndex((r) => r.pos.id === state.selectedId);
      const nextIdx =
        e.key === "ArrowDown"
          ? Math.min(lastResults.length - 1, idx + 1)
          : Math.max(0, idx - 1);
      if (nextIdx !== idx) {
        state.selectedId = lastResults[nextIdx].pos.id;
        renderJobList(lastResults);
        renderDetail(lastResults);
        const card = el.jobList.querySelector(`.job-card[data-pos-id="${state.selectedId}"]`);
        if (card) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  });

  // =========================================================================
  // Make My CV Fit This Position — OCR + Google Gemini Advisor
  // =========================================================================

  function getActiveEntry() {
    return lastResults.find((r) => r.pos.id === state.selectedId) || null;
  }

  function showCvError(msg) {
    if (!msg) {
      el.cvErrorBox.classList.add("hidden");
      el.cvErrorBox.textContent = "";
      return;
    }
    el.cvErrorBox.textContent = msg;
    el.cvErrorBox.classList.remove("hidden");
  }

  function renderCvDrawerTarget() {
    const active = getActiveEntry();
    if (!active) return;
    const { pos, comp } = active;
    el.cvTargetCard.innerHTML = `
      ${renderCompanyLogo(comp)}
      <div class="cv-target-info">
        <div class="cv-target-company">${bidiSpan(comp.name)}</div>
        <div class="cv-target-title" dir="${detectDir(pos.title)}">${escapeHtml(pos.title)}</div>
        <div class="cv-target-exp">${bidiSpan(formatExpLabel(pos))}</div>
      </div>
    `;
  }

  function renderCvReport(advice) {
    if (!advice) {
      el.cvReportContainer.classList.add("hidden");
      el.cvReportContainer.innerHTML = "";
      return;
    }

    const score = Math.max(0, Math.min(100, Number(advice.fit_score) || 0));
    const scoreClass = score >= 75 ? "score-high" : score >= 50 ? "score-mid" : "score-low";
    const statusLabels = t("secStatuses");

    const overallList = Array.isArray(advice.overall_suggestions)
      ? advice.overall_suggestions
      : [];
    const sections = Array.isArray(advice.sections) ? advice.sections : [];
    const keywords = Array.isArray(advice.ats_keywords_to_add)
      ? advice.ats_keywords_to_add
      : [];

    const sectionsHtml = sections
      .map((sec, idx) => {
        const st = sec.status || "needs_update";
        const stLabel = statusLabels[st] || st;
        const mustAdd = Array.isArray(sec.must_add) ? sec.must_add : [];
        const rewrite = (sec.example_rewrite || "").trim();
        return `
          <div class="report-block">
            <div class="report-block-head">
              <h4 class="report-block-title">${escapeHtml(sec.section_title || sec.section_key || "")}</h4>
              <span class="sec-status sec-status-${escapeHtml(st)}">${escapeHtml(stLabel)}</span>
            </div>
            ${
              sec.what_is_missing
                ? `<p class="report-gap" dir="auto">${escapeHtml(sec.what_is_missing)}</p>`
                : ""
            }
            ${
              mustAdd.length > 0
                ? `
                <div class="report-sublabel">${escapeHtml(t("reportMustAdd"))}</div>
                <ul class="report-list">
                  ${mustAdd.map((item) => `<li dir="auto">${escapeHtml(item)}</li>`).join("")}
                </ul>
              `
                : ""
            }
            ${
              rewrite
                ? `
                <div class="rewrite-box">
                  <div class="rewrite-head">
                    <span class="rewrite-label">${escapeHtml(t("reportExampleLabel"))}</span>
                    <button type="button" class="copy-btn" data-copy-idx="${idx}">${escapeHtml(t("reportCopy"))}</button>
                  </div>
                  <p class="rewrite-text" data-rewrite-idx="${idx}" dir="${detectDir(rewrite)}">${escapeHtml(rewrite)}</p>
                </div>
              `
                : ""
            }
          </div>
        `;
      })
      .join("");

    el.cvReportContainer.innerHTML = `
      <div class="report-score-card">
        <div class="score-circle ${scoreClass}">
          <span class="score-num">${score}</span>
          <span class="score-pct">/100</span>
        </div>
        <div>
          <h3 class="score-verdict" dir="auto">${escapeHtml(advice.fit_verdict || "")}</h3>
          <p class="score-summary" dir="auto">${escapeHtml(advice.overall_summary || "")}</p>
        </div>
      </div>

      ${
        overallList.length > 0
          ? `
          <div class="report-block">
            <div class="report-block-head">
              <h4 class="report-block-title">${escapeHtml(t("reportOverallTitle"))}</h4>
            </div>
            <ul class="report-list">
              ${overallList.map((s) => `<li dir="auto">${escapeHtml(s)}</li>`).join("")}
            </ul>
          </div>
        `
          : ""
      }

      ${
        sectionsHtml
          ? `
          <div class="report-sublabel" style="font-size:0.9rem;margin-top:2px;">${escapeHtml(t("reportSectionsHeading"))}</div>
          ${sectionsHtml}
        `
          : ""
      }

      ${
        keywords.length > 0
          ? `
          <div class="report-block">
            <div class="report-block-head">
              <h4 class="report-block-title">${escapeHtml(t("reportKeywordsTitle"))}</h4>
            </div>
            <div class="keyword-pills">
              ${keywords.map((kw) => `<span class="keyword-pill" dir="${detectDir(kw)}">${escapeHtml(kw)}</span>`).join("")}
            </div>
          </div>
        `
          : ""
      }

      ${
        advice.fair_pitch_tip
          ? `
          <div class="pitch-card" dir="auto">
            <strong>${escapeHtml(t("reportPitchTitle"))}:</strong>
            ${escapeHtml(advice.fair_pitch_tip)}
          </div>
        `
          : ""
      }
    `;
    el.cvReportContainer.classList.remove("hidden");
  }

  function renderSavedReportIfAny() {
    const active = getActiveEntry();
    if (!active) return;
    const key = `${active.pos.id}_${state.lang}`;
    renderCvReport(state.cvReportsByPosId[key] || null);
  }

  function openCvDrawer() {
    const active = getActiveEntry();
    if (!active) return;

    // Restore saved key if user opted in
    const savedKey = localStorage.getItem("jobfair_gemini_api_key") || "";
    if (savedKey && !el.geminiApiKeyInput.value) {
      el.geminiApiKeyInput.value = savedKey;
    }
    if (state.cvText && !el.cvTextArea.value) {
      el.cvTextArea.value = state.cvText;
    }

    showCvError("");
    el.cvLoadingBox.classList.add("hidden");
    renderCvDrawerTarget();
    renderSavedReportIfAny();

    el.cvDrawerBackdrop.classList.remove("hidden");
    el.cvDrawer.classList.remove("hidden");
    syncBodyScrollLock();
    Analytics.track("cv_tailor_open", {
      position_title: active.pos.title,
      company_name: active.comp.name,
      lang: state.lang,
    });
  }

  function closeCvDrawer() {
    el.cvDrawerBackdrop.classList.add("hidden");
    el.cvDrawer.classList.add("hidden");
    syncBodyScrollLock();
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read file."));
      reader.readAsDataURL(file);
    });
  }

  const GEMINI_RESPONSE_SCHEMA = {
    type: "OBJECT",
    properties: {
      fit_score: { type: "INTEGER" },
      fit_verdict: { type: "STRING" },
      overall_summary: { type: "STRING" },
      overall_suggestions: { type: "ARRAY", items: { type: "STRING" } },
      sections: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            section_key: { type: "STRING" },
            section_title: { type: "STRING" },
            status: { type: "STRING" },
            what_is_missing: { type: "STRING" },
            must_add: { type: "ARRAY", items: { type: "STRING" } },
            example_rewrite: { type: "STRING" },
          },
          required: [
            "section_key",
            "section_title",
            "status",
            "what_is_missing",
            "must_add",
            "example_rewrite",
          ],
        },
      },
      ats_keywords_to_add: { type: "ARRAY", items: { type: "STRING" } },
      fair_pitch_tip: { type: "STRING" },
    },
    required: [
      "fit_score",
      "fit_verdict",
      "overall_summary",
      "overall_suggestions",
      "sections",
      "ats_keywords_to_add",
      "fair_pitch_tip",
    ],
  };

  async function callGeminiDirectly(apiKey, model, lang, cvText, inlineFile, pos, comp) {
    const isAr = lang === "ar";
    const langInstruction = isAr
      ? "Write ALL advice, headings, explanations, and verdict in clear, natural, professional Arabic (keeping standard English engineering terms, software names, job titles, and ready-to-paste English CV bullets where appropriate)."
      : "Write ALL advice, headings, explanations, verdict, and example rewrites in crisp, professional English.";

    const promptText = `You are a senior engineering recruitment advisor and ATS CV specialist helping an engineer tailor their CV for an opening at the 5th Alexandria Engineers Syndicate Job Fair.

TARGET COMPANY:
- Name: ${comp.name}
- Partner Tier: ${comp.partner_tier}
- About: ${comp.description || "N/A"}

TARGET POSITION:
- Title: ${pos.title}
- Experience Required: ${pos.experience || "Not explicitly specified"}
- Department: ${pos.department || "N/A"}
- Fields: ${(pos.fields || []).join(", ")}
- Internship: ${pos.is_internship ? "Yes" : "No"}
- Shortlisted: ${pos.is_shortlisted ? "Yes" : "No"}

${cvText ? `CANDIDATE CV TEXT:\n"""\n${cvText.slice(0, 18000)}\n"""` : "The candidate's CV file is attached inline. Extract and analyze all of its content carefully."}

Return structured JSON with:
1. fit_score (0-100), fit_verdict, overall_summary, overall_suggestions (4-6 items).
2. sections — ALL 5 sections in order: summary, experience, skills, education, ats — each with section_key, section_title, status (strong|needs_update|missing), what_is_missing, must_add (3-5 concrete bullets), and example_rewrite (tailored ready-to-use text).
3. ats_keywords_to_add (8-12 exact engineering tools/standards/keywords).
4. fair_pitch_tip (2-3 sentences for pitching at the company's job fair booth).

${langInstruction}`;

    const parts = [{ text: promptText }];
    if (inlineFile && inlineFile.base64 && inlineFile.mimeType) {
      parts.push({
        inlineData: {
          mimeType: inlineFile.mimeType,
          data: inlineFile.base64,
        },
      });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json",
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      }),
    });

    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data?.error?.message || `Google API error (${resp.status})`);
    }
    const textOut = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .trim();
    if (!textOut) throw new Error("Empty response from Google Gemini API.");
    const cleaned = textOut.startsWith("```")
      ? textOut.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")
      : textOut;
    return JSON.parse(cleaned);
  }

  async function handleCvFileUpload(file) {
    if (!file) return;
    showCvError("");
    el.ocrStatusBar.textContent = t("cvExtracting");
    el.ocrStatusBar.classList.remove("hidden");
    el.ocrStatusBar.classList.add("loading");
    el.runCvTailorBtn.disabled = true;

    try {
      const dataUrl = await fileToBase64(file);
      const rawBase64 = dataUrl.includes(",") ? dataUrl.split(",", 1)[1] || dataUrl.split(",")[1] : dataUrl;

      // Try local Python RapidOCR backend first (when running via serve.py)
      let extractedLocally = false;
      try {
        const resp = await fetch("/api/extract-cv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            file_base64: dataUrl,
          }),
        });
        const contentType = resp.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const json = await resp.json();
          if (!resp.ok || !json.ok) {
            throw new Error(json.error || "OCR extraction failed.");
          }
          state.cvText = json.text || "";
          state.cvFileMeta = json;
          state.cvInlineFile = null;
          el.cvTextArea.value = state.cvText;
          el.ocrStatusBar.classList.remove("loading");
          el.ocrStatusBar.textContent = t("cvExtractedOk")(json);
          extractedLocally = true;
          Analytics.track("cv_upload", {
            file_ext: (file.name.split(".").pop() || "").toLowerCase(),
            method: json.method || "local_ocr",
            char_count: json.char_count || 0,
          });
        }
      } catch (localErr) {
        if (localErr && localErr.message && !String(localErr.message).includes("Failed to fetch")) {
          throw localErr;
        }
      }

      // Static hosting fallback (e.g. GitHub Pages): read .txt directly or attach PDF/image inline for Gemini
      if (!extractedLocally) {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        if (ext === "txt" || ext === "md") {
          const txt = await file.text();
          state.cvText = txt.trim();
          state.cvInlineFile = null;
          state.cvFileMeta = {
            filename: file.name,
            ocr_engine: "Browser Text",
            char_count: state.cvText.length,
          };
          el.cvTextArea.value = state.cvText;
          el.ocrStatusBar.classList.remove("loading");
          el.ocrStatusBar.textContent = t("cvExtractedOk")(state.cvFileMeta);
        } else if (["pdf", "png", "jpg", "jpeg", "webp"].includes(ext)) {
          const mimeMap = {
            pdf: "application/pdf",
            png: "image/png",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            webp: "image/webp",
          };
          state.cvInlineFile = {
            filename: file.name,
            mimeType: file.type || mimeMap[ext],
            base64: dataUrl.split(",")[1] || rawBase64,
          };
          state.cvFileMeta = { filename: file.name, isStaticFallback: true };
          el.ocrStatusBar.classList.remove("loading");
          el.ocrStatusBar.textContent = t("cvAttachedStaticOk")(file.name);
          Analytics.track("cv_upload", {
            file_ext: ext,
            method: "inline_gemini",
          });
        } else {
          throw new Error(t("cvErrBackendOffline"));
        }
      }
    } catch (err) {
      el.ocrStatusBar.classList.add("hidden");
      showCvError(err.message || String(err));
    } finally {
      el.runCvTailorBtn.disabled = false;
      el.cvFileInput.value = "";
    }
  }

  async function handleRunCvTailor() {
    const active = getActiveEntry();
    if (!active) return;
    showCvError("");

    const apiKey = el.geminiApiKeyInput.value.trim();
    const cvText = (el.cvTextArea.value || state.cvText || "").trim();
    const model = el.geminiModelSelect.value || "gemini-2.5-flash";

    if (!apiKey) {
      showCvError(t("cvErrNoKey"));
      el.geminiApiKeyInput.focus();
      return;
    }
    if (cvText.length < 30 && !state.cvInlineFile) {
      showCvError(t("cvErrNoCv"));
      el.cvTextDetails.open = true;
      el.cvTextArea.focus();
      return;
    }

    state.cvText = cvText;
    if (el.rememberApiKeyCheck.checked) {
      localStorage.setItem("jobfair_gemini_api_key", apiKey);
    } else {
      localStorage.removeItem("jobfair_gemini_api_key");
    }

    el.runCvTailorBtn.disabled = true;
    el.cvLoadingBox.classList.remove("hidden");
    el.cvReportContainer.classList.add("hidden");

    try {
      let advice = null;

      // Prefer local Python backend if available and we have extracted text; otherwise call Gemini directly
      if (cvText.length >= 30 && !state.cvInlineFile) {
        try {
          const resp = await fetch("/api/tailor-cv", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              api_key: apiKey,
              model,
              lang: state.lang,
              cv_text: cvText,
              position: active.pos,
              company: active.comp,
            }),
          });
          const contentType = resp.headers.get("content-type") || "";
          if (contentType.includes("application/json")) {
            const json = await resp.json();
            if (!resp.ok || !json.ok) {
              throw new Error(json.error || "Failed to generate CV suggestions.");
            }
            advice = json.advice;
          }
        } catch (localErr) {
          if (
            localErr &&
            localErr.message &&
            !String(localErr.message).includes("Failed to fetch")
          ) {
            throw localErr;
          }
        }
      }

      if (!advice) {
        Analytics.track("cv_tailor_run", {
          model,
          position_title: active.pos.title,
          company_name: active.comp.name,
          lang: state.lang,
          mode: "direct_gemini",
        });
        advice = await callGeminiDirectly(
          apiKey,
          model,
          state.lang,
          cvText,
          state.cvInlineFile,
          active.pos,
          active.comp
        );
      } else {
        Analytics.track("cv_tailor_run", {
          model,
          position_title: active.pos.title,
          company_name: active.comp.name,
          lang: state.lang,
          mode: "local_backend",
        });
      }

      const cacheKey = `${active.pos.id}_${state.lang}`;
      state.cvReportsByPosId[cacheKey] = advice;
      renderCvReport(advice);
      el.cvReportContainer.scrollIntoView({ behavior: "smooth", block: "nearest" });
      Analytics.track("cv_tailor_success", {
        model,
        position_title: active.pos.title,
        company_name: active.comp.name,
        fit_score: Number(advice?.fit_score) || 0,
        lang: state.lang,
      });
    } catch (err) {
      showCvError(err.message || String(err));
      Analytics.track("cv_tailor_error", {
        lang: state.lang,
      });
    } finally {
      el.runCvTailorBtn.disabled = false;
      el.cvLoadingBox.classList.add("hidden");
    }
  }

  // Bind CV Tailor Drawer Events
  el.closeCvDrawerBtn.addEventListener("click", closeCvDrawer);
  el.cvDrawerBackdrop.addEventListener("click", closeCvDrawer);

  el.toggleApiKeyBtn.addEventListener("click", () => {
    const isPwd = el.geminiApiKeyInput.type === "password";
    el.geminiApiKeyInput.type = isPwd ? "text" : "password";
  });

  el.rememberApiKeyCheck.addEventListener("change", () => {
    if (!el.rememberApiKeyCheck.checked) {
      localStorage.removeItem("jobfair_gemini_api_key");
    } else if (el.geminiApiKeyInput.value.trim()) {
      localStorage.setItem("jobfair_gemini_api_key", el.geminiApiKeyInput.value.trim());
    }
  });

  el.cvFileInput.addEventListener("change", () => {
    if (el.cvFileInput.files && el.cvFileInput.files[0]) {
      handleCvFileUpload(el.cvFileInput.files[0]);
    }
  });

  ["dragenter", "dragover"].forEach((evt) => {
    el.cvDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.cvDropzone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    el.cvDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.cvDropzone.classList.remove("drag-over");
    });
  });

  el.cvDropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleCvFileUpload(file);
  });

  el.cvTextArea.addEventListener("input", () => {
    state.cvText = el.cvTextArea.value;
  });

  el.runCvTailorBtn.addEventListener("click", handleRunCvTailor);

  el.cvReportContainer.addEventListener("click", (e) => {
    const btn = e.target.closest(".copy-btn");
    if (!btn) return;
    const idx = btn.dataset.copyIdx;
    const txtEl = el.cvReportContainer.querySelector(`[data-rewrite-idx="${idx}"]`);
    if (!txtEl) return;
    navigator.clipboard?.writeText(txtEl.textContent || "").then(() => {
      btn.textContent = t("reportCopied");
      const active = getActiveEntry();
      Analytics.track("cv_rewrite_copy", {
        section_idx: Number(idx),
        position_title: active?.pos?.title || "",
        company_name: active?.comp?.name || "",
      });
      setTimeout(() => {
        btn.textContent = t("reportCopy");
      }, 1500);
    });
  });

  // =========================================================================
  // Creator Fingerprint & About Me Drawer (Yassen Ramadan Hassan)
  // =========================================================================

  const CREATOR_PROFILE = {
    email: "yassenr.hassan@gmail.com",
    phone: "+201279242005",
    whatsapp: "https://wa.me/201279242005",
    linkedin: "https://www.linkedin.com/in/yassen-ramadan-hassan/",
    github: "https://github.com/yassenRamadan1",
    portfolio: "https://yassen-ramadan1-github-io.vercel.app",
    aayChart: "https://github.com/TheChance101/AAY-chart",
    ar: {
      name: "ياسين رمضان حسن",
      headline: "مهندس برمجيات — Android & Flutter وأنظمة IT",
      location: "الإسكندرية / القاهرة، مصر — متاح للانتقال",
      stats: [
        { val: "الأول على الدفعة", lbl: "دبلومة ITI (9 شهور)" },
        { val: "+680 نجمة", lbl: "مكتبة AAY-Chart مفتوحة المصدر" },
        { val: "GPA 3.78", lbl: "هندسة حاسبات (BHI)" },
      ],
      summaryTitle: "نبذة عني",
      summary:
        "مهندس برمجيات ومطوّر تطبيقات Android (Kotlin / Jetpack Compose) وFlutter، والأول على دفعة دبلومة الـ 9 شهور لتطوير تطبيقات الموبايل بمعهد ITI بالإسكندرية (بتكريم وزير الاتصالات). أمتلك خبرة عملية مزدوجة في شحن تطبيقات إنتاجية في مجالات التكنولوجيا المالية (FinTech) والرعاية الصحية والتجارة الإلكترونية مع Clean Architecture وMulti-Module وOn-Device AI، بالإضافة إلى خبرة ميدانية قوية في أنظمة تكنولوجيا المعلومات والشبكات (LAN/Wi-Fi، Routers/Switches، DNS/DHCP، دعم Windows والعتاد، وقيادة فرق رقمنة الأنظمة).",
      linksTitle: "التواصل والروابط",
      copyEmail: "نسخ الإيميل",
      copiedEmail: "تم النسخ ✓",
      expTitle: "الخبرات العملية (البرمجيات + أنظمة IT)",
      experience: [
        {
          role: "مهندس برمجيات ومسؤول عمليات IT",
          org: "الهيئة الهندسية للقوات المسلحة المصرية",
          period: "سبتمبر 2026 – الحالي",
          desc: "قيادة فريق لرقمنة العمليات وتطوير نظام العيادة الطبية ونظام البوابات والتحكم في الدخول بـ Java / JavaFX، إلى جانب إدارة واستكشاف أعطال شبكات LAN/Wi-Fi وIP وDNS وDHCP وإعداد الراوترات والسويتشات وأنظمة Windows والنسخ الاحتياطي والعتاد.",
        },
        {
          role: "Mid-Level Android Developer",
          org: "StartPoint (عن بُعد · الرعاية الصحية)",
          period: "مايو 2026 – الحالي",
          desc: "تطوير ميزة الاجتماعات المباشرة باستخدام Agora وخدمات الخلفية، وبناء ميزات الذكاء الاصطناعي على الجهاز (On-Device AI)، والترحيل إلى Clean Architecture متعددة الوحدات، وتحويل الواجهات القديمة إلى Jetpack Compose مع Server-Driven Design System.",
        },
        {
          role: "Junior Android & Flutter Developer ودعم IT ميداني",
          org: "Ebda3 Tech (التجارة الإلكترونية)",
          period: "نوفمبر 2025 – مارس 2026",
          desc: "تحسين قوائم المنتجات والـ Pagination، وبناء ميزات Android وFlutter وخدمات Backend بـ Ktor Server عبر إصدارين إنتاجيين، مع تقديم دعم فني ميداني لأنظمة Windows وحسابات المستخدمين والطابعات والنسخ الاحتياطي.",
        },
        {
          role: "Android Technical Mentor",
          org: "The Chance (عن بُعد — العراق)",
          period: "مارس 2025 – يونيو 2025",
          desc: "توجيه ومراجعة أكواد مطوري Android في المعمارية البرمجية، وبناء وربط الـ APIs، وتصحيح الأخطاء، والاختبارات، وجودة الكود ضمن مشاريع جماعية عملية.",
        },
        {
          role: "معيد (Teaching Assistant)",
          org: "المعهد العالي للهندسة والتكنولوجيا بالبحيرة (BHI)",
          period: "فبراير 2024 – أغسطس 2025",
          desc: "تنظيم وتدريس معامل البرمجة ومتابعة وتقييم الطلاب في لغات Python وJava وC++.",
        },
        {
          role: "Software Engineer Intern (Android)",
          org: "Bakar — Fintech (عن بُعد — كوريا الجنوبية)",
          period: "يونيو 2024 – ديسمبر 2024",
          desc: "تنفيذ Kotlin Coroutines وFlow لضمان استقرار حالة التطبيقات المالية والتعاون مع فرق الـ Backend والـ QA.",
        },
      ],
      projectsTitle: "أبرز المشاريع والعمل مفتوح المصدر",
      projects: [
        {
          name: "AAY-Chart — مكتبة رسوم بيانية مفتوحة المصدر",
          url: "https://github.com/TheChance101/AAY-chart",
          stack: "Compose Multiplatform · Kotlin · Canvas",
          desc: "مُنشئ ومُطوّر مكتبة مفتوحة المصدر حاصلة على +680 نجمة و+50 Fork على GitHub مع تحسينات أداء Canvas وتصميم APIs قابلة لإعادة الاستخدام.",
        },
        {
          name: "StartPoint — تطبيق استشارات التغذية والصحة",
          stack: "Android · Jetpack Compose · Clean Architecture · Agora",
          desc: "تحديث شامل لتطبيق رعاية صحية بـ Clean Architecture وMulti-Module وServer-Driven UI وميزات On-Device AI.",
        },
        {
          name: "Troves — تطبيق تجارة إلكترونية متعدد المنصات",
          stack: "KMP · Compose Multiplatform · MVI · GraphQL · Gemini",
          desc: "تطبيق Android/iOS متكامل مع Shopify وApollo GraphQL وPaymob وFirebase وSupabase ومساعد تسوق ذكي بـ Gemini وCloudflare Workers.",
        },
        {
          name: "Al-Mahir — أفضل مشروع تخرج في ITI",
          stack: "Jetpack Compose · Agora · Clean Architecture · AI",
          desc: "تطبيق تسميع قرآني مدعوم بالذكاء الاصطناعي فاز بجائزة أفضل مشروع في معهد تكنولوجيا المعلومات (ITI).",
        },
        {
          name: "نظام العيادة الطبية والتحكم في البوابات",
          stack: "Java · JavaFX · IT Operations",
          desc: "أنظمة سطح مكتب لرقمنة تشغيل العيادات والتحكم في الدخول وتنظيم سير العمل.",
        },
        {
          name: "SK Furniture & FromScratch CRM",
          stack: "Flutter · Dart · BLoC · iOS & Android",
          desc: "تطبيق تجارة إلكترونية وتصميم داخلي (SerineKamal) ونظام CRM متكامل لإدارة العملاء والمهام والمبيعات.",
        },
        {
          name: "Grades from Geeks & HistoryVerse",
          stack: "Kotlin · Jetpack Compose · AR · A* Pathfinding",
          desc: "تطبيق تعلم تعاوني مدعوم بالذكاء الاصطناعي، ومشروع تخرج HistoryVerse للمتاحف بالواقع المعزز والملاحة الداخلية.",
        },
      ],
      skillsTitle: "المهارات التقنية",
      skillGroups: [
        {
          title: "تطوير الموبايل والمعمارية",
          items: [
            "Kotlin",
            "Java",
            "Jetpack Compose",
            "Kotlin Multiplatform",
            "Flutter & Dart",
            "Clean Architecture",
            "MVVM / MVI / BLoC",
            "Coroutines & Flow",
            "Multi-Module Gradle",
            "Paging 3 & WorkManager",
          ],
        },
        {
          title: "الواجهات البرمجية والذكاء الاصطناعي",
          items: [
            "REST & GraphQL (Apollo)",
            "Retrofit / OkHttp",
            "Ktor Client & Server",
            "Room / Firebase / Supabase",
            "Hilt & Koin",
            "Agora Real-Time",
            "On-Device AI",
            "Gemini & Claude",
            "Agentic Workflows & MCP",
            "Cloudflare Workers",
          ],
        },
        {
          title: "الشبكات وعمليات تكنولوجيا المعلومات (IT)",
          items: [
            "LAN / Wi-Fi Troubleshooting",
            "Routers & Switches",
            "IP / DNS / DHCP",
            "Windows Administration",
            "User Accounts & Backups",
            "Hardware & Printers",
            "Application Support",
            "JavaFX",
          ],
        },
        {
          title: "الأدوات والجودة",
          items: [
            "Python & C++",
            "Unit & UI Testing",
            "Profiling & Canvas Optimization",
            "Git & CI/CD",
            "Jira / Trello / FigJam",
          ],
        },
      ],
      eduTitle: "التعليم والقيادة المجتمعية",
      education: [
        {
          title: "دبلومة الـ 9 شهور — تطوير تطبيقات الموبايل (Native)",
          org: "معهد تكنولوجيا المعلومات (ITI) · وزارة الاتصالات — الإسكندرية",
          period: "أكتوبر 2025 – أغسطس 2026",
          desc: "الأول على دفعة Native Mobile بتكريم من وزير الاتصالات، وصاحب أفضل مشروع في المعهد (Al-Mahir).",
        },
        {
          title: "بكالوريوس الهندسة — هندسة الحاسبات",
          org: "المعهد العالي للهندسة والتكنولوجيا بالبحيرة (BHI)",
          period: "أكتوبر 2019 – يوليو 2024",
          desc: "التقدير التراكمي: GPA 3.78 — مشروع التخرج: HistoryVerse (تطبيق متاحف بالواقع المعزز وملاحة داخلية بخوارزمية A*).",
        },
        {
          title: "قائد نادي مطوري جوجل للطلبة (GDSC Lead)",
          org: "Google Developer Student Club",
          period: "أغسطس 2023 – أغسطس 2024",
          desc: "قيادة الفريق الأساسي وتنظيم ورش العمل والفعاليات التقنية للطلاب.",
        },
      ],
    },
    en: {
      name: "Yassen Ramadan Hassan",
      headline: "Software Engineer — Android, Flutter & IT Systems",
      location: "Alexandria / Cairo, Egypt — Open to Relocation",
      stats: [
        { val: "1st Ranked", lbl: "ITI 9-Month Diploma" },
        { val: "680+ Stars", lbl: "AAY-Chart Open Source" },
        { val: "GPA 3.78", lbl: "Computer Engineering" },
      ],
      summaryTitle: "About Me",
      summary:
        "Native Android Developer (Kotlin / Jetpack Compose), Flutter Engineer, and 1st-ranked graduate of ITI's 9-Month Native Mobile Diploma (awarded by the Minister of Communications). Experienced in shipping production apps across FinTech, healthcare, and e-commerce with Clean Architecture, multi-module Gradle, KMP, and on-device/agentic AI — combined with hands-on IT Specialist experience managing LAN/Wi-Fi networks, routers/switches, IP/DNS/DHCP, Windows workstations, and leading workflow digitization teams.",
      linksTitle: "Connect & Links",
      copyEmail: "Copy Email",
      copiedEmail: "Copied ✓",
      expTitle: "Professional Experience (Software + IT Operations)",
      experience: [
        {
          role: "Software Engineer & IT Operations Lead",
          org: "Egyptian Armed Forces Engineering Authority",
          period: "Sep 2026 – Present",
          desc: "Led a team digitizing operations and built the Medical Clinic System and Gate & Access Control System in Java/JavaFX. Troubleshot LAN/Wi-Fi, IP, DNS, and DHCP, configured routers and switches, and managed Windows workstations, accounts, backups, printers, and hardware.",
        },
        {
          role: "Mid-Level Android Developer",
          org: "StartPoint (Remote · Healthcare)",
          period: "May 2026 – Present",
          desc: "Built real-time health consultations with Agora and Android background services, delivered on-device AI self-care features, migrated to multi-module Clean Architecture, and modernized legacy UI to Jetpack Compose with a server-driven design system.",
        },
        {
          role: "Junior Android & Flutter Developer / On-Site IT Support",
          org: "Ebda3 Tech (E-commerce)",
          period: "Nov 2025 – Mar 2026",
          desc: "Improved product-feed & pagination performance, delivered Android/Flutter features and Ktor Server APIs across two production releases, and provided on-site IT support for Windows, user accounts, printers, backups, and workstations.",
        },
        {
          role: "Android Technical Mentor",
          org: "The Chance (Remote — Iraq)",
          period: "Mar 2025 – Jun 2025",
          desc: "Coached Android mentees in Clean Architecture, API integration, debugging, testing, code review, and team collaboration.",
        },
        {
          role: "Teaching Assistant",
          org: "Higher Institute of Engineering & Technology — Behira (BHI)",
          period: "Feb 2024 – Aug 2025",
          desc: "Organized programming labs, exercises, and student mentoring in Python, Java, and C++.",
        },
        {
          role: "Software Engineer Intern (Android)",
          org: "Bakar — Fintech (Remote — South Korea)",
          period: "Jun 2024 – Dec 2024",
          desc: "Implemented Kotlin Coroutines and Flow for consistent financial application state alongside backend and QA teams.",
        },
      ],
      projectsTitle: "Selected Projects & Open Source",
      projects: [
        {
          name: "AAY-Chart — Open-Source Charting Library",
          url: "https://github.com/TheChance101/AAY-chart",
          stack: "Compose Multiplatform · Kotlin · Canvas",
          desc: "Creator & maintainer of a reusable KMP/Compose charting library with 680+ GitHub stars, 50+ forks, and Canvas rendering optimizations.",
        },
        {
          name: "StartPoint — Nutrition & Health Consultation",
          stack: "Android · Jetpack Compose · Clean Architecture · Agora",
          desc: "Modernized healthcare Android app with modular Clean Architecture, server-driven UI, real-time meetings, and on-device AI.",
        },
        {
          name: "Troves — Cross-Platform E-commerce App",
          stack: "KMP · Compose Multiplatform · MVI · GraphQL · Gemini",
          desc: "Modular Android/iOS app integrating Shopify, Apollo GraphQL, Paymob, Firebase, Supabase, and Gemini shopping recommendations via Cloudflare Workers.",
        },
        {
          name: "Al-Mahir — Best Project at ITI",
          stack: "Jetpack Compose · Agora · Clean Architecture · AI",
          desc: "AI Quranic recitation mobile app awarded Best Project at the Information Technology Institute (ITI).",
        },
        {
          name: "Medical Clinic & Gate Access Control Systems",
          stack: "Java · JavaFX · IT Operations",
          desc: "Desktop systems digitizing clinic operations and facility gate access-control workflows.",
        },
        {
          name: "SK Furniture & FromScratch CRM",
          stack: "Flutter · Dart · BLoC · iOS & Android",
          desc: "Interior/exterior e-commerce app (SerineKamal) and full CRM app for client, lead, task, and analytics management.",
        },
        {
          name: "Grades from Geeks & HistoryVerse",
          stack: "Kotlin · Jetpack Compose · AR · A* Pathfinding",
          desc: "Peer-to-peer AI-assisted student learning app and AR museum graduation project with A* indoor navigation.",
        },
      ],
      skillsTitle: "Technical Skills",
      skillGroups: [
        {
          title: "Mobile & Architecture",
          items: [
            "Kotlin",
            "Java",
            "Jetpack Compose",
            "Kotlin Multiplatform",
            "Flutter & Dart",
            "Clean Architecture",
            "MVVM / MVI / BLoC",
            "Coroutines & Flow",
            "Multi-Module Gradle",
            "Paging 3 & WorkManager",
          ],
        },
        {
          title: "APIs, Backend & AI",
          items: [
            "REST & GraphQL (Apollo)",
            "Retrofit / OkHttp",
            "Ktor Client & Server",
            "Room / Firebase / Supabase",
            "Hilt & Koin",
            "Agora Real-Time",
            "On-Device AI",
            "Gemini & Claude",
            "Agentic Workflows & MCP",
            "Cloudflare Workers",
          ],
        },
        {
          title: "IT Operations & Networking",
          items: [
            "LAN / Wi-Fi Troubleshooting",
            "Routers & Switches",
            "IP / DNS / DHCP",
            "Windows Administration",
            "User Accounts & Backups",
            "Hardware & Printers",
            "Application Support",
            "JavaFX",
          ],
        },
        {
          title: "Quality & Tooling",
          items: [
            "Python & C++",
            "Unit & UI Testing",
            "Profiling & Canvas Optimization",
            "Git & CI/CD",
            "Jira / Trello / FigJam",
          ],
        },
      ],
      eduTitle: "Education & Community Leadership",
      education: [
        {
          title: "9-Month Professional Diploma — Native Mobile Applications",
          org: "Information Technology Institute (ITI), MCIT — Alexandria",
          period: "Oct 2025 – Aug 2026",
          desc: "Graduated 1st in Native Mobile cohort (awarded by the Minister of Communications); Best Project at ITI (Al-Mahir).",
        },
        {
          title: "B.Eng. in Computer Engineering",
          org: "Higher Institute of Engineering & Technology — Behira (BHI)",
          period: "Oct 2019 – Jul 2024",
          desc: "GPA: 3.78. Graduation project: HistoryVerse (AR museum app with indoor A* pathfinding).",
        },
        {
          title: "Google Developer Student Club (GDSC) — Lead",
          org: "GDSC",
          period: "Aug 2023 – Aug 2024",
          desc: "Led the student core team and organized workshops, technical sessions, and developer community events.",
        },
      ],
    },
  };

  function renderAboutDrawer() {
    const p = CREATOR_PROFILE[state.lang];
    el.aboutDrawerBody.innerHTML = `
      <div class="about-hero">
        <img src="logos/creator_yassen.jpg" alt="${escapeHtml(p.name)}" class="about-portrait" />
        <div class="about-hero-info">
          <h3 class="about-name">${escapeHtml(p.name)}</h3>
          <div class="about-headline">${escapeHtml(p.headline)}</div>
          <div class="about-location">${escapeHtml(p.location)}</div>
        </div>
      </div>

      <div class="about-stats-row">
        ${p.stats
          .map(
            (s) => `
          <div class="about-stat-box">
            <div class="about-stat-val">${escapeHtml(s.val)}</div>
            <div class="about-stat-lbl">${escapeHtml(s.lbl)}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.linksTitle)}</h4>
        </div>
        <div class="about-links-grid">
          <a href="${CREATOR_PROFILE.linkedin}" target="_blank" rel="noopener noreferrer" class="about-social-link primary-link" data-creator-link="linkedin" data-placement="about_drawer">LinkedIn ↗</a>
          <a href="${CREATOR_PROFILE.github}" target="_blank" rel="noopener noreferrer" class="about-social-link" data-creator-link="github" data-placement="about_drawer">GitHub ↗</a>
          <a href="${CREATOR_PROFILE.portfolio}" target="_blank" rel="noopener noreferrer" class="about-social-link" data-creator-link="portfolio" data-placement="about_drawer">${escapeHtml(t("linkPortfolio"))} ↗</a>
          <a href="${CREATOR_PROFILE.aayChart}" target="_blank" rel="noopener noreferrer" class="about-social-link" data-creator-link="aay_chart" data-placement="about_drawer">AAY-Chart ★ ↗</a>
          <a href="mailto:${CREATOR_PROFILE.email}" class="about-social-link" dir="ltr" data-creator-link="email" data-placement="about_drawer">${CREATOR_PROFILE.email}</a>
          <button type="button" id="copyCreatorEmailBtn" class="about-social-link">${escapeHtml(p.copyEmail)}</button>
          <a href="${CREATOR_PROFILE.whatsapp}" target="_blank" rel="noopener noreferrer" class="about-social-link" dir="ltr" data-creator-link="whatsapp" data-placement="about_drawer">WhatsApp: ${CREATOR_PROFILE.phone}</a>
        </div>
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.summaryTitle)}</h4>
        </div>
        <p class="score-summary" style="font-size:0.86rem;line-height:1.72;">${escapeHtml(p.summary)}</p>
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.expTitle)}</h4>
        </div>
        <div class="exp-timeline">
          ${p.experience
            .map(
              (item) => `
            <div class="exp-item">
              <div class="exp-item-top">
                <span class="exp-role">${bidiSpan(item.role)}</span>
                <span class="exp-period">${escapeHtml(item.period)}</span>
              </div>
              <div class="exp-org">${bidiSpan(item.org)}</div>
              <p class="exp-desc">${escapeHtml(item.desc)}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.projectsTitle)}</h4>
        </div>
        <div class="proj-grid">
          ${p.projects
            .map(
              (pr) => `
            <div class="proj-card">
              <div class="proj-head">
                ${
                  pr.url
                    ? `<a href="${escapeHtml(pr.url)}" target="_blank" rel="noopener noreferrer" class="proj-name">${escapeHtml(pr.name)} ↗</a>`
                    : `<span class="proj-name">${escapeHtml(pr.name)}</span>`
                }
              </div>
              <div class="proj-stack" dir="ltr">${escapeHtml(pr.stack)}</div>
              <p class="proj-desc">${escapeHtml(pr.desc)}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.skillsTitle)}</h4>
        </div>
        ${p.skillGroups
          .map(
            (g) => `
          <div class="skill-group">
            <div class="skill-group-title">${escapeHtml(g.title)}</div>
            <div class="keyword-pills">
              ${g.items.map((sk) => `<span class="keyword-pill" dir="ltr">${escapeHtml(sk)}</span>`).join("")}
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="report-block">
        <div class="report-block-head">
          <h4 class="report-block-title">${escapeHtml(p.eduTitle)}</h4>
        </div>
        <div class="exp-timeline">
          ${p.education
            .map(
              (ed) => `
            <div class="exp-item">
              <div class="exp-item-top">
                <span class="exp-role">${escapeHtml(ed.title)}</span>
                <span class="exp-period">${escapeHtml(ed.period)}</span>
              </div>
              <div class="exp-org">${escapeHtml(ed.org)}</div>
              <p class="exp-desc">${escapeHtml(ed.desc)}</p>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
    el.aboutDrawerBody.scrollTop = 0;
  }

  function openAboutDrawer(trigger = "unknown") {
    renderAboutDrawer();
    el.aboutDrawerBackdrop.classList.remove("hidden");
    el.aboutDrawer.classList.remove("hidden");
    syncBodyScrollLock();
    Analytics.track("about_open", { trigger, lang: state.lang });
  }

  function closeAboutDrawer() {
    el.aboutDrawerBackdrop.classList.add("hidden");
    el.aboutDrawer.classList.add("hidden");
    syncBodyScrollLock();
  }

  if (el.openAboutNavBtn) {
    el.openAboutNavBtn.addEventListener("click", () => openAboutDrawer("navbar"));
  }
  if (el.openAboutFooterBtn) {
    el.openAboutFooterBtn.addEventListener("click", () => openAboutDrawer("footer_btn"));
  }
  if (el.openAboutFooterNameBtn) {
    el.openAboutFooterNameBtn.addEventListener("click", () => openAboutDrawer("footer_name"));
  }
  el.closeAboutDrawerBtn.addEventListener("click", closeAboutDrawer);
  el.aboutDrawerBackdrop.addEventListener("click", closeAboutDrawer);

  // Track creator link clicks in footer & about drawer
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-creator-link]");
    if (!link) return;
    Analytics.track("creator_link_click", {
      link_name: link.getAttribute("data-creator-link"),
      placement: link.getAttribute("data-placement") || "unknown",
    });
  });

  el.aboutDrawerBody.addEventListener("click", (e) => {
    const btn = e.target.closest("#copyCreatorEmailBtn");
    if (!btn) return;
    navigator.clipboard?.writeText(CREATOR_PROFILE.email).then(() => {
      const p = CREATOR_PROFILE[state.lang];
      btn.textContent = p.copiedEmail;
      Analytics.track("creator_link_click", {
        link_name: "copy_email",
        placement: "about_drawer",
      });
      setTimeout(() => {
        btn.textContent = p.copyEmail;
      }, 1600);
    });
  });

  // Initialize Arabic-first UI & record initial language preference
  Analytics.setUserProps({ app_language: state.lang });
  applyLanguage();
})();
