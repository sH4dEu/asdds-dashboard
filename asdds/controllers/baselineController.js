const Asset = require('../models/Asset');

exports.createBaseline = async (req, res) => {
  try {
    const assets = req.body.assets || []; // Array of {type, value}
    if (assets.length === 0) {
      return res.status(400).json({ message: 'No assets provided' });
    }
    await Asset.insertMany(assets.map(a => ({ ...a, baseline: true })));
    res.json({ message: 'Baseline created', count: assets.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateBaseline = async (req, res) => {
  try {
    const { id, updates } = req.body;
    await Asset.findByIdAndUpdate(id, updates);
    res.json({ message: 'Baseline updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
