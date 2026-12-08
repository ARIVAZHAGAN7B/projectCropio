const Crop = require("../models/Crop");

const crops = [
  ["Rice", "CEREAL", ["BPT 5204", "Sona Masuri"]], ["Wheat", "CEREAL", ["HD 2967", "Lok 1"]], ["Maize", "CEREAL", ["HQPM-1"]],
  ["Tomato", "VEGETABLE", ["Pusa Ruby", "Arka Vikas"]], ["Onion", "VEGETABLE", ["Nashik Red"]], ["Potato", "VEGETABLE", ["Kufri Jyoti"]],
  ["Cotton", "FIBER", ["Bt Cotton"]], ["Sugarcane", "CASH_CROP", ["Co 0238"]], ["Groundnut", "OILSEED", ["JL 24"]],
  ["Chilli", "SPICE", ["Byadgi", "Guntur"]], ["Banana", "FRUIT", ["Grand Naine"]], ["Mango", "FRUIT", ["Alphonso", "Kesar"]],
  ["Turmeric", "SPICE", ["Salem"]], ["Black Gram", "PULSE", ["PU 31"]], ["Green Gram", "PULSE", ["Pusa Vishal"]],
];

module.exports = async function seedCrops() {
  await Crop.bulkWrite(crops.map(([name, category, varieties]) => ({
    updateOne: { filter: { name }, update: { $setOnInsert: { name, category, varieties: varieties.map((variety) => ({ name: variety })) } }, upsert: true },
  })));
};
