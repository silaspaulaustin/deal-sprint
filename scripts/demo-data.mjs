// Invented listings for trying the app. Every one is stored with is_demo = true and shown with a "Demo" tag.
// name | type | category | city | region | stage | risk | raising | minimum | yearly revenue | what it is
const rows = `
Tidewell Water Sensors|startup|Climate and energy|Rotterdam|Europe|early|high|900000|10000|140000|Clip-on sensors that tell apartment managers which pipe is leaking before a ceiling comes down.
Marrow & Vine|business|Food and drink|Austin|North America|growth|medium|450000|5000|1250000|Two bone-broth bars with a bottled line stocked by 60 independent grocers.
Halden Street Lofts|real_estate|Residential property|Leeds|Europe|established|low|2400000|25000|310000|Conversion of a former print works into 18 rental flats, 14 of them already let.
Kitepay|startup|Fintech|Nairobi|Africa|growth|high|1800000|20000|720000|Lets market traders accept card payments on the phone they already own.
Pinecrest Dental Group|business|Health|Denver|North America|established|low|1500000|25000|4100000|Three dental practices adding a fourth site in a town with no evening dentist.
Loomfield|startup|Consumer goods|Porto|Europe|early|high|600000|5000|210000|Made-to-order linen bedding, cut only after the customer has paid.
Copperline Robotics|startup|Manufacturing|Osaka|Asia|early|high|3200000|50000||A low-cost arm that unloads CNC machines overnight in small workshops.
Sunward Farms Solar|other|Climate and energy|Fresno|North America|growth|medium|5200000|25000|640000|Solar canopies over orchards, selling power back to the farms underneath.
Brightnook Nurseries|business|Education|Manchester|Europe|growth|low|800000|10000|2300000|Five nurseries with waiting lists, opening two more next to hospitals.
Quillstack|startup|Software|Toronto|North America|growth|medium|2000000|25000|1100000|Contract tracking for construction firms that still run on email attachments.
Harbour Cold Store|real_estate|Commercial property|Durban|Africa|established|medium|3800000|50000|870000|Refrigerated warehouse beside the port, leased to four seafood exporters.
Medley Hearing|startup|Health|Melbourne|Oceania|early|high|1400000|15000|95000|Home hearing tests and hearing-aid fitting by video, without a clinic visit.
Oat & Ember Bakery|business|Food and drink|Chicago|North America|early|medium|220000|2500|480000|A wholesale sourdough bakery that has outgrown its second oven.
Fernway Eco Cabins|real_estate|Hospitality|Queenstown|Oceania|growth|medium|1100000|15000|390000|Twelve off-grid cabins with planning consent for eight more.
Ledgerleaf|startup|Fintech|Singapore|Asia|early|high|1200000|15000|160000|Bookkeeping for family shops, done by photographing the day's receipts.
Northgate Cycles|business|Transport|Copenhagen|Europe|established|low|350000|5000|1900000|Cargo-bike leasing and repair for 210 delivery riders.
Verity Grid|startup|Climate and energy|Berlin|Europe|early|high|2600000|30000||Software that lets housing blocks share one battery and split the savings.
Casa Olmo Rentals|real_estate|Residential property|Valencia|Europe|growth|medium|950000|10000|128000|Six townhouses renovated for year-long lets to visiting academics.
Stillpoint Physio|business|Health|Vancouver|North America|growth|low|280000|5000|760000|Physiotherapy rooms inside climbing gyms, now in four locations.
Tallow & Tin|business|Consumer goods|Edinburgh|Europe|early|medium|150000|1000|230000|Refillable soap and candles sold through village post offices.
Skylark Tutors|startup|Education|Lagos|Africa|growth|high|750000|7500|410000|Exam tutoring over low-bandwidth voice calls, paid for by the lesson.
Ironbark Timber|business|Manufacturing|Hobart|Oceania|established|low|1300000|20000|3600000|A family sawmill buying a kiln so it can sell finished boards.
Pocketclinic|startup|Health|Bengaluru|Asia|growth|high|2800000|25000|980000|Diagnostic kiosks that sit inside village pharmacies.
Elm Row Workshops|real_estate|Commercial property|Baltimore|North America|established|medium|1700000|20000|265000|Eleven small workshop units for makers, 90% occupied.
Freightfold|startup|Transport|Santiago|Latin America|early|high|1000000|10000|175000|Matches half-empty trucks on the return leg with small exporters.
Bluebottle Kelp|startup|Food and drink|Halifax|North America|early|high|680000|7500|60000|Farmed kelp dried into a salt substitute for ready-meal makers.
Mosaic Language Cafe|business|Education|Mexico City|Latin America|early|medium|180000|2000|205000|Language classes that run in cafes during their empty afternoon hours.
Gatehouse Security|business|Software|Dublin|Europe|established|low|900000|15000|2700000|Visitor sign-in system used by 340 schools.
Terrace Nine Hotel|real_estate|Hospitality|Tbilisi|Europe|early|high|2100000|25000||A 26-room hotel in a listed building with its permits in place.
Canopy Drone Survey|startup|Software|Sao Paulo|Latin America|early|high|1300000|15000|240000|Counts and measures every tree in a plantation from one flight.
Saffron Road Kitchens|business|Food and drink|Dubai|Middle East|growth|medium|1600000|20000|2900000|Shared delivery kitchens with nine restaurant brands on site.
Wrenfield Care Homes|business|Health|Bristol|Europe|established|low|4200000|50000|6800000|Two small dementia-care homes buying a third from a retiring owner.
Patchwork Parts|startup|Manufacturing|Detroit|North America|early|high|850000|10000|130000|Scans and 3D prints discontinued spares for old factory machines.
Lagoon View Villas|real_estate|Residential property|Zanzibar|Africa|early|high|3000000|40000||Fourteen villas on leasehold land, with four reserved by buyers.
Coppice Biochar|startup|Climate and energy|Gothenburg|Europe|early|high|1900000|20000|85000|Turns sawmill waste into soil improver and district heat.
Marlow Mobility|startup|Transport|Philadelphia|North America|growth|medium|2300000|25000|1450000|Rides to medical appointments, booked and paid for by clinics.
Tinderbox Games|business|Consumer goods|Warsaw|Europe|growth|medium|400000|5000|890000|Board-game studio with three titles in print in eleven languages.
Rook & Rail Storage|real_estate|Commercial property|Phoenix|North America|growth|low|2750000|25000|520000|Self-storage beside a rail stop, expanding from 300 to 520 units.
Fieldnote AI|startup|Software|Amsterdam|Europe|early|high|1500000|15000|190000|Turns site inspectors' voice notes into finished compliance reports.
Juniper Street Laundry|business|Consumer goods|Seoul|Asia|established|low|300000|5000|1050000|Seven unattended laundrettes with an app that holds your place in line.
Amberway Lending|startup|Fintech|Bogota|Latin America|growth|high|3500000|50000|1300000|Equipment loans for coffee growers, repaid at harvest.
Reedbank Marina|real_estate|Hospitality|Annapolis|North America|established|medium|4600000|50000|1150000|A 140-berth marina adding winter storage and a boatyard.
Clearpane Glazing|business|Manufacturing|Lyon|Europe|established|low|700000|10000|3300000|Repairs and re-seals double glazing instead of replacing it.
Hearthside Learning|startup|Education|Auckland|Oceania|early|medium|500000|5000|110000|Take-home science kits that follow the school curriculum.
Oriel Freight Rail|other|Transport|Istanbul|Middle East|growth|medium|6000000|50000|2200000|Leases refurbished rail wagons to grain shippers.
Saltmarsh Textiles|business|Manufacturing|Dhaka|Asia|growth|medium|1250000|15000|2650000|Knitwear factory adding a dye house that reuses its water.
`;
const risks = {
  startup: ["Unit economics are not proven at scale, and a larger rival could copy the product.", "Depends on two key customers and on the founder for most sales.", "Needs another funding round within 18 months if growth is slower than planned."],
  business: ["Margins are thin, so rising rent or wages would hit profit quickly.", "Growth depends on hiring skilled staff in a tight local market.", "New sites may take longer to break even than the first ones did."],
  real_estate: ["Interest rates and build costs could rise before the work is finished.", "Income drops quickly if one or two tenants leave.", "The property could be slow to sell if investors want to exit early."],
  other: ["Income depends on long contracts with a small number of buyers.", "High up-front cost, and returns take several years to appear."],
};
const offer = {
  startup: ["Equity in the company through a priced round.", "A convertible note that turns into shares at the next round."],
  business: ["A minority share with yearly profit distributions, if profits allow.", "A revenue-share loan repaid from monthly sales."],
  real_estate: ["A share of the holding company that owns the building.", "A secured loan for the length of the project."],
  other: ["Units in a project company, with income paid out when available."],
};
const pick = (list, i) => list[i % list.length];

export const demoListings = rows.trim().split("\n").map((line, i) => {
  const [name, opportunity_type, category, city, region, stage, risk_level, raise, min, revenue, summary] = line.split("|");
  const n = Number(revenue) || null;
  return {
    name, opportunity_type, category, city, region, stage, risk_level, summary,
    funding_amount: Number(raise), min_investment: Number(min), annual_revenue: n,
    proposition: pick(offer[opportunity_type], i), risks: pick(risks[opportunity_type], i),
    description: `${summary}\n\nThis is an invented listing for trying out the app. A real owner would describe the customers, the team, the competition and the results so far here.`,
    use_of_funds: "50% expansion, 30% hiring, 20% working capital.",
    growth_plan: i % 5 === 0 ? "" : "Open one new location or market in each of the next two years.",
    ownership: "Founders hold 80%. Early backers hold 20%.",
    valuation: Number(raise) * (4 + (i % 4)), projected_revenue: n ? n * (i % 6 === 0 ? 9 : 2) : null,
    contact_name: "Demo Owner", contact_email: "owner@demo.test",
    revenue_verified: Boolean(n) && i % 3 !== 2,
  };
});
