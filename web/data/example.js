// An invented person. The phone number comes from the range Sweden reserves for fiction,
// and example.com is reserved for examples.
import { newSection } from "./sections.js";

const section = (kind, items, text = "") => ({
  ...newSection(kind),
  text,
  items: items.map((item, i) => ({
    id: `item-${kind}-${i + 1}`,
    title: "",
    subtitle: "",
    location: "",
    date: "",
    url: "",
    description: "",
    bullets: [],
    ...item,
  })),
});

export const EXAMPLE_NAME = "Elin Sandström";

export const exampleContent = () => ({
  contact: {
    fullName: EXAMPLE_NAME,
    headline: "Landscape architect",
    email: "elin@example.com",
    phone: "+46 70 174 06 35",
    location: "Malmö, Sweden",
    photoEnabled: false,
    photoDataUrl: "",
  },
  sections: [
    section("contact", []),
    section(
      "profile",
      [],
      "Landscape architect who designs schoolyards and small parks that cope with heavy rain. I take projects from the first sketch to the final site visit, together with the people who will use the place.",
    ),
    section("experience", [
      {
        title: "Landscape architect",
        subtitle: "Ängsmark Studio",
        location: "Malmö",
        date: "2021 – present",
        bullets: [
          "Lead designer for four schoolyards with open rainwater channels",
          "Run workshops where pupils build models of their own yard",
          "Prepare drawings, plant lists and cost estimates for tender",
        ],
      },
      {
        title: "Junior landscape architect",
        subtitle: "Björk & Åhl Landskap",
        location: "Göteborg",
        date: "2018 – 2021",
        bullets: ["Drew planting plans for two waterfront parks", "Checked deliveries and planting on site every week"],
      },
      {
        title: "Gardener, summers",
        subtitle: "Östra Kyrkogården",
        location: "Lund",
        date: "2015 – 2017",
        description: "Pruning, planting and care of perennials.",
      },
    ]),
    section("education", [
      {
        title: "MSc Landscape Architecture",
        subtitle: "Fågelsta School of Design",
        location: "Alnarp",
        date: "2013 – 2018",
        description: "Thesis about schoolyards that collect rainwater.",
      },
    ]),
    section("skills", [
      { title: "Drawing", subtitle: "CAD, maps, hand sketching" },
      { title: "Planting", subtitle: "Perennials, rain gardens" },
      { title: "Site work", subtitle: "Tender documents, inspections" },
      { title: "People", subtitle: "Workshops, presentations" },
    ]),
    section("languages", [
      { title: "Swedish", subtitle: "Native" },
      { title: "English", subtitle: "Fluent" },
      { title: "Danish", subtitle: "Conversational" },
    ]),
    section("projects", [
      {
        title: "Regnlek",
        subtitle: "Volunteer designer",
        date: "2023",
        description: "A small playground where children steer rainwater with wooden gates.",
      },
    ]),
    section("links", [{ title: "Portfolio", url: "https://example.com/elin" }]),
  ],
});

export const isExample = (content) =>
  content.contact.fullName === EXAMPLE_NAME && content.contact.email === "elin@example.com";
