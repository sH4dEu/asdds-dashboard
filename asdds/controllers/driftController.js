const Drift = require('../models/Drift');

exports.listDrifts = async (req, res) => {
  const drifts = await Drift.find().sort({ timestamp: -1 });
  res.json(drifts);
};

exports.approveDrift = async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Access denied' });
  await Drift.findByIdAndUpdate(req.params.id, { resolved: true });
  res.json({ message: 'Drift approved' });
};
exports.clearAllDrifts = async (req, res) => {
  try {
    const result = await Drift.deleteMany({});
    res.json({ message: `Cleared ${result.deletedCount} issues`, deletedCount: result.deletedCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};