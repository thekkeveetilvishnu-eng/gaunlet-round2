// THE GAUNTLET — Round 2: The Brand Lab
// Card banks. Each team is dealt one card from each deck.
// Edit freely before the event. Keep ids unique within a deck.

const PRODUCT_CARDS = [
  { id: "p1",  name: "Premium oats for gamers",                  note: "High-protein, fast-fuel oats positioned for late-night gaming sessions." },
  { id: "p2",  name: "Luxury pet food subscription",             note: "Vet-formulated fresh meals delivered monthly for urban dog parents." },
  { id: "p3",  name: "AI study app for Class 12 students",       note: "Personalised board-exam prep with AI doubt-solving and mock tests." },
  { id: "p4",  name: "Sustainable period products",              note: "Reusable, plastic-free menstrual care for the climate-conscious." },
  { id: "p5",  name: "Vernacular podcast platform",              note: "Audio shows in 12 Indian languages — the 'Spotify for Bharat'." },
  { id: "p6",  name: "Men's grooming for blue-collar workers",   note: "Affordable, rugged grooming kits for electricians, drivers, mechanics." },
  { id: "p7",  name: "Zero-sugar energy drink for office work",  note: "Clean caffeine + nootropics for the 3pm desk slump." },
  { id: "p8",  name: "Sleep supplement for startup founders",    note: "Melatonin-free wind-down formula for wired, overworked builders." },
  { id: "p9",  name: "Second-hand luxury watch marketplace",     note: "Authenticated pre-owned watches with buy-back guarantee." },
  { id: "p10", name: "Offline skill certification for gig work",  note: "In-person micro-certifications for delivery riders and field agents." },
  { id: "p11", name: "Refillable home-cleaning concentrates",     note: "Just-add-water cleaning pods that cut plastic and shipping weight." },
  { id: "p12", name: "Regional-language resume builder",          note: "Job-ready resumes and cover letters for first-gen Tier-2/3 graduates." }
];

const PERSONA_CARDS = [
  { id: "a1", name: "24, gamer, Indore",            note: "Low income, lives with family, spends on cosmetics in games before food brands." },
  { id: "a2", name: "35, working mother, Delhi",    note: "Middle income, time-starved, decides fast, distrusts hype, reads reviews." },
  { id: "a3", name: "19, student, Tier-3 city",     note: "First smartphone, data-conscious, discovers everything via reels and friends." },
  { id: "a4", name: "28, startup founder, Bangalore", note: "High income, early adopter, brand-loyal if a product saves time." },
  { id: "a5", name: "42, small business owner, Gujarat", note: "Conservative spender, value-driven, prefers WhatsApp and word of mouth." },
  { id: "a6", name: "22, influencer aspirant, Mumbai", note: "Aspirational, status-aware, will post about brands that make her look good." },
  { id: "a7", name: "55, retiring govt employee",   note: "Cautious, needs trust signals, slow to adopt, loyal once convinced." },
  { id: "a8", name: "31, NRI sending money home",   note: "Diaspora, premium expectations, emotionally tied to India, pays for reliability." },
  { id: "a9", name: "27, nurse, Kochi",             note: "Shift worker, practical, brand-skeptical, values durability over flash." },
  { id: "a10", name: "33, kirana shop owner, Lucknow", note: "Cash-flow focused, trusts demos, sells what his customers already ask for." }
];

const CONSTRAINT_CARDS = [
  { id: "c1", name: "No celebrity endorsement · ₹50L budget · Tier-2 only", note: "Win attention without a famous face, only in Tier-2 markets." },
  { id: "c2", name: "Digital-only · zero offline · ₹25L",                    note: "Every rupee goes online. No print, no events, no OOH." },
  { id: "c3", name: "Vernacular languages only · no English",               note: "All copy and creative must be in regional languages." },
  { id: "c4", name: "D2C only · no retail distribution",                    note: "Sell direct. No Amazon, no shelves, own the relationship." },
  { id: "c5", name: "Launch in 60 days",                                    note: "Speed is the constraint. Plan must be live in two months." },
  { id: "c6", name: "Hyperlocal · one city only · ₹10L",                    note: "Dominate a single city on a tiny budget." },
  { id: "c7", name: "UGC only · no brand-produced content",                 note: "Every creative must come from real users, not the brand." },
  { id: "c8", name: "Gen Z only · no content for 25+",                      note: "Speak only to under-25s. Anything older-skewing is off-brief." },
  { id: "c9", name: "Profitability from day one · no discounting",          note: "No burn-for-growth. Every campaign must pay for itself." },
  { id: "c10", name: "One channel only · pick and commit",                  note: "Choose a single platform and build the entire launch on it." }
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Deal a fresh hand. Optionally avoid exact repeats already in use.
function dealHand() {
  return {
    product: pick(PRODUCT_CARDS),
    persona: pick(PERSONA_CARDS),
    constraint: pick(CONSTRAINT_CARDS)
  };
}

module.exports = { PRODUCT_CARDS, PERSONA_CARDS, CONSTRAINT_CARDS, dealHand };
