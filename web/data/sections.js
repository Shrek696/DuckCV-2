// What each section type is called and which fields it has.

const f = (key, label, extra = {}) => ({ key, label, ...extra });
const DESCRIPTION = f("description", "Description", { type: "area" });
const BULLETS = f("bullets", "Bullet points, one per line", { type: "lines" });
const LINK = f("url", "Web address (optional)", { type: "url" });

export const SECTION_KINDS = {
  contact: { name: "Contact" },
  profile: { name: "Profile", text: "About you" },
  experience: {
    name: "Experience",
    item: "job",
    fields: [
      f("title", "Job title"),
      f("subtitle", "Employer"),
      f("date", "Dates", { half: true }),
      f("location", "Place", { half: true }),
      DESCRIPTION,
      BULLETS,
      LINK,
    ],
  },
  education: {
    name: "Education",
    item: "education",
    fields: [
      f("title", "Program or degree"),
      f("subtitle", "School"),
      f("date", "Dates", { half: true }),
      f("location", "Place", { half: true }),
      DESCRIPTION,
      BULLETS,
      LINK,
    ],
  },
  skills: {
    name: "Skills",
    item: "skill",
    fields: [f("title", "Skill or group"), f("subtitle", "Details (optional)")],
  },
  languages: {
    name: "Languages",
    item: "language",
    fields: [f("title", "Language", { half: true }), f("subtitle", "Level", { half: true })],
  },
  projects: {
    name: "Projects",
    item: "project",
    fields: [
      f("title", "Project"),
      f("subtitle", "Your role"),
      f("date", "Dates", { half: true }),
      f("location", "Place", { half: true }),
      DESCRIPTION,
      BULLETS,
      LINK,
    ],
  },
  links: { name: "Links", item: "link", fields: [f("title", "Name"), f("url", "Web address", { type: "url" })] },
  custom: {
    name: "Custom section",
    text: "Text",
    item: "entry",
    fields: [
      f("title", "Title"),
      f("subtitle", "Subtitle"),
      f("date", "Dates", { half: true }),
      f("location", "Place", { half: true }),
      DESCRIPTION,
      BULLETS,
      LINK,
    ],
  },
};

export const CONTACT_FIELDS = [
  f("fullName", "Full name", { autocomplete: "name" }),
  f("headline", "Title under your name"),
  f("email", "Email", { type: "email", autocomplete: "email" }),
  f("phone", "Phone", { type: "tel", autocomplete: "tel" }),
  f("location", "City and country"),
];

export const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

export const newItem = () => ({
  id: newId("item"),
  title: "",
  subtitle: "",
  location: "",
  date: "",
  url: "",
  description: "",
  bullets: [],
});

export const newSection = (kind) => ({
  id: newId("sec"),
  kind,
  title: kind === "custom" ? "New section" : SECTION_KINDS[kind].name,
  visible: true,
  text: "",
  items: [],
});

export const emptyContent = () => ({
  contact: { fullName: "", headline: "", email: "", phone: "", location: "", photoEnabled: false, photoDataUrl: "" },
  sections: ["contact", "profile", "experience", "education", "skills", "languages", "projects", "links"].map(
    newSection,
  ),
});
