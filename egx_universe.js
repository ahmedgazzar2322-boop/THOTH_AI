'use strict';

/**
 * egx_universe.js
 * 
 * Master Universe of 267 Clean EGX EGP Listed Stocks (USD Denominated Excluded)
 * with Sector Mappings, Baseline Fundamentals, and Real-time Pricing Hooks.
 */

const EGX_UNIVERSE = [
  {
    "symbol": "ABUK",
    "name": "Abu Qir Fertilizers and Chemical",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "ADIB",
    "name": "Abu Dhabi Islamic Bank - Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "ALCN",
    "name": "Alexandria Container & Cargo",
    "sector": "Transport & Logistics"
  },
  {
    "symbol": "AMOC",
    "name": "Alexandria Mineral Oils Com...",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "BTFH",
    "name": "Beltone Financial",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "CCAP",
    "name": "Citadel Capital",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "CLHO",
    "name": "Cleopatra Hospital Company",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "COMI",
    "name": "Commercial International Bank",
    "sector": "Banking"
  },
  {
    "symbol": "EAST",
    "name": "Eastern Company",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "EFID",
    "name": "Edita Food Industries",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "EFIH",
    "name": "E-Finance For Digital and Financial...",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "EGAL",
    "name": "Egypt Aluminum",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "EMFD",
    "name": "Emaar Misr",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "ETEL",
    "name": "Telecom Egypt",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "FWRY",
    "name": "Fawry For Banking Technology...",
    "sector": "Banking"
  },
  {
    "symbol": "GBCO",
    "name": "GB Corp.",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "HELI",
    "name": "Heliopolis Housing",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "HRHO",
    "name": "EFG Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ISPH",
    "name": "Ibnsina Pharma",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "JUFO",
    "name": "Juhayna Food Industries",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "MCQE",
    "name": "Misr Cement (QENA)",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "MFPC",
    "name": "Misr Fertilizers Production",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "ORAS",
    "name": "Orascom Construction PLC",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "ORHD",
    "name": "Orascom Development Egypt",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "PHDC",
    "name": "Palm Hills Developments",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "RAYA",
    "name": "Raya Holding for Financial Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "RMDA",
    "name": "Rameda Pharmaceutical Co...",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "SKPC",
    "name": "Sidi Kerir Petrochemicals",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "TMGH",
    "name": "Talaat Moustafa Group",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "VLMRA",
    "name": "Valmore Holding (EGP)",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "AALR",
    "name": "General Company for Land...",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "ACAMD",
    "name": "Arab Company for Asset Management",
    "sector": "Diversified & General"
  },
  {
    "symbol": "ACAP",
    "name": "A Capital",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ACGC",
    "name": "Arab Cotton Ginning",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "ACRO",
    "name": "Acrow Misr",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "ACTF",
    "name": "ACT Financial",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ADCI",
    "name": "Arab Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "ADPC",
    "name": "The Arab Dairy Products Company...",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "ADRI",
    "name": "Arab Development & Real Estate...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "AFDI",
    "name": "Al Ahly for Development & Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "AFMC",
    "name": "Alexandria Flour Mills",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "AIDC",
    "name": "Arabia for Investment and Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "AIFI",
    "name": "Atlas for Investment & Food Industry",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "AIHC",
    "name": "Arabia Investments Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "AJWA",
    "name": "AJWA for Food Industries Co...",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "ALEX",
    "name": "Alexandria Portland Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "ALUM",
    "name": "Arab Aluminum",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "AMER",
    "name": "Amer Group",
    "sector": "Diversified & General"
  },
  {
    "symbol": "AMES",
    "name": "Alexandria New Medical Center",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "AMES_R2",
    "name": "Rights Issue of Alexandria New Medical Center",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "AMIA",
    "name": "Arab Moltaqa Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "AMII",
    "name": "Arabian Metal Industries and Industries",
    "sector": "Diversified & General"
  },
  {
    "symbol": "AMPI",
    "name": "Novida for Investment and Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "APPC",
    "name": "Advanced Pharmaceutical Packaging...",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "APSW",
    "name": "Arab Polvara Spinning & Weaving",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "ARAB",
    "name": "ARAB Developers Holding",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "ARAB_R2",
    "name": "Rights issue for ARAB Developers",
    "sector": "Diversified & General"
  },
  {
    "symbol": "ARCC",
    "name": "Arabian Cement Company",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "AREH",
    "name": "Egyptian Real Estate Group",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "ASCM",
    "name": "Asec Company for Mining (ASCOM)",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "ASPI",
    "name": "Aspire Capital Holding for Financial...",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ASPI_R3",
    "name": "Subscription Rights Of Aspire...",
    "sector": "Diversified & General"
  },
  {
    "symbol": "ATLC",
    "name": "Al Tawfeek Leasing Company",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ATQA",
    "name": "Misr National Steel - Ataqa",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "AXPH",
    "name": "Alexandria Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "BIDI",
    "name": "El Badr Investment And Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "BIGP",
    "name": "Barbary Investment Group",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "BINV",
    "name": "B Investments Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "BIOC",
    "name": "Glaxo Smith Kline",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "BONY",
    "name": "Bonyan for Development and Real Estate",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "CAED",
    "name": "Cairo Educational Services",
    "sector": "Education"
  },
  {
    "symbol": "CANA",
    "name": "Suez Canal Bank",
    "sector": "Banking"
  },
  {
    "symbol": "CCRS",
    "name": "Gulf Canadian Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "CEFM",
    "name": "Middle Egypt Flour Mills",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "CERA",
    "name": "The Arab Ceramic Company - Ceramic",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "CFGH",
    "name": "Concrete Fashion Group For...",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "CICH",
    "name": "CI Capital Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "CIEB",
    "name": "Credit Agricole Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "CIRA",
    "name": "Cairo for Investing & Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "CNFN",
    "name": "Contact Financial Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "COPR",
    "name": "Copper For Commercial Investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "COSG",
    "name": "Cairo Oils & Soap",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "CPCI",
    "name": "Cairo Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "CPME",
    "name": "Catalyst Partners",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "CRST",
    "name": "Crestmark Contracting and Real Estate",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "CSAG",
    "name": "Canal Shipping Agencies",
    "sector": "Transport & Logistics"
  },
  {
    "symbol": "DAPH",
    "name": "Development & Engineering...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "DCRC",
    "name": "Delta Construction & Rebuilding",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "DEIN",
    "name": "Delta Insurance",
    "sector": "Insurance"
  },
  {
    "symbol": "DGTZ",
    "name": "Digitize for Investment And Technology",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "DIFC",
    "name": "International Dry Ice Company",
    "sector": "Diversified & General"
  },
  {
    "symbol": "DOMT",
    "name": "Arabian Food Industries (DOMTY)",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "DSCW",
    "name": "Dice Sport & Casual Wear",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "DTPP",
    "name": "Delta for Printing & Packaging",
    "sector": "Diversified & General"
  },
  {
    "symbol": "EALR",
    "name": "El Arabia for Land Reclamation",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "EASB",
    "name": "Egyptian Arabian Themar Securities",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "EBSC",
    "name": "Osool ESB Securities Brokerage",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ECAP",
    "name": "El Ezz Porcelain (GEMMA)",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "EDFM",
    "name": "East Delta Flour Mills",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "EEII",
    "name": "El Arabia Engineering Industries",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "EFIC",
    "name": "Egyptian Financial & Industrial",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "EGAS",
    "name": "Natural Gas & Mining Projects",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "EGCH",
    "name": "Egyptian Chemical Industries",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "EGREF",
    "name": "Egyptians Real Estate Fund",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "EGSA",
    "name": "Egyptian Satellites (NILESAT)",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "EGTS",
    "name": "Egyptian for Tourism Resorts",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "EGX30ETF",
    "name": "EGX30 ETF",
    "sector": "Diversified & General"
  },
  {
    "symbol": "EHDR",
    "name": "Egyptians Housing Development...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "EITP",
    "name": "Egyptian International Tourism",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "ELEC",
    "name": "Electro Cable Egypt",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "ELKA",
    "name": "El Kahera Housing",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "ELNA",
    "name": "El Nasr for Manufacturing Agricultural Crops",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "ELSH",
    "name": "El Shams Housing & Urbanization",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "ELWA",
    "name": "El Wadi Company for Touristic Investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ENGC",
    "name": "Engineering Industries (ICON)",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "EOSB",
    "name": "El Orouba Securities Brokerage",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "EPCO",
    "name": "Egypt for Poultry",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "EPPK",
    "name": "El Ahram Company for Printing and Packing",
    "sector": "Diversified & General"
  },
  {
    "symbol": "ESAC",
    "name": "Egypt - South Africa for Commercial",
    "sector": "Diversified & General"
  },
  {
    "symbol": "ESRS",
    "name": "Ezz Steel",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "ETRS",
    "name": "Egyptian Transport and Commercial Services",
    "sector": "Transport & Logistics"
  },
  {
    "symbol": "EXPA",
    "name": "Export Development Bank of Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "FAIT",
    "name": "Faisal Islamic Bank of Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "FCMD",
    "name": "Future Care For Medical Industries",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "FCMD_R3",
    "name": "Rights Issue of Future Care For Medical",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "FERC",
    "name": "Ferchem Misr for Fertilizers",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "FIRE",
    "name": "First Investment Company & Real Estate",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "FNAR",
    "name": "Al Fanar Contracting Construction",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "FTNS",
    "name": "Fitness Prime ( FTNS )",
    "sector": "Diversified & General"
  },
  {
    "symbol": "GDWA",
    "name": "Jadwa Industrial Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "GGCC",
    "name": "Giza General Contracting",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "GGRN",
    "name": "Go Green for agricultural investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "GIHD",
    "name": "Gharbia Islamic Housing Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "GMCI",
    "name": "GMC Group for Industrial, Commercial",
    "sector": "Diversified & General"
  },
  {
    "symbol": "GOCO",
    "name": "Golden Coast Company",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "GOUR",
    "name": "Gourmet Egypt.com Foods",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "GPIM",
    "name": "GPI For Urban Growth",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "GRCA",
    "name": "Grand Investment Capital",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "GSSC",
    "name": "General Silos & Storage",
    "sector": "Transport & Logistics"
  },
  {
    "symbol": "GTEX",
    "name": "GTEX For Commercial And Industrial",
    "sector": "Diversified & General"
  },
  {
    "symbol": "GTHE",
    "name": "Global Telecom Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "GTWL",
    "name": "Golden Textiles & Clothes",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "HBCO",
    "name": "Heibco for Commercial Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "HCFI",
    "name": "The Holding Company for Financial Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "HDBK",
    "name": "Housing & Development Bank",
    "sector": "Banking"
  },
  {
    "symbol": "IBCT",
    "name": "International Business Corporation",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "ICFC",
    "name": "International Company for Financial...",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ICID",
    "name": "International Co for Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ICLE",
    "name": "International Company for Leasing",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "IDRE",
    "name": "Ismailia Development & Real Estate",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "IEEC",
    "name": "Industrial and Engineering Enterprises",
    "sector": "Diversified & General"
  },
  {
    "symbol": "IFAP",
    "name": "International Agricultural Products",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "INEG",
    "name": "Integrated Engineering Group",
    "sector": "Diversified & General"
  },
  {
    "symbol": "INFI",
    "name": "Ismailia National Food Industries",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "IRAX",
    "name": "Al Ezz Dekheila Steel Company",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "IRON",
    "name": "Egyptian Iron & Steel",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "ISMA",
    "name": "Ismailia Misr Poultry",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "ISMQ",
    "name": "Iron and Steel for Mines and Quarries",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "KABO",
    "name": "El Nasr Clothes & Textiles",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "KASABF",
    "name": "Certificates Of Odin Egyptian...",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "KORA",
    "name": "Korra Energi",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "KRDI",
    "name": "Al Khair River for Development...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "KRDI_R1",
    "name": "Rights Issue of Al Khair River for...",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "KWIN",
    "name": "El Kahera El Watania Investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "KZPC",
    "name": "Kafr El Zayat Pesticides",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "LCSW",
    "name": "Lecico Egypt",
    "sector": "Diversified & General"
  },
  {
    "symbol": "LUTS",
    "name": "Lotus for Development & Agricultural",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "LUTS_R1",
    "name": "Rights Issue of Lotus for Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "MAAL",
    "name": "Marseille Almasreia Alkhalegeya",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "MASR",
    "name": "Madinet Masr For Housing and...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "MBEG",
    "name": "M.B Engineering",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "MBSC",
    "name": "Misr Beni Suef Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "MCRO",
    "name": "Macro Group",
    "sector": "Diversified & General"
  },
  {
    "symbol": "MEGM",
    "name": "Middle East Glass Manufacturing",
    "sector": "Diversified & General"
  },
  {
    "symbol": "MENA",
    "name": "Mena Touristic & Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "MEPA",
    "name": "Medical Packaging Company",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "MFSC",
    "name": "Misr Duty Free Shops",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "MHOT",
    "name": "Misr Hotels",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "MICH",
    "name": "Misr Chemical Industries",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "MILS",
    "name": "North Cairo Mills",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "MIPH",
    "name": "Minapharm Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "MISR",
    "name": "Misr Intercontinental for Grand...",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "MKIT",
    "name": "Misr Kuwait Investment and Trading",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "MMAT",
    "name": "Marsa Alam for Tourism Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "MOED",
    "name": "Egyptian Modern Education Systems",
    "sector": "Education"
  },
  {
    "symbol": "MOIN",
    "name": "Mohandes Insurance",
    "sector": "Insurance"
  },
  {
    "symbol": "MOSC",
    "name": "Misr Oils & Soap",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "MPCI",
    "name": "Memphis Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "MPCO",
    "name": "Mansourah Poultry",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "MPRC",
    "name": "Egyptian Media Production City",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "MTIE",
    "name": "MM Group for Industry & International Trade",
    "sector": "Diversified & General"
  },
  {
    "symbol": "NAPR",
    "name": "National Printing",
    "sector": "Diversified & General"
  },
  {
    "symbol": "NARE",
    "name": "Al Naeem Real Estate Holding",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "NBKE",
    "name": "National Bank of Kuwait - Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "NCCW",
    "name": "Nasr Company for Civil Works",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "NCGC",
    "name": "Nile Cotton Ginning",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "NEDA",
    "name": "Northern Upper Egypt Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "NHPS",
    "name": "National Housing for Professional...",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "NINH",
    "name": "Nozha International Hospital",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "NIPH",
    "name": "El-Nile Company for Pharmaceuticals",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "OBRI",
    "name": "El Obour Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "OCDI",
    "name": "Six of October Development & Investment (SODIC)",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "OCPH",
    "name": "October Pharma",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "ODIN",
    "name": "ODIN Investments",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "OFH",
    "name": "O B Financial Holding S.A.E",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "OIH",
    "name": "Orascom Investment Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "OLFI",
    "name": "Obour Land for Food Industries",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "ORWE",
    "name": "Oriental Weavers",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "PACH",
    "name": "Paint & Chemicals Industries (Pachin)",
    "sector": "Basic Materials & Chemicals"
  },
  {
    "symbol": "PHAR",
    "name": "Egyptian International Pharmaceutical (EIPICO)",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "PHGC",
    "name": "Premium Healthcare Group",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "PHTV",
    "name": "Pyramisa Hotels",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "POUL",
    "name": "Cairo Poultry",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "PRCL",
    "name": "Ceramic & Porcelain (Sheeni)",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "PRDC",
    "name": "Pioneers Properties for Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "PRMH",
    "name": "Prime Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "QNBE",
    "name": "Qatar National Bank",
    "sector": "Banking"
  },
  {
    "symbol": "RACC",
    "name": "Raya Contact Center",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "RAKT",
    "name": "Rakta Paper Manufacturing",
    "sector": "Diversified & General"
  },
  {
    "symbol": "RKAZ",
    "name": "REKAZ Financial Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "RMTV",
    "name": "Rowad Misr Tourism Investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "ROTO",
    "name": "Rowad Tourism (Al Rowad)",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "RREI",
    "name": "Arab Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "RTVC",
    "name": "Remco for Touristic Villages Construction",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "RUBX",
    "name": "Rubex International for Plastic",
    "sector": "Diversified & General"
  },
  {
    "symbol": "SAUD",
    "name": "Al Baraka Bank Egypt",
    "sector": "Banking"
  },
  {
    "symbol": "SCEM",
    "name": "Sinai Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "SCFM",
    "name": "South Cairo & Giza Mills & Bakeries",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "SCTS",
    "name": "Suez Canal Company for Technology",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "SDTI",
    "name": "Sharm Dreams Co. for Tourism",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "SEIG",
    "name": "Saudi Egyptian Investment",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "SIMO",
    "name": "Paper Middle East",
    "sector": "Diversified & General"
  },
  {
    "symbol": "SIPC",
    "name": "Sabaa International Company",
    "sector": "Diversified & General"
  },
  {
    "symbol": "SMFR",
    "name": "Samad Misr (EGYFERT)",
    "sector": "Diversified & General"
  },
  {
    "symbol": "SMPP",
    "name": "Modern Shorouk Printing & Packaging",
    "sector": "Diversified & General"
  },
  {
    "symbol": "SNFC",
    "name": "Sharkia National Food",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "SNFI",
    "name": "Sohag National Company for Food",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "SPHT",
    "name": "El Shams Pyramids for Hotels",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "SPIN",
    "name": "Alexandria Spinning & Weaving",
    "sector": "Textiles & Apparel"
  },
  {
    "symbol": "SPMD",
    "name": "Speed Medical",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "SUCE",
    "name": "Suez Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "SUGR",
    "name": "Delta Sugar",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "SVCE",
    "name": "South Valley Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "SVCE_R1",
    "name": "Subscription Rights Of South Valley Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "SWDY",
    "name": "Elsewedy Electric",
    "sector": "Diversified & General"
  },
  {
    "symbol": "TALM",
    "name": "Taaleem Management Services",
    "sector": "Education"
  },
  {
    "symbol": "TANM",
    "name": "Tanmiya for Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "TAQA",
    "name": "TAQA Arabia",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "TORA",
    "name": "Torah Cement",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "TRTO",
    "name": "TransOceans Tours",
    "sector": "Tourism & Hospitality"
  },
  {
    "symbol": "TWSA",
    "name": "Tawasol For Factoring",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "TYCN",
    "name": "Tycoon Investments Holding",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "UASG",
    "name": "United Arab Shipping",
    "sector": "Transport & Logistics"
  },
  {
    "symbol": "UBEE",
    "name": "The United Bank",
    "sector": "Banking"
  },
  {
    "symbol": "UEFM",
    "name": "Upper Egypt Flour Mills",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "UEGC",
    "name": "Elsaeed Contracting & Real Estate",
    "sector": "Building Materials & Construction"
  },
  {
    "symbol": "UNIP",
    "name": "Universal for Paper & Packaging",
    "sector": "Diversified & General"
  },
  {
    "symbol": "UNIT",
    "name": "United Housing & Development",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "UPMS",
    "name": "Union Pharmacist Company for Medical",
    "sector": "Healthcare & Pharma"
  },
  {
    "symbol": "UTOP",
    "name": "Utopia Real Estate Investment",
    "sector": "Real Estate & Urban Development"
  },
  {
    "symbol": "VALU",
    "name": "U Consumer Finance",
    "sector": "Financial Services & Investment"
  },
  {
    "symbol": "VERT",
    "name": "Vertika for Industry & Trade",
    "sector": "Technology & Telecommunications"
  },
  {
    "symbol": "WATP",
    "name": "Modern Company for Water Projects",
    "sector": "Energy, Utilities & Industrial Goods"
  },
  {
    "symbol": "WCDF",
    "name": "Middle & West Delta Flour",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "WKOL",
    "name": "Wadi Kom Ombo Land Reclamation",
    "sector": "Agriculture & Land Reclamation"
  },
  {
    "symbol": "ZEOT",
    "name": "Extracted Oils",
    "sector": "Food, Beverage & Consumer Staples"
  },
  {
    "symbol": "ZMID",
    "name": "Zahraa Maadi Investment & Development",
    "sector": "Real Estate & Urban Development"
  }
];

module.exports = {
  EGX_UNIVERSE,
  getSymbolData: (sym) => EGX_UNIVERSE.find(s => s.symbol.toUpperCase() === (sym || '').toUpperCase())
};
