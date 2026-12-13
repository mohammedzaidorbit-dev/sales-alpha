export type BodyCategory = "Sedan" | "SUV" | "Compact";
export type VehicleCondition = "New" | "Certified";

export interface AlphaCarModel {
  id: string;
  slug: string;
  name: string;
  brand: string;
  variant: string;
  bodyType: BodyCategory;
  condition: VehicleCondition;
  year: number;
  fuel: "Diesel" | "Petrol" | "Hybrid";
  transmission: "Automatic" | "Manual";
  kmDriven: number;
  ownersCount: number;
  colour: string;
  registrationCity: string;
  priceInr: number;
  emiMonthlyInr: number;
  powerBhp: string;
  torqueNm: string;
  engine: string;
  mileage: string;
  image: string;
  gallery: string[];
  summary: string;
  highlights: string[];
  inspectionChecks: string[];
}

export interface AlphaPartCatalogItem {
  id: string;
  partNumber: string;
  name: string;
  brand: string;
  category: "Engine Oil" | "Filters" | "Brakes" | "Batteries & Lighting" | "Suspension";
  compatibleModels: string[];
  priceInr: number;
  condition: "OEM Genuine" | "OEM-Equivalent";
  stockStatus: "In Stock" | "Low Stock" | "On Request";
  warranty: string;
  image: string;
  summary: string;
}

export interface AlphaServicePackage {
  id: string;
  code: string;
  title: string;
  duration: string;
  startingPriceInr: number;
  image: string;
  summary: string;
  includes: string[];
}

export const HERO_SLIDES = [
  {
    id: "flagship-saloon",
    eyebrow: "AlphaCars Studio · Hubli",
    headline: "Crafted for every road ahead.",
    subtext:
      "Curated new & certified automobiles, precision OEM spares, and workshop diagnostics on Gokul Road.",
    image: "/images/alphacars/hero-flagship.jpg",
    ctaLabel: "Explore Models",
    ctaHref: "/cars",
  },
  {
    id: "atelier-care",
    eyebrow: "AlphaCars Atelier · Service Bay",
    headline: "Precision care. Uncompromised poise.",
    subtext:
      "Computerised fault diagnostics, synthetic lubrication, and genuine parts fitment by factory-trained technicians.",
    image: "/images/alphacars/atelier-service.jpg",
    ctaLabel: "Book Service",
    ctaHref: "/services",
  },
] as const;

export const ALPHACARS_MODELS: AlphaCarModel[] = [
  {
    id: "ac-01",
    slug: "bmw-3-series-320d-sport",
    name: "BMW 3 Series 320d",
    brand: "BMW",
    variant: "320d Sport Line",
    bodyType: "Sedan",
    condition: "Certified",
    year: 2021,
    fuel: "Diesel",
    transmission: "Automatic",
    kmDriven: 34200,
    ownersCount: 1,
    colour: "Obsidian Graphite",
    registrationCity: "Hubli (KA-25)",
    priceInr: 3650000,
    emiMonthlyInr: 61800,
    powerBhp: "190 bhp",
    torqueNm: "400 Nm",
    engine: "1,995 cc TwinPower Turbo",
    mileage: "20.3 km/l (Sample)",
    image: "/images/alphacars/model-sedan.jpg",
    gallery: [
      "/images/alphacars/model-sedan.jpg",
      "/images/alphacars/hero-flagship.jpg",
      "/images/alphacars/atelier-service.jpg",
    ],
    summary:
      "Single-owner Hubli-registered executive saloon inspected across 20 chassis, drivetrain, and electronic checkpoints.",
    highlights: ["8-Speed Steptronic", "Authorised Service History", "Electric Glass Sunroof"],
    inspectionChecks: [
      "Engine compression & cold idle verified",
      "8-speed automatic shift calibration passed",
      "OBD-II diagnostic scan clean (0 stored faults)",
      "Brake pads & discs above 75% life remaining",
      "Original factory paint thickness across all panels",
      "KA-25 RC & comprehensive insurance verified",
    ],
  },
  {
    id: "ac-02",
    slug: "mercedes-benz-c-class-c220d",
    name: "Mercedes-Benz C-Class",
    brand: "Mercedes-Benz",
    variant: "C 220d Progressive",
    bodyType: "Sedan",
    condition: "Certified",
    year: 2021,
    fuel: "Diesel",
    transmission: "Automatic",
    kmDriven: 38900,
    ownersCount: 1,
    colour: "Selenite Silver",
    registrationCity: "Hubli (KA-25)",
    priceInr: 3480000,
    emiMonthlyInr: 58900,
    powerBhp: "194 bhp",
    torqueNm: "400 Nm",
    engine: "1,950 cc OM654 Inline-4",
    mileage: "19.8 km/l (Sample)",
    image: "/images/alphacars/hero-flagship.jpg",
    gallery: [
      "/images/alphacars/hero-flagship.jpg",
      "/images/alphacars/model-sedan.jpg",
      "/images/alphacars/atelier-service.jpg",
    ],
    summary:
      "Poised executive saloon pairing whisper-quiet OM654 diesel efficiency with 9G-TRONIC refinement and panoramic cabin light.",
    highlights: ["9G-TRONIC Automatic", "Panoramic Sunroof", "64-Colour Ambient Cabin"],
    inspectionChecks: [
      "OM654 diesel injector balance verified",
      "Air conditioning & cabin ioniser tested",
      "Panoramic roof seal & motor checked",
      "Run-flat tyre alignment calibrated",
      "Full authorised service dossier present",
      "Hypothecation-free NOC verified",
    ],
  },
  {
    id: "ac-03",
    slug: "audi-a4-40-tfsi-technology",
    name: "Audi A4 Technology",
    brand: "Audi",
    variant: "40 TFSI Mild-Hybrid",
    bodyType: "Sedan",
    condition: "Certified",
    year: 2022,
    fuel: "Petrol",
    transmission: "Automatic",
    kmDriven: 24600,
    ownersCount: 1,
    colour: "Sapphire Blue",
    registrationCity: "Dharwad (KA-25)",
    priceInr: 3490000,
    emiMonthlyInr: 59100,
    powerBhp: "190 bhp",
    torqueNm: "320 Nm",
    engine: "1,984 cc TFSI Petrol",
    mileage: "17.4 km/l (Sample)",
    image: "/images/alphacars/car-blue-sedan.jpg",
    gallery: [
      "/images/alphacars/car-blue-sedan.jpg",
      "/images/alphacars/hero-flagship.jpg",
    ],
    summary:
      "Refined 12V mild-hybrid petrol saloon equipped with Virtual Cockpit Plus, Matrix LED headlamps, and 3-zone cabin climate.",
    highlights: ["Audi Virtual Cockpit", "7-Speed S tronic", "Three-Zone Climate Control"],
    inspectionChecks: [
      "S tronic dual-clutch thermal check passed",
      "12V mild-hybrid alternator health verified",
      "Matrix LED beam levelling calibrated",
      "Single-owner KA-25 registration confirmed",
      "Interior leather upholstery unmarked",
      "Zero accident or flood claim record",
    ],
  },
  {
    id: "ac-04",
    slug: "toyota-fortuner-legender-at",
    name: "Toyota Fortuner 4x2",
    brand: "Toyota",
    variant: "2.8L Sigma-4 Automatic",
    bodyType: "SUV",
    condition: "Certified",
    year: 2022,
    fuel: "Diesel",
    transmission: "Automatic",
    kmDriven: 29400,
    ownersCount: 1,
    colour: "Champagne Silver",
    registrationCity: "Hubli (KA-25)",
    priceInr: 3825000,
    emiMonthlyInr: 64900,
    powerBhp: "201 bhp",
    torqueNm: "500 Nm",
    engine: "2,755 cc 1GD-FTV Diesel",
    mileage: "14.4 km/l (Sample)",
    image: "/images/alphacars/car-silver-suv.jpg",
    gallery: [
      "/images/alphacars/car-silver-suv.jpg",
      "/images/alphacars/atelier-service.jpg",
    ],
    summary:
      "Commanding 7-seat body-on-frame highway tourer in Obsidian Black with ventilated seating and full Toyota interval records.",
    highlights: ["500 Nm Torque", "Ventilated Front Seats", "7-Seater Command"],
    inspectionChecks: [
      "Ladder-frame chassis & suspension mounts clean",
      "DPF soot levels & regeneration verified",
      "Powered tailgate & 11-speaker JBL tested",
      "All-terrain highway tread even across 4 corners",
      "Full 10,000 km interval service record",
      "Active comprehensive insurance verified",
    ],
  },
  {
    id: "ac-05",
    slug: "mercedes-benz-gla-220d-amg",
    name: "Mercedes-Benz GLA",
    brand: "Mercedes-Benz",
    variant: "220d 4MATIC Progressive",
    bodyType: "SUV",
    condition: "Certified",
    year: 2022,
    fuel: "Diesel",
    transmission: "Automatic",
    kmDriven: 21500,
    ownersCount: 1,
    colour: "Cosmos Black",
    registrationCity: "Hubli (KA-25)",
    priceInr: 4150000,
    emiMonthlyInr: 70300,
    powerBhp: "190 bhp",
    torqueNm: "400 Nm",
    engine: "1,950 cc Turbo Diesel",
    mileage: "18.9 km/l (Sample)",
    image: "/images/alphacars/model-suv.jpg",
    gallery: [
      "/images/alphacars/model-suv.jpg",
      "/images/alphacars/hero-flagship.jpg",
    ],
    summary:
      "Compact all-wheel-drive luxury SUV combining MBUX dual panoramic screens with elevated ground clearance.",
    highlights: ["Dual 10.25-Inch MBUX", "4MATIC All-Wheel Drive", "Twin Panoramic Roof"],
    inspectionChecks: [
      "4MATIC transfer case & differential fluid inspected",
      "Dual MBUX cockpit sensors verified",
      "Ambient lighting & wireless charging functional",
      "Chassis corrosion & underbody shield clean",
      "Complete manufacturer maintenance history",
      "Single-owner KA-25 title verified",
    ],
  },
  {
    id: "ac-06",
    slug: "hyundai-creta-sx-o-turbo",
    name: "Hyundai Creta SX (O)",
    brand: "Hyundai",
    variant: "1.5 Turbo GDi DCT",
    bodyType: "SUV",
    condition: "Certified",
    year: 2023,
    fuel: "Petrol",
    transmission: "Automatic",
    kmDriven: 18500,
    ownersCount: 1,
    colour: "Titanium Grey",
    registrationCity: "Hubli (KA-25)",
    priceInr: 1640000,
    emiMonthlyInr: 27900,
    powerBhp: "158 bhp",
    torqueNm: "253 Nm",
    engine: "1,482 cc T-GDi Turbo",
    mileage: "18.4 km/l (Sample)",
    image: "/images/alphacars/car-urban-crossover.jpg",
    gallery: [
      "/images/alphacars/car-urban-crossover.jpg",
      "/images/alphacars/atelier-service.jpg",
    ],
    summary:
      "Modern urban SUV with Bose audio, Level-2 ADAS assistance, ventilated leatherette seats, and crisp 7-speed DCT response.",
    highlights: ["7-Speed DCT", "Bose 8-Speaker Audio", "Panoramic Glass Roof"],
    inspectionChecks: [
      "Dual-clutch actuator diagnostics clean",
      "ADAS radar & camera alignment verified",
      "Seat ventilation fans & sunroof smooth",
      "Tyre tread 85%+ across all 4 wheels",
      "Under active factory warranty",
      "Zero claims history",
    ],
  },
  {
    id: "ac-07",
    slug: "honda-city-zx-ehev-hybrid",
    name: "Honda City e:HEV",
    brand: "Honda",
    variant: "ZX Self-Charging Hybrid",
    bodyType: "Sedan",
    condition: "Certified",
    year: 2023,
    fuel: "Hybrid",
    transmission: "Automatic",
    kmDriven: 16200,
    ownersCount: 1,
    colour: "Platinum White",
    registrationCity: "Belagavi (KA-22)",
    priceInr: 1490000,
    emiMonthlyInr: 25300,
    powerBhp: "126 PS",
    torqueNm: "253 Nm",
    engine: "1,498 cc e:HEV Hybrid",
    mileage: "27.1 km/l (Sample)",
    image: "/images/alphacars/car-white-sedan.jpg",
    gallery: [
      "/images/alphacars/car-white-sedan.jpg",
      "/images/alphacars/model-sedan.jpg",
    ],
    summary:
      "Effortless strong-hybrid touring saloon delivering near-silent urban EV creep and adaptive Honda Sensing safety.",
    highlights: ["Self-Charging Hybrid", "Honda Sensing Suite", "All-Wheel Disc Brakes"],
    inspectionChecks: [
      "Lithium-ion hybrid pack State of Health 98%",
      "Regenerative braking system balanced",
      "LaneWatch camera & radar suite calibrated",
      "Complete Honda dealer records verified",
      "Spotless Pearl White body panels",
      "Valid insurance & PUC attached",
    ],
  },
  {
    id: "ac-08",
    slug: "volkswagen-virtus-gt-plus-2024",
    name: "Volkswagen Virtus GT",
    brand: "Volkswagen",
    variant: "GT Plus 1.5 TSI EVO DSG",
    bodyType: "Compact",
    condition: "New",
    year: 2024,
    fuel: "Petrol",
    transmission: "Automatic",
    kmDriven: 0,
    ownersCount: 0,
    colour: "Cherry Red",
    registrationCity: "Hubli (KA-25)",
    priceInr: 1790000,
    emiMonthlyInr: 30300,
    powerBhp: "148 bhp",
    torqueNm: "250 Nm",
    engine: "1,498 cc TSI Cylinder-On-Demand",
    mileage: "19.6 km/l (Sample)",
    image: "/images/alphacars/car-red-gt-sedan.jpg",
    gallery: [
      "/images/alphacars/car-red-gt-sedan.jpg",
      "/images/alphacars/hero-flagship.jpg",
    ],
    summary:
      "Showroom-new European-tuned performance sedan pairing active cylinder deactivation economy with crisp 7-speed DSG shifts.",
    highlights: ["Zero Odometer · Brand New", "150 PS TSI EVO", "Ventilated GT Cabin"],
    inspectionChecks: [
      "Pre-delivery factory PDI passed at Hubli",
      "Full 4-year manufacturer warranty included",
      "Unregistered KA-25 showroom allocation",
      "GT gloss alloy set & red calipers inspected",
      "All factory accessories & spare kit sealed",
      "Ready for same-week delivery",
    ],
  },
];

export const ALPHACARS_PARTS: AlphaPartCatalogItem[] = [
  {
    id: "ap-01",
    partNumber: "MOB1-5W30-4L",
    name: "Mobil 1 5W-30 Advanced Full Synthetic 4L",
    brand: "Mobil",
    category: "Engine Oil",
    compatibleModels: ["BMW 3 Series", "Audi A4", "VW Virtus"],
    priceInr: 4400,
    condition: "OEM-Equivalent",
    stockStatus: "In Stock",
    warranty: "Sealed Batch Purity Assured",
    image: "/images/alphacars/part-oil-5w30.jpg",
    summary: "Low-SAPS ACEA C3 synthetic engine oil engineered for turbocharged Euro petrol & DPF diesel powertrains.",
  },
  {
    id: "ap-02",
    partNumber: "CAS-EDGE-5W40",
    name: "Castrol Edge 5W-40 Euro Spec Synthetic 4L",
    brand: "Castrol",
    category: "Engine Oil",
    compatibleModels: ["Mercedes-Benz C-Class", "Mercedes-Benz GLA", "Audi Q3"],
    priceInr: 4300,
    condition: "OEM-Equivalent",
    stockStatus: "In Stock",
    warranty: "Sealed Batch Purity Assured",
    image: "/images/alphacars/part-oil-5w40.jpg",
    summary: "MB 229.51 specification titanium-strength lubricant protecting high-pressure direct-injection engines.",
  },
  {
    id: "ap-03",
    partNumber: "MANN-HU816X",
    name: "Mann-Filter OEM Engine Oil Filter Element",
    brand: "Mann-Filter",
    category: "Filters",
    compatibleModels: ["BMW 3 Series", "BMW X1"],
    priceInr: 950,
    condition: "OEM Genuine",
    stockStatus: "In Stock",
    warranty: "6 Months Counter Replacement",
    image: "/images/alphacars/part-oil-filter.jpg",
    summary: "OEM-spec pleated synthetic fleece cartridge complete with Viton housing seals.",
  },
  {
    id: "ap-04",
    partNumber: "BSH-AIR-A4B9",
    name: "Bosch Intake Air Filter Assembly",
    brand: "Bosch",
    category: "Filters",
    compatibleModels: ["Audi A4", "VW Virtus"],
    priceInr: 1350,
    condition: "OEM Genuine",
    stockStatus: "In Stock",
    warranty: "6 Months Counter Replacement",
    image: "/images/alphacars/part-air-filter.jpg",
    summary: "Moisture-resistant cellulose pleats blocking fine Deccan highway dust without restricting turbo airflow.",
  },
  {
    id: "ap-05",
    partNumber: "BRM-P06088",
    name: "Brembo Ceramic Front Brake Pad Set",
    brand: "Brembo",
    category: "Brakes",
    compatibleModels: ["BMW 3 Series", "Mercedes-Benz C-Class"],
    priceInr: 7200,
    condition: "OEM-Equivalent",
    stockStatus: "In Stock",
    warranty: "12 Months Material Warranty",
    image: "/images/alphacars/parts-precision.jpg",
    summary: "Low-dust chamfered ceramic friction compound delivering silent, fade-free stopping bite.",
  },
  {
    id: "ap-06",
    partNumber: "TOY-FOR-FRT-PAD",
    name: "Toyota Genuine Front Brake Pad Kit",
    brand: "Toyota",
    category: "Brakes",
    compatibleModels: ["Toyota Fortuner", "Toyota Innova Crysta"],
    priceInr: 3900,
    condition: "OEM Genuine",
    stockStatus: "Low Stock",
    warranty: "12 Months Manufacturer Terms",
    image: "/images/alphacars/part-brake-suv.jpg",
    summary: "Factory-spec semi-metallic pad kit engineered for heavy 7-seater SUV thermal dissipation.",
  },
  {
    id: "ap-07",
    partNumber: "EXD-DIN74-AGM",
    name: "Exide 12V 74Ah DIN Automotive Battery",
    brand: "Exide",
    category: "Batteries & Lighting",
    compatibleModels: ["BMW 3 Series", "Mercedes-Benz C-Class", "Audi A4"],
    priceInr: 9400,
    condition: "OEM-Equivalent",
    stockStatus: "In Stock",
    warranty: "36 Months Warranty Card",
    image: "/images/alphacars/part-battery-agm.jpg",
    summary: "High-CCA calcium-grid European DIN battery supporting start-stop electronics and infotainment.",
  },
  {
    id: "ap-08",
    partNumber: "SCH-MC220-STRUT",
    name: "Sachs Gas-Pressurised Shock Absorber",
    brand: "Sachs",
    category: "Suspension",
    compatibleModels: ["Mercedes-Benz C-Class", "BMW 3 Series"],
    priceInr: 8800,
    condition: "OEM Genuine",
    stockStatus: "On Request",
    warranty: "12 Months Warranty",
    image: "/images/alphacars/part-shock-absorber.jpg",
    summary: "Factory-valved twin-tube gas damper restoring original ride composure and high-speed stability.",
  },
];

export const ALPHACARS_SERVICES: AlphaServicePackage[] = [
  {
    id: "srv-01",
    code: "AT-01",
    title: "Periodic Atelier Maintenance",
    duration: "3 Hours · Same-Day Delivery",
    startingPriceInr: 6500,
    image: "/images/alphacars/atelier-service.jpg",
    summary:
      "Full synthetic oil replacement, OEM oil & cabin filtration, fluid top-ups, and 40-point underbody torque verification.",
    includes: [
      "ACEA-approved full synthetic oil flush",
      "OEM oil, air & AC cabin filter inspection",
      "Computerised OBD-II module health printout",
      "Wheel torque, tyre wear & brake depth report",
    ],
  },
  {
    id: "srv-02",
    code: "AT-02",
    title: "Electronic Diagnostics & Coding",
    duration: "60–90 Minutes",
    startingPriceInr: 1800,
    image: "/images/alphacars/model-sedan.jpg",
    summary:
      "Multi-brand OBD-II live telemetry scanning for European, Japanese, and domestic ECUs, ABS, airbag, and DPF modules.",
    includes: [
      "Full ECU fault memory read & root-cause analysis",
      "Live turbo boost, injector & sensor graphing",
      "Service interval reset & battery registration",
      "Printed technician diagnostic summary",
    ],
  },
  {
    id: "srv-03",
    code: "AT-03",
    title: "Brake & Suspension Overhaul",
    duration: "4 Hours",
    startingPriceInr: 4900,
    image: "/images/alphacars/parts-precision.jpg",
    summary:
      "Precision pad & ventilated rotor replacement, DOT 4/5.1 fluid bleed, lower-arm bushing check, and steering rack calibration.",
    includes: [
      "Rotor runout & thickness micrometer test",
      "Calipers cleaned & guide pins lubricated",
      "DOT 4 hydraulic brake fluid moisture bleed",
      "12 km Hubli bypass road-test verification",
    ],
  },
  {
    id: "srv-04",
    code: "AT-04",
    title: "Concierge Detailing & Paint Protection",
    duration: "1 Day · Bay Reserved",
    startingPriceInr: 8500,
    image: "/images/alphacars/hero-flagship.jpg",
    summary:
      "Multi-stage paint swirl correction, hydrophobic ceramic gloss coating, and deep leather conditioning inside our enclosed studio.",
    includes: [
      "Clay-bar decontamination & dual-stage polish",
      "UV ceramic sealant application",
      "Alcantara & leather pH-balanced conditioning",
      "Alloy barrel & caliper steam degreasing",
    ],
  },
];

export function calculateAlphaCarsEmi(
  carPrice: number,
  downPayment: number,
  annualRate: number,
  months: number
) {
  const principal = Math.max(0, carPrice - downPayment);
  if (principal === 0) {
    return { principal: 0, monthlyEmi: 0, totalInterest: 0, totalPayable: 0 };
  }
  const r = Math.max(0, annualRate) / 12 / 100;
  if (r === 0) {
    const monthlyEmi = Math.round(principal / Math.max(1, months));
    return { principal, monthlyEmi, totalInterest: 0, totalPayable: principal };
  }
  const f = Math.pow(1 + r, months);
  const monthlyEmi = Math.round((principal * r * f) / (f - 1));
  const totalPayable = monthlyEmi * months;
  return {
    principal,
    monthlyEmi,
    totalInterest: Math.max(0, totalPayable - principal),
    totalPayable,
  };
}
