const Asset = require('../models/Asset');

/* Add new asset */
exports.addAsset = async (req, res) => {
  try {

    const { type, value, scanIntervalMinutes } = req.body;

    const asset = new Asset({
      companyId: req.user?.id || null,
      type,
      value,
      scanIntervalMinutes
    });

    await asset.save();

    res.json({
      message: "Asset added successfully",
      asset
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


/* Get assets */
exports.getAssets = async (req, res) => {

  const assets = await Asset.find({
    companyId: req.user?.id || null
  });

  res.json(assets);
};