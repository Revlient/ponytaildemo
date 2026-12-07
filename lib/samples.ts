// Sample customers for live demos (free photos under the Unsplash License).
// The server proxies only these ids; closeup is the hair crop [x, y, w, h] as fractions of the photo.
export type Sample = {
  id: string;
  label: string;
  note: string;
  photo: string; // images.unsplash.com photo id
  credit: string;
  page: string;
  closeup: [number, number, number, number];
};

export const SAMPLES: Sample[] = [
  {
    id: "black-low",
    label: "Natural black",
    note: "Low ponytail, daylight",
    photo: "photo-1786218422997-156f71206df8",
    credit: "Cord Allman",
    page: "https://unsplash.com/photos/person-with-ponytail-in-floral-top-CZL0rR0igLg",
    closeup: [0.46, 0.33, 0.17, 0.38],
  },
  {
    id: "brown-high",
    label: "Dark brown",
    note: "High ponytail, scrunchie",
    photo: "photo-1792637456220-c0125eb2ec49",
    credit: "Cristian Castillo",
    page: "https://unsplash.com/photos/person-walking-on-sunlit-path-CaVoKBa10Ss",
    closeup: [0.52, 0.44, 0.26, 0.24],
  },
  {
    id: "blonde-curly",
    label: "Curly blonde",
    note: "Worn loose, not tied",
    photo: "photo-1759396200634-2282cfe0f1e4",
    credit: "Charlotte Malene",
    page: "https://unsplash.com/photos/woman-with-curly-hair-in-a-black-shirt-outdoors-Re6pyBDuCAo",
    closeup: [0.36, 0.2, 0.22, 0.32],
  },
  {
    id: "blonde-low",
    label: "Ash blonde",
    note: "Low ponytail, indoor light",
    photo: "photo-1777739890188-4e6c3c417d5e",
    credit: "Chen Mizrach",
    page: "https://unsplash.com/photos/woman-with-ponytail-in-striped-coat-facing-mosaic-wall-W9Dnsr-n41s",
    closeup: [0.47, 0.5, 0.14, 0.2],
  },
];

export const sampleById = (id: string) => SAMPLES.find((s) => s.id === id);
